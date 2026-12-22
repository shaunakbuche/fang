#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "fang_core.h"

void   board_init(void);
void   afe_power(bool on);
void   ads1220_init(void);
void   ads1220_set_channel(uint8_t mux, uint8_t gain_log2);
double ads1220_read_volts(uint8_t gain_log2);        /* NAN if the ADC does not answer */
#define ADS1220_FULL_SCALE_V 2.048                    /* at gain 1; divide by the gain */
void   uv_led_enable(bool on);
/* The ADC converts at 2 kSPS and clocks the LED chop: CHOP_CONV conversions per LED half period.
 * 2 = a 500 Hz chop (rev B). CHOP_SKIP leading conversions of each half period are thrown away. */
#define CHOP_CONV 2
#define CHOP_SKIP 0
#define HALF_PERIODS_PER_S (2000 / CHOP_CONV)
bool   capture_lockin(fang_lockin_t *li, size_t half_periods, uint8_t gain_log2, double *led_ma);
double ad5933_impedance(double f_hz, double gain_factor);
double tmp117_read_c(void);
void   lis3dh_init(void);
bool   lis3dh_upright_still(void);
double battery_volts(void);
void   status_led(uint8_t r, uint8_t g, uint8_t b);

/* ADS1220 input multiplexer codes (datasheet, register 0 MUX[3:0]); AIN1 = VBIAS on this board */
#define MUX_350_VS_BIAS   0x0   /* AIN0 - AIN1 : 350 nm channel                       */
#define MUX_REF_VS_BIAS   0x3   /* AIN1 - AIN2 : reference (sign inverted in firmware)  */
#define MUX_380_VS_REFCH  0x4   /* AIN1 - AIN3 : 380 nm channel (sign inverted)        */
