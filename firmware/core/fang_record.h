/*
 * FANG test record: the fixed 20-byte summary the cup sends to the phone over Bluetooth, the JSON line it
 * prints over USB, and the on-device history of recent tests. Portable C99, no hardware dependencies,
 * unit-tested on a host PC (core/test_fang_record.c).
 *
 * 20-byte summary, little-endian, fits one Bluetooth notification at the default ATT MTU (23):
 *   offset  size  field
 *     0      2    id          test number since manufacture (wraps at 65535)
 *     2      1    result      0 green, 1 yellow, 2 red, 3 test again (abort)
 *     3      1    water       0 dry, 1 free water, 2 impedance fault
 *     4      4    trp         float32, tryptophan-like fluorescence (calibrated units)
 *     8      4    fuel        float32, fuel-aromatic component (same units)
 *    12      4    z_ohm       float32, |Z| at 1 kHz between the pins (NaN = no reading)
 *    16      2    temp_centi  int16, sample temperature in 0.01 degC
 *    18      2    vbat_mv     uint16, battery voltage in mV
 */
#ifndef FANG_RECORD_H
#define FANG_RECORD_H
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

#define FANG_RECORD_SIZE 20
#define FANG_LOG_MAX     25   /* 1 + 25 x 20 = 501 bytes: under the 512-byte limit for one attribute */

typedef struct {
    uint16_t id;
    uint8_t  result;
    uint8_t  water;
    float    trp, fuel, z_ohm;
    int16_t  temp_centi;
    uint16_t vbat_mv;
} fang_record_t;

void fang_record_pack(const fang_record_t *r, uint8_t out[FANG_RECORD_SIZE]);
void fang_record_unpack(const uint8_t in[FANG_RECORD_SIZE], fang_record_t *r);

/* One JSON object, no newline. Non-finite numbers are written as null. Returns the length written,
 * or -1 if buf is too small (buf is then left as an empty string). */
int fang_record_json(const fang_record_t *r, const char *why, double led_ma, char *buf, size_t n);

/* History of the most recent tests, oldest first; the oldest is dropped when full. */
typedef struct {
    uint8_t count;
    uint8_t rec[FANG_LOG_MAX][FANG_RECORD_SIZE];
} fang_log_t;

void   fang_log_push(fang_log_t *log, const fang_record_t *r);
void   fang_log_clear(fang_log_t *log);
/* Serialise as [count][record 0 .. record count-1]; returns bytes written (0 if out is too small). */
size_t fang_log_bytes(const fang_log_t *log, uint8_t *out, size_t n);

#ifdef __cplusplus
}
#endif
#endif
