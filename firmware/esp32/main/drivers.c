/* FANG rev A board drivers (ESP-IDF 5.x): ADS1220, AD5933, TMP117, LIS3DH, UV LED, status LED.
 * Register maps follow the TI / ADI / ST datasheets. Not yet run on hardware: see design/bench-test-plan.md. */
#include "drivers.h"
#include "board.h"
#include <math.h>
#include <string.h>
#include "driver/gpio.h"
#include "driver/i2c.h"
#include "driver/spi_master.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_rom_sys.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "led_strip.h"

#define I2C_SENS I2C_NUM_0
#define I2C_AD   I2C_NUM_1
static spi_device_handle_t s_adc;
static adc_oneshot_unit_handle_t s_adc1;

/* ------------------------------------------------------------------ I2C helpers */
static esp_err_t i2c_wr(i2c_port_t p, uint8_t addr, const uint8_t *d, size_t n)
{ return i2c_master_write_to_device(p, addr, d, n, pdMS_TO_TICKS(20)); }
static esp_err_t i2c_rd(i2c_port_t p, uint8_t addr, uint8_t reg, uint8_t *d, size_t n)
{ return i2c_master_write_read_device(p, addr, &reg, 1, d, n, pdMS_TO_TICKS(20)); }

static void i2c_bus(i2c_port_t port, int sda, int scl)
{
    i2c_config_t c = { .mode = I2C_MODE_MASTER, .sda_io_num = sda, .scl_io_num = scl,
                       .sda_pullup_en = false, .scl_pullup_en = false, .master.clk_speed = 400000 };
    i2c_param_config(port, &c);
    i2c_driver_install(port, c.mode, 0, 0, 0);
}

void board_init(void)
{
    gpio_config_t out = { .pin_bit_mask = (1ULL << PIN_LED_PULSE) | (1ULL << PIN_LED_PWR_EN) | (1ULL << PIN_AFE_EN) |
                                          (1ULL << PIN_ADC_CS), .mode = GPIO_MODE_OUTPUT };
    gpio_config(&out);
    gpio_set_level(PIN_LED_PULSE, 0); gpio_set_level(PIN_LED_PWR_EN, 0); gpio_set_level(PIN_AFE_EN, 0);
    gpio_config_t in = { .pin_bit_mask = (1ULL << PIN_BTN) | (1ULL << PIN_ADC_DRDY) | (1ULL << PIN_ACC_INT) | (1ULL << PIN_CHG_STAT),
                         .mode = GPIO_MODE_INPUT, .pull_up_en = GPIO_PULLUP_ENABLE };
    gpio_config(&in);
    i2c_bus(I2C_SENS, PIN_I2C_SDA, PIN_I2C_SCL);
    spi_bus_config_t bus = { .mosi_io_num = PIN_SPI_MOSI, .miso_io_num = PIN_SPI_MISO, .sclk_io_num = PIN_SPI_SCK,
                             .quadwp_io_num = -1, .quadhd_io_num = -1 };
    spi_bus_initialize(SPI2_HOST, &bus, SPI_DMA_DISABLED);
    spi_device_interface_config_t dev = { .clock_speed_hz = 2000000, .mode = 1, .spics_io_num = PIN_ADC_CS, .queue_size = 2 };
    spi_bus_add_device(SPI2_HOST, &dev, &s_adc);
    adc_oneshot_unit_init_cfg_t u = { .unit_id = ADC_UNIT_1 };
    adc_oneshot_new_unit(&u, &s_adc1);
    adc_oneshot_chan_cfg_t ch = { .atten = ADC_ATTEN_DB_12, .bitwidth = ADC_BITWIDTH_12 };
    adc_oneshot_config_channel(s_adc1, ADC_CHANNEL_0, &ch);   /* VBAT */
    adc_oneshot_config_channel(s_adc1, ADC_CHANNEL_2, &ch);   /* ISENSE_MON */
}

/* ------------------------------------------------------------------ analog rail */
void afe_power(bool on)
{
    gpio_set_level(PIN_AFE_EN, on);
    if (on) { vTaskDelay(pdMS_TO_TICKS(5)); i2c_bus(I2C_AD, PIN_AD_SDA, PIN_AD_SCL); }
    else { i2c_driver_delete(I2C_AD); }
}

/* ------------------------------------------------------------------ ADS1220 (SPI) */
#define ADS_RESET 0x06
#define ADS_START 0x08
#define ADS_WREG(r, n) (0x40 | ((r) << 2) | ((n) - 1))
static void ads_cmd(uint8_t c)
{ spi_transaction_t t = { .length = 8, .tx_buffer = &c }; spi_device_polling_transmit(s_adc, &t); }

void ads1220_init(void)
{
    ads_cmd(ADS_RESET); esp_rom_delay_us(100);
    /* reg1: 2 kSPS turbo (DR=110, MODE=10), continuous conversion; reg2: internal 2.048 V ref, 50/60 Hz FIR off */
    uint8_t w[] = { ADS_WREG(1, 3), 0xD4, 0x00, 0x00 };
    spi_transaction_t t = { .length = 32, .tx_buffer = w }; spi_device_polling_transmit(s_adc, &t);
    ads_cmd(ADS_START);
}

/* select input pair (MUX_* in drivers.h) and PGA gain: gain_log2 0..7 -> 1..128 */
void ads1220_set_channel(uint8_t mux, uint8_t gain_log2)
{
    uint8_t w[] = { ADS_WREG(0, 1), (uint8_t)((mux << 4) | (gain_log2 << 1)) };
    spi_transaction_t t = { .length = 16, .tx_buffer = w }; spi_device_polling_transmit(s_adc, &t);
    ads_cmd(ADS_START);
}

/* Wait for the ADC's data-ready line. A healthy ADS1220 at 2 kSPS answers every 0.5 ms; ten times that
 * means it is not there, and the read is marked bad instead of hanging the cup with the UV rail on. */
static bool ads_wait_ready(void)
{
    int64_t t0 = esp_timer_get_time();
    while (gpio_get_level(PIN_ADC_DRDY)) if (esp_timer_get_time() - t0 > 5000) return false;
    return true;
}

static double ads_fetch(uint8_t gain_log2)
{
    uint8_t rx[3] = {0}, tx[3] = {0};
    spi_transaction_t t = { .length = 24, .tx_buffer = tx, .rx_buffer = rx };
    spi_device_polling_transmit(s_adc, &t);
    int32_t v = ((int32_t)rx[0] << 16) | (rx[1] << 8) | rx[2];
    if (v & 0x800000) v -= 0x1000000;
    return v * ADS1220_FULL_SCALE_V / (1 << gain_log2) / 8388608.0;
}

double ads1220_read_volts(uint8_t gain_log2) { return ads_wait_ready() ? ads_fetch(gain_log2) : NAN; }

/* ------------------------------------------------------------------ UV LED + lock-in capture */
void uv_led_enable(bool on) { gpio_set_level(PIN_LED_PULSE, 0); gpio_set_level(PIN_LED_PWR_EN, on); if (on) vTaskDelay(pdMS_TO_TICKS(3)); }

/* Chop the LED and demodulate the selected ADC channel into li. Half period 0 is LED on.
 *
 * The ADC is the clock. It converts continuously at 2 kSPS, and each time a conversion finishes the LED is
 * switched FIRST and the finished conversion is read second. So every conversion sees one LED state from
 * start to finish, whatever the difference between the ADC's oscillator and the ESP32's (up to 2%). Timing
 * the LED from the ESP32 instead lets the two drift, and the reads then straddle the LED edges.
 *
 * CHOP_CONV conversions make one LED half period (drivers.h). The 100 MOhm amplifiers take about 0.1 ms to
 * settle after each LED edge. At rev A's 1 kHz chop (CHOP_CONV 1) that costs 38% of the signal; at rev B's
 * 500 Hz (CHOP_CONV 2) it costs 19% (tools/chop_sync_sim.py). CHOP_SKIP 1 would throw the settling
 * conversion away instead; that loses more than it saves. Returns false if the ADC stopped answering. */
bool capture_lockin(fang_lockin_t *li, size_t half_periods, uint8_t gain_log2, double *led_ma)
{
    double isum = 0; int icount = 0; bool ok = true;
    fang_lockin_init(li);
    gpio_set_level(PIN_LED_PULSE, 1);
    ads_cmd(ADS_START);                                    /* restart: the first conversion starts with the LED on */
    for (size_t i = 0; i < half_periods && ok; i++) {
        double acc = 0;
        for (int c = 0; c < CHOP_CONV && ok; c++) {
            if (!ads_wait_ready()) { ok = false; break; }
            if (c == CHOP_CONV - 1) gpio_set_level(PIN_LED_PULSE, (i % 2) != 0);   /* state for half period i + 1 */
            double v = ads_fetch(gain_log2);
            if (c >= CHOP_SKIP) acc += v;
        }
        if (!ok) break;
        fang_lockin_push(li, acc / (CHOP_CONV - CHOP_SKIP));
        if ((i % 101) == 0) {
            /* The sense RC (1 ms) does not flatten a 500 Hz pulse train, so sample it equally often at the end
               of an on half period and of an off one (101 is odd): the two ripples cancel, leaving the mean. */
            int raw; adc_oneshot_read(s_adc1, ADC_CHANNEL_2, &raw);
            isum += raw * 3.1 / 4095.0 / LED_SENSE_OHM * 1000.0 * 2.0; icount++;  /* mean of a 50% duty pulse x 2 */
        }
    }
    gpio_set_level(PIN_LED_PULSE, 0);
    if (!ok) fang_lockin_push(li, NAN);                    /* a missing sample marks the whole read as bad */
    if (led_ma) *led_ma = icount ? isum / icount : 0;
    return ok;
}

/* ------------------------------------------------------------------ AD5933 */
#define AD5933 0x0D
static void ad_w(uint8_t reg, uint8_t v) { uint8_t d[2] = { reg, v }; i2c_wr(I2C_AD, AD5933, d, 2); }
static uint8_t ad_r(uint8_t reg) { uint8_t v = 0; uint8_t p[2] = { 0xB0, reg }; i2c_wr(I2C_AD, AD5933, p, 2); i2c_master_read_from_device(I2C_AD, AD5933, &v, 1, pdMS_TO_TICKS(20)); return v; }

/* single-frequency |Z| at f_hz using the internal 16.776 MHz clock; range 4 (200 mVpp), PGA x1 */
double ad5933_impedance(double f_hz, double gain_factor)
{
    uint32_t code = (uint32_t)(f_hz / (16.776e6 / 4) * (1 << 27));
    ad_w(0x82, code >> 16); ad_w(0x83, code >> 8); ad_w(0x84, code);           /* start frequency */
    ad_w(0x85, 0); ad_w(0x86, 0); ad_w(0x87, 0);                               /* increment 0 */
    ad_w(0x88, 0); ad_w(0x89, 1);                                              /* 1 point */
    ad_w(0x8A, 0); ad_w(0x8B, 50);                                             /* settling cycles */
    ad_w(0x80, 0xB3); ad_w(0x81, 0x10); ad_w(0x81, 0x00);                      /* standby + reset, range 4 */
    ad_w(0x80, 0x13); vTaskDelay(pdMS_TO_TICKS(10));                           /* init with start freq */
    ad_w(0x80, 0x23);                                                          /* start sweep */
    for (int i = 0; i < 200 && !(ad_r(0x8F) & 0x02); i++) vTaskDelay(pdMS_TO_TICKS(1));
    int16_t re = (int16_t)((ad_r(0x94) << 8) | ad_r(0x95));
    int16_t im = (int16_t)((ad_r(0x96) << 8) | ad_r(0x97));
    ad_w(0x80, 0xA3);                                                          /* power down */
    double mag = sqrt((double)re * re + (double)im * im);
    return mag > 0 ? 1.0 / (gain_factor * mag) : INFINITY;
}

/* ------------------------------------------------------------------ TMP117 + LIS3DH */
double tmp117_read_c(void)
{
    uint8_t d[2]; if (i2c_rd(I2C_SENS, 0x48, 0x00, d, 2) != ESP_OK) return NAN;
    return (int16_t)((d[0] << 8) | d[1]) * 0.0078125;
}

void lis3dh_init(void)
{
    uint8_t c1[] = { 0x20, 0x57 };   /* CTRL_REG1: 100 Hz, XYZ on */
    uint8_t c4[] = { 0x23, 0x88 };   /* CTRL_REG4: BDU, high resolution, +/-2 g */
    i2c_wr(I2C_SENS, 0x18, c1, 2); i2c_wr(I2C_SENS, 0x18, c4, 2);
}

/* upright = gravity within 20 deg of the cup axis (+Z); still = <0.05 g of jitter */
bool lis3dh_upright_still(void)
{
    uint8_t d[6]; float g[3], prev = 0, jitter = 0;
    for (int k = 0; k < 10; k++) {
        if (i2c_rd(I2C_SENS, 0x18, 0x28 | 0x80, d, 6) != ESP_OK) return false;
        for (int i = 0; i < 3; i++) g[i] = (int16_t)(d[2 * i] | (d[2 * i + 1] << 8)) / 16384.0f;
        float mag = sqrtf(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
        if (k) jitter = fmaxf(jitter, fabsf(mag - prev));
        prev = mag;
        if (g[2] / mag < 0.94f) return false;
        vTaskDelay(pdMS_TO_TICKS(10));
    }
    return jitter < 0.05f;
}

double battery_volts(void) { int raw; adc_oneshot_read(s_adc1, ADC_CHANNEL_0, &raw); return raw * 3.1 / 4095.0 * 2.0; }

/* ------------------------------------------------------------------ SK6812 status LED (RMT) */
static led_strip_handle_t s_strip;
void status_led(uint8_t r, uint8_t g, uint8_t b)
{
    if (!s_strip) {
        led_strip_config_t sc = { .strip_gpio_num = PIN_RGB_DIN, .max_leds = 1 };
        led_strip_rmt_config_t rc = { .resolution_hz = 10 * 1000 * 1000 };
        led_strip_new_rmt_device(&sc, &rc, &s_strip);
    }
    led_strip_set_pixel(s_strip, 0, r, g, b);
    led_strip_refresh(s_strip);
}
