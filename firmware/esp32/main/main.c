/* FANG firmware: one button, one light, one answer.
 *
 *   press TEST -> wait for the cup to be upright and still -> 30 s settling (water sinks to the sump)
 *   -> impedance: is there free water?
 *   -> a 50 ms UV probe: is there liquid over the window at all, and how bright is its glow?
 *   -> 500 Hz chopped UV for 18 s: reference 1 s, then each colour 8.5 s, at the gain the probe says is safe
 *   -> unmix fuel glow from tryptophan -> GREEN / YELLOW / RED, or purple for "test again"
 *   -> save to the on-device history, print one JSON line over USB, then advertise over Bluetooth
 *      for a few seconds so the phone app can read the result and sync the history.
 * The radio stays off until the measurement is finished, so it can't add noise to the photodiode amplifiers.
 */
#include <math.h>
#include <stdio.h>
#include "board.h"
#include "ble.h"
#include "drivers.h"
#include "fang_core.h"
#include "fang_record.h"
#include "driver/gpio.h"
#include "esp_sleep.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "nvs.h"
#include "nvs_flash.h"

/* 18 s of UV in all, as in rev A. The reference photodiode is thousands of times brighter than the colour
   channels, so it gets 1 s and each colour gets 8.5 s (rev A gave all three 6 s). */
#define REF_HALF_PERIODS    (1 * HALF_PERIODS_PER_S)
#define COLOUR_HALF_PERIODS (17 * HALF_PERIODS_PER_S / 2)
#define PROBE_HALF_PERIODS  (HALF_PERIODS_PER_S / 20)   /* 50 ms: the only UV an empty cup ever gets */
#define PROBE_MIN_V        0.0005   /* glow on the 350 nm channel that proves liquid is over the window.
                                       Placeholder until the bench test: empty cup vs dry Jet A. */
#define GAIN_HEADROOM      0.6      /* keep every read below 60% of the ADC range */
#define SHOW_MS       8000          /* the answer stays lit this long */
#define ADV_MS        4000          /* radio window with no phone: matches the power model (4 s at 90 mA) */
#define CONNECTED_MS 30000          /* longest a connected phone can keep the cup awake */

#define K_FUEL_FACTORY 0.104
/* The 380 nm photodiode (S1336-18BQ, 1.2 mm2) is smaller than the 350 nm one (S1336-5BQ, 5.7 mm2), so the
   same light gives it 0.228x the current: area 1.2/5.7 x responsivity 0.20/0.17 x photon energy 350/380.
   Scaling its reading by 1/0.228 puts both colours in the same units, which is what the colour ratios
   k_trp and k_fuel assume. Design value; the factory measures it with a tryptophan standard (bench test B17). */
#define CH380_MATCH 4.384
static fang_optics_cal_t cal = { .k_fuel = K_FUEL_FACTORY, .k_trp = 0.398, .gain_350 = 1.0, .tempco = -0.015, .t_ref_c = 25 };
static const double AD5933_GAIN_FACTOR = 1.0e-9;   /* set at factory with a 100 kOhm calibration resistor */
static fang_log_t s_log;
static bool s_new_fuel;                            /* the app said the fuel load changed: relearn its glow ratio */

typedef struct { double amp, se, peak; bool clipped; } channel_t;

/* One chopped read of one ADC channel: lock-in amplitude, its standard error, and whether it stayed in range. */
static channel_t read_channel(uint8_t mux, uint8_t gain, double sign, size_t half_periods, double *led_ma)
{
    fang_lockin_t li;
    channel_t c;
    ads1220_set_channel(mux, gain);
    capture_lockin(&li, half_periods, gain, led_ma);
    c.amp = sign * fang_lockin_finish(&li, &c.se);
    c.clipped = fang_lockin_clipped(&li, ADS1220_FULL_SCALE_V / (1 << gain));
    c.peak = fmax(fabs(li.vmin), fabs(li.vmax));
    return c;
}

/* The fuel's own glow can be thousands of times brighter than a few microbes, so no single gain fits both.
 * Look for 50 ms at gain 1, then read for 8.5 s at the most gain that keeps that level inside the ADC range. */
static uint8_t gain_for(const channel_t *probe)
{
    return probe->clipped ? 0 : fang_pick_gain(probe->peak, ADS1220_FULL_SCALE_V, GAIN_HEADROOM, 7);
}

static void show(fang_result_t r)
{
    switch (r) {
    case FANG_GREEN: status_led(0, 255, 60); break;
    case FANG_YELLOW: status_led(255, 200, 0); break;
    case FANG_RED:   status_led(255, 0, 0); break;
    default:         status_led(80, 0, 120); break;     /* purple: test again */
    }
}

/* ---- persistent state: next test number, the history, the learned fuel-glow ratio ---- */
static void store_load(uint16_t *next_id)
{
    nvs_handle_t h;
    *next_id = 1;
    fang_log_clear(&s_log);
    if (nvs_open("fang", NVS_READONLY, &h) != ESP_OK) return;
    nvs_get_u16(h, "next_id", next_id);
    size_t len = sizeof s_log;
    if (nvs_get_blob(h, "log", &s_log, &len) != ESP_OK || len != sizeof s_log) fang_log_clear(&s_log);
    uint32_t k = 0;
    if (nvs_get_u32(h, "k_fuel", &k) == ESP_OK && k >= FANG_K_FUEL_MIN * 1.0e6 && k <= FANG_K_FUEL_MAX * 1.0e6) cal.k_fuel = k / 1.0e6;
    uint8_t nf = 0;
    if (nvs_get_u8(h, "new_fuel", &nf) == ESP_OK) s_new_fuel = nf != 0;
    nvs_close(h);
}

static void store_save(uint16_t next_id)
{
    nvs_handle_t h;
    if (nvs_open("fang", NVS_READWRITE, &h) != ESP_OK) return;
    nvs_set_u16(h, "next_id", next_id);
    nvs_set_blob(h, "log", &s_log, sizeof s_log);
    nvs_set_u32(h, "k_fuel", (uint32_t)lround(cal.k_fuel * 1.0e6));
    nvs_set_u8(h, "new_fuel", s_new_fuel ? 1 : 0);
    nvs_commit(h);
    nvs_close(h);
}

static void run_test(uint16_t id)
{
    const fang_limits_t *L = &FANG_DEFAULT_LIMITS;
    fang_test_t t = {0};
    fang_optics_raw_t raw = {0};
    double z = NAN, temp = NAN;
    status_led(0, 0, 40);
    t.vbat = battery_volts();
    if (t.vbat >= L->vbat_min) {                              /* enough charge for the 9 V boost and the save */
        for (int i = 0; i < 300 && !lis3dh_upright_still(); i++) vTaskDelay(pdMS_TO_TICKS(100));
        vTaskDelay(pdMS_TO_TICKS(30000));                     /* let free water and biomass settle */
        t.upright_and_still = lis3dh_upright_still();
        afe_power(true);
        ads1220_init();
        z = ad5933_impedance(1000.0, AD5933_GAIN_FACTOR);
        t.water = fang_classify_water(z);
        temp = tmp117_read_c();
        raw.temp_c = temp;
        if (fang_uv_probe_permitted(t.upright_and_still, true)) {
            uv_led_enable(true);
            /* Jet fuel glows under 280 nm light and an empty cup does not. The pins already prove water. */
            channel_t p350 = read_channel(MUX_350_VS_BIAS, 0, +1.0, PROBE_HALF_PERIODS, NULL);
            bool liquid = t.water == FANG_WATER || (!p350.clipped && p350.amp >= PROBE_MIN_V);
            if (fang_uv_permitted(t.upright_and_still, liquid, true)) {
                double ma = 0;
                channel_t ref = read_channel(MUX_REF_VS_BIAS, 0, -1.0, REF_HALF_PERIODS, &ma);
                bool still = lis3dh_upright_still();
                channel_t c350 = read_channel(MUX_350_VS_BIAS, gain_for(&p350), +1.0, COLOUR_HALF_PERIODS, NULL);
                still = still && lis3dh_upright_still();
                channel_t p380 = read_channel(MUX_380_VS_REFCH, 0, -1.0, PROBE_HALF_PERIODS, NULL);
                channel_t c380 = read_channel(MUX_380_VS_REFCH, gain_for(&p380), -1.0, COLOUR_HALF_PERIODS, NULL);
                t.upright_and_still = still && lis3dh_upright_still();
                c380.amp *= CH380_MATCH; c380.se *= CH380_MATCH;
                raw.ref = ref.amp; raw.s350 = c350.amp; raw.s380 = c380.amp;
                t.led_current_ma = ma;
                t.ref_amplitude = raw.ref;
                t.clipped = ref.clipped || c350.clipped || c380.clipped;
                t.optics = fang_unmix(&raw, &cal);
                t.trp_noise = fang_unmix_noise(&raw, c350.se, c380.se, &cal);
            } else {
                t.no_liquid = !liquid;
            }
            uv_led_enable(false);
        }
        afe_power(false);
    }
    const char *why = "";
    fang_result_t r = fang_decide(&t, L, &why);
    /* The fuel's glow ratio is only ever taken from a dry read that passed every check. */
    if (s_new_fuel && t.water == FANG_DRY && t.optics.valid && r != FANG_ABORT && fang_relearn_fuel_ratio(&cal, &raw)) {
        s_new_fuel = false;                                   /* new fuel load: this read is the new baseline */
        t.optics = fang_unmix(&raw, &cal);
        r = fang_decide(&t, L, &why);
    } else if (fang_fuel_read_is_clean(&t, L)) {
        fang_learn_fuel_ratio(&cal, &raw, 0.05);
    }
    show(r);

    fang_record_t rec = {
        .id = id, .result = (uint8_t)r, .water = (uint8_t)t.water,
        .trp = (float)t.optics.trp, .fuel = (float)t.optics.fuel, .z_ohm = (float)z,
        .temp_centi = isfinite(temp) ? (int16_t)lround(temp * 100.0) : INT16_MIN,
        .vbat_mv = (uint16_t)lround(t.vbat * 1000.0),
    };
    char json[256];
    fang_record_json(&rec, why, t.led_current_ma, json, sizeof json);
    printf("%s\n", json);                                     /* one JSON line per test over USB */
    fang_log_push(&s_log, &rec);
    fang_ble_set_record(&rec, json);
}

void app_main(void)
{
    esp_err_t e = nvs_flash_init();
    if (e == ESP_ERR_NVS_NO_FREE_PAGES || e == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        nvs_flash_erase();
        nvs_flash_init();
    }
    board_init();
    lis3dh_init();
    uint16_t next_id;
    store_load(&next_id);

    if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT0 || gpio_get_level(PIN_BTN) == 0) {
        run_test(next_id);
        next_id = (next_id == 0xFFFF) ? 1 : (uint16_t)(next_id + 1);
        store_save(next_id);
    }

    /* Bluetooth window: 4 s when nobody connects, up to 30 s while a phone is syncing.
       The answer stays lit for 8 s either way. */
    fang_ble_start(&s_log);
    int64_t t0 = esp_timer_get_time();
    bool lit = true, radio = true;
    for (;;) {
        int64_t ms = (esp_timer_get_time() - t0) / 1000;
        if (lit && ms > SHOW_MS) { status_led(0, 0, 0); lit = false; }
        if (radio) {
            if (fang_ble_take_clear_request()) { fang_log_clear(&s_log); store_save(next_id); }
            if (fang_ble_take_new_fuel_request()) { s_new_fuel = true; store_save(next_id); }
            if ((!fang_ble_connected() && ms > ADV_MS) || ms > CONNECTED_MS) { fang_ble_stop(); radio = false; }
        }
        if (!radio && !lit) break;
        vTaskDelay(pdMS_TO_TICKS(100));
    }
    esp_sleep_enable_ext0_wakeup(PIN_BTN, 0);
    esp_deep_sleep_start();                                   /* ~70 uA total: 260 days standby */
}
