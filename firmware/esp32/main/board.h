/* FANG rev A pin map: generated from hardware/scripts/fang_design.py (U10 pin assignments). */
#pragma once
#define PIN_LED_PULSE    4    /* TS5A3159 IN: chops the LED current setpoint (500 Hz, clocked from the ADC) */
#define PIN_LED_PWR_EN   5    /* MT3608 EN: 9 V boost, pulled low (off) by R11 */
#define PIN_RGB_DIN      6    /* SK6812MINI-E data */
#define PIN_BTN          7    /* TEST button, active low */
#define PIN_I2C_SDA      8    /* sensor bus: TMP117 (0x48), LIS3DH (0x18) */
#define PIN_I2C_SCL      9
#define PIN_ADC_CS       10   /* ADS1220 */
#define PIN_SPI_MOSI     11
#define PIN_SPI_SCK      12
#define PIN_SPI_MISO     13
#define PIN_ADC_DRDY     14
#define PIN_ACC_INT      15   /* LIS3DH INT1: wake + motion interlock */
#define PIN_TMP_ALERT    16
#define PIN_AFE_EN       17   /* LP5907 EN: analog rail (and with it the LED current loop) */
#define PIN_AD_MCLK      18   /* optional external clock for low-frequency AD5933 sweeps */
#define PIN_AD_SDA       21   /* AD5933 bus (0x0D), pulled up to the switchable analog rail */
#define PIN_AD_SCL       47
#define PIN_VBAT_SENSE   1    /* ADC1_CH0, 1M/1M divider */
#define PIN_CHG_STAT     2    /* MCP73831 STAT, low = charging */
#define PIN_ISENSE_MON   3    /* ADC1_CH2, LED current via 10k/100nF from the 4.99 R sense */
#define LED_SENSE_OHM    4.99
