/* FANG firmware: one button, one light, one answer.
 *
 *   press TEST -> wait for the cup to be upright and still -> 30 s settling (water sinks to the sump)
 *   -> impedance: is there free water?  -> if yes: 1 kHz chopped UV, 3 colours x 6 s lock-in
 *   -> unmix fuel glow from tryptophan -> GREEN / YELLOW / RED  -> log + send to the phone app
 */
#include <stdio.h>
#include <math.h>
#include "board.h"
#include "drivers.h"
#include "fang_core.h"
#include "driver/gpio.h"
#include "esp_sleep.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#define HALF_PERIODS 12000          /* 6 s per colour at 1 kHz chop */
static double buf[HALF_PERIODS];
static fang_optics_cal_t cal = { .k_fuel = 0.104, .k_trp = 0.398, .gain_350 = 1.0, .tempco = -0.015, .t_ref_c = 25 };
static const double AD5933_GAIN_FACTOR = 1.0e-9;   /* set at factory with a 100 kOhm calibration resistor */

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
    default:         status_led(80, 0, 120); break;
    }
}

static void run_test(void)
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
    /* one JSON line per test over USB; the phone app / FANG Network sync reads the same record via BLE */
    printf("{\"result\":%d,\"why\":\"%s\",\"z_ohm\":%.4g,\"trp\":%.4g,\"fuel\":%.4g,\"temp_c\":%.2f,\"led_ma\":%.1f,\"vbat\":%.2f}\n",
           r, why, z, t.optics.trp, t.optics.fuel, temp, t.led_current_ma, battery_volts());
}

void app_main(void)
{
    board_init();
    lis3dh_init();
    if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT0 || gpio_get_level(PIN_BTN) == 0) run_test();
    vTaskDelay(pdMS_TO_TICKS(8000));                          /* show the answer */
    status_led(0, 0, 0);
    esp_sleep_enable_ext0_wakeup(PIN_BTN, 0);
    esp_deep_sleep_start();                                   /* ~70 uA total: 260 days standby */
}
