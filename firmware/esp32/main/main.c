/* FANG firmware: one button, one light, one answer.
 *
 *   press TEST -> wait for the cup to be upright and still -> 30 s settling (water sinks to the sump)
 *   -> impedance: is there free water?  -> if yes: 1 kHz chopped UV, 3 colours x 6 s lock-in
 *   -> unmix fuel glow from tryptophan -> GREEN / YELLOW / RED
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

#define HALF_PERIODS 12000          /* 6 s per colour at 1 kHz chop */
#define SHOW_MS       8000          /* the answer stays lit this long */
#define ADV_MS        4000          /* radio window with no phone: matches the power model (4 s at 90 mA) */
#define CONNECTED_MS 30000          /* longest a connected phone can keep the cup awake */

static double buf[HALF_PERIODS];
static fang_optics_cal_t cal = { .k_fuel = 0.104, .k_trp = 0.398, .gain_350 = 1.0, .tempco = -0.015, .t_ref_c = 25 };
static const double AD5933_GAIN_FACTOR = 1.0e-9;   /* set at factory with a 100 kOhm calibration resistor */
static fang_log_t s_log;

static double read_colour(uint8_t mux, uint8_t gain, double sign, double *led_ma)
{
    ads1220_set_channel(mux, gain);
    capture_chopped(buf, HALF_PERIODS, gain, led_ma);
    double se;
    return sign * fang_lockin(buf, HALF_PERIODS, &se);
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
    if (nvs_get_u32(h, "k_fuel", &k) == ESP_OK && k > 0) cal.k_fuel = k / 1.0e6;
    nvs_close(h);
}

static void store_save(uint16_t next_id)
{
    nvs_handle_t h;
    if (nvs_open("fang", NVS_READWRITE, &h) != ESP_OK) return;
    nvs_set_u16(h, "next_id", next_id);
    nvs_set_blob(h, "log", &s_log, sizeof s_log);
    nvs_set_u32(h, "k_fuel", (uint32_t)lround(cal.k_fuel * 1.0e6));
    nvs_commit(h);
    nvs_close(h);
}

static void run_test(uint16_t id)
{
    fang_test_t t = {0};
    status_led(0, 0, 40);
    for (int i = 0; i < 300 && !lis3dh_upright_still(); i++) vTaskDelay(pdMS_TO_TICKS(100));
    vTaskDelay(pdMS_TO_TICKS(30000));                         /* let free water and biomass settle */
    t.upright_and_still = lis3dh_upright_still();
    afe_power(true);
    ads1220_init();
    double z = ad5933_impedance(1000.0, AD5933_GAIN_FACTOR);
    t.water = fang_classify_water(z);
    double temp = tmp117_read_c();
    bool liquid = isfinite(z);                                /* the sump is wet with something */
    double ma = 0;
    if (fang_uv_permitted(t.upright_and_still, liquid, true)) {
        uv_led_enable(true);
        fang_optics_raw_t raw = { .temp_c = temp };
        raw.ref  = read_colour(MUX_REF_VS_BIAS, 0, -1.0, &ma);
        raw.s350 = read_colour(MUX_350_VS_BIAS, 6, +1.0, NULL);
        raw.s380 = read_colour(MUX_380_VS_REFCH, 6, -1.0, NULL);
        t.upright_and_still = t.upright_and_still && lis3dh_upright_still();
        uv_led_enable(false);
        t.led_current_ma = ma;
        t.ref_amplitude = raw.ref;
        t.optics = fang_unmix(&raw, &cal);
        if (t.water == FANG_DRY) fang_learn_fuel_ratio(&cal, &raw, 0.05);   /* fuel-only drain: learn its glow */
    }
    afe_power(false);
    const char *why = "";
    fang_result_t r = fang_decide(&t, &FANG_DEFAULT_LIMITS, &why);
    show(r);

    fang_record_t rec = {
        .id = id, .result = (uint8_t)r, .water = (uint8_t)t.water,
        .trp = (float)t.optics.trp, .fuel = (float)t.optics.fuel, .z_ohm = (float)z,
        .temp_centi = isfinite(temp) ? (int16_t)lround(temp * 100.0) : INT16_MIN,
        .vbat_mv = (uint16_t)lround(battery_volts() * 1000.0),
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
            if ((!fang_ble_connected() && ms > ADV_MS) || ms > CONNECTED_MS) { fang_ble_stop(); radio = false; }
        }
        if (!radio && !lit) break;
        vTaskDelay(pdMS_TO_TICKS(100));
    }
    esp_sleep_enable_ext0_wakeup(PIN_BTN, 0);
    esp_deep_sleep_start();                                   /* ~70 uA total: 260 days standby */
}
