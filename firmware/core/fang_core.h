/*
 * FANG measurement core: portable C99, no hardware dependencies.
 * Compiled into the ESP32-S3 firmware and into the host unit tests (core/test_fang_core.c).
 *
 *   1. lock-in demodulation of the chopped (500 Hz) photodiode signals, one sample at a time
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
/* Samples arrive in order: even index = LED on, odd index = LED off. Each on sample is compared with
 * the average of the off samples on either side of it, so background light, offsets and slow drift cancel.
 * The accumulator needs no sample buffer, and it keeps the raw sample range so a clipped read can be caught. */
typedef struct {
    double sum, sum2;        /* of the per-pair (on - off) differences */
    size_t pairs, n;         /* finished pairs, samples pushed */
    double on, off, next_on; /* the pair waiting for the next off sample */
    bool   held;
    double vmin, vmax;       /* raw sample range */
    size_t bad;              /* non-finite samples (the ADC did not answer) */
} fang_lockin_t;

void   fang_lockin_init(fang_lockin_t *li);
void   fang_lockin_push(fang_lockin_t *li, double sample);
/* Returns mean(on - off) and its standard error. Call once, after the last push. */
double fang_lockin_finish(fang_lockin_t *li, double *stderr_out);
/* True if any sample came within 2% of the ADC rails (+/- full_scale volts), or the ADC dropped a sample. */
bool   fang_lockin_clipped(const fang_lockin_t *li, double full_scale);
/* The same lock-in over a stored array of samples. */
double fang_lockin(const double *samples, size_t n, double *stderr_out);

/* Largest ADC gain (as log2, 0..max_gain_log2) that keeps a signal whose raw samples peaked at peak_v
 * below headroom x full scale. full_scale_g1 is the ADC range at gain 1 (2.048 V for the ADS1220). */
uint8_t fang_pick_gain(double peak_v, double full_scale_g1, double headroom, uint8_t max_gain_log2);

/* ---------- 2/3. optical model -------------------------------------------------- */
/* A 380/350 ratio outside this window does not look like jet fuel on its own and is never learned. */
#define FANG_K_FUEL_MIN 0.05
#define FANG_K_FUEL_MAX 0.20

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
/* One-sigma noise on fang_unmix().trp from the lock-in standard errors of the two colour reads. */
double fang_unmix_noise(const fang_optics_raw_t *raw, double se350, double se380, const fang_optics_cal_t *cal);
/* Update k_fuel from a reading known to be fuel-glow only (exponentially weighted).
 * Returns true if the reading was used. Readings that look biological or unlike jet fuel are refused. */
bool fang_learn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw, double alpha);
/* After a new fuel load (the app's "new fuel" command): take the ratio from one clean dry read as it is. */
bool fang_relearn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw);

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
    /* quality of the read: zero means "fine" or "not measured", so older callers keep working */
    bool   no_liquid;          /* the probe saw nothing over the window: the UV read was refused */
    bool   clipped;            /* a channel hit the ADC rails, or the ADC stopped answering */
    double trp_noise;          /* one-sigma noise on optics.trp (fang_unmix_noise) */
    double vbat;               /* battery volts before the read; 0 = not measured */
} fang_test_t;

typedef struct {
    double trp_red;        /* tryptophan-equivalent threshold for RED */
    double trp_yellow;      /* threshold for YELLOW (re-test / trend watch) */
    double led_ma_min, led_ma_max;
    double ref_min;        /* reference too low = dirty window or dead LED */
    double noise_max;      /* most one-sigma noise allowed on trp; above it the answer is "test again" */
    double vbat_min;       /* below this the cup asks for a charge instead of testing */
} fang_limits_t;

extern const fang_limits_t FANG_DEFAULT_LIMITS;
fang_result_t fang_decide(const fang_test_t *t, const fang_limits_t *lim, const char **why);
/* True only for a clean GREEN on dry fuel: the one kind of read the fuel ratio may be learned from. */
bool fang_fuel_read_is_clean(const fang_test_t *t, const fang_limits_t *lim);

/* UV safety: the full read (18 s of chopped UV) may only run when every one of these holds. */
bool fang_uv_permitted(bool upright_and_still, bool liquid_present, bool lid_closed_or_cup_seated);
/* The 50 ms probe that looks for liquid over the window (fuel glows under UV, an empty cup does not)
 * may run in an upright, still, seated cup. It is the only UV an empty cup ever gets. */
bool fang_uv_probe_permitted(bool upright_and_still, bool lid_closed_or_cup_seated);

#ifdef __cplusplus
}
#endif
#endif
