/*
 * FANG measurement core: portable C99, no hardware dependencies.
 * Compiled into the ESP32-S3 firmware and into the host unit tests (core/test_fang_core.c).
 *
 *   1. lock-in demodulation of the chopped (1 kHz) photodiode signals
 *   2. ratio to the reference photodiode (cancels LED ageing / temperature)
 *   3. two-colour unmixing: separates bacterial tryptophan from jet-fuel aromatic glow
 *   4. free-water classification from the AD5933 impedance
 *   5. the decision: GREEN / YELLOW / RED, with UV-safety and self-test interlocks
 */
#ifndef FANG_CORE_H
#define FANG_CORE_H
#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ---------- 1. lock-in ---------------------------------------------------------- */
/* samples[i] taken at half-period boundaries: even i = LED on, odd i = LED off.
 * Returns mean(on - off): background light and offsets cancel. */
double fang_lockin(const double *samples, size_t n, double *stderr_out);

/* ---------- 2/3. optical model -------------------------------------------------- */
typedef struct {
    double k_fuel;      /* 380/350 ratio of the fuel-aromatic glow (learned per fuel load) */
    double k_trp;       /* 380/350 ratio of bacterial tryptophan (factory constant, ~0.40) */
    double gain_350;    /* calibration: tryptophan-equivalent units per normalised 350 nm count */
    double tempco;      /* fractional fluorescence change per degC (tryptophan ~ -0.015/degC) */
    double t_ref_c;     /* calibration temperature */
} fang_optics_cal_t;

typedef struct {
    double s350, s380, ref;   /* lock-in amplitudes (ADC volts) */
    double temp_c;            /* TMP117 */
} fang_optics_raw_t;

typedef struct {
    double trp;       /* tryptophan-like fluorescence, temperature-corrected, calibrated units */
    double fuel;      /* fuel-aromatic component (same 350 nm units) */
    bool   valid;
} fang_optics_out_t;

fang_optics_out_t fang_unmix(const fang_optics_raw_t *raw, const fang_optics_cal_t *cal);
/* Update k_fuel from a reading known to be fuel-glow only (exponentially weighted). */
void fang_learn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw, double alpha);

/* ---------- 4. impedance ---------------------------------------------------------- */
typedef enum { FANG_DRY = 0, FANG_WATER = 1, FANG_IMP_FAULT = 2 } fang_water_t;
/* |Z| at 1 kHz in ohms (after AD5933 gain-factor calibration). */
fang_water_t fang_classify_water(double z_ohm);

/* ---------- 5. decision ----------------------------------------------------------- */
typedef enum { FANG_GREEN = 0, FANG_YELLOW = 1, FANG_RED = 2, FANG_ABORT = 3 } fang_result_t;

typedef struct {
    bool   upright_and_still;  /* LIS3DH interlock satisfied for the whole read */
    double led_current_ma;     /* measured during pulses (ISENSE) */
    double ref_amplitude;      /* reference photodiode lock-in amplitude */
    fang_water_t water;
    fang_optics_out_t optics;
} fang_test_t;

typedef struct {
    double trp_red;        /* tryptophan-equivalent threshold for RED */
    double trp_yellow;      /* threshold for YELLOW (re-test / trend watch) */
    double led_ma_min, led_ma_max;
    double ref_min;        /* reference too low = dirty window or dead LED */
} fang_limits_t;

extern const fang_limits_t FANG_DEFAULT_LIMITS;
fang_result_t fang_decide(const fang_test_t *t, const fang_limits_t *lim, const char **why);

/* UV safety: the LED may only be enabled when every one of these holds. */
bool fang_uv_permitted(bool upright_and_still, bool liquid_present, bool lid_closed_or_cup_seated);

#ifdef __cplusplus
}
#endif
#endif
