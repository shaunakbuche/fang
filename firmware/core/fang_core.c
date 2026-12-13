#include "fang_core.h"
#include <math.h>

double fang_lockin(const double *s, size_t n, double *stderr_out)
{
    size_t pairs = n / 2;
    if (pairs == 0) { if (stderr_out) *stderr_out = INFINITY; return 0.0; }
    double sum = 0.0, sum2 = 0.0;
    for (size_t i = 0; i < pairs; i++) {
        /* on - average of the neighbouring off samples removes linear drift */
        double off = s[2 * i + 1];
        if (2 * i + 3 < n) off = 0.5 * (s[2 * i + 1] + s[2 * i + 3]);
        double d = s[2 * i] - off;
        sum += d; sum2 += d * d;
    }
    double mean = sum / pairs;
    if (stderr_out) {
        double var = pairs > 1 ? (sum2 - pairs * mean * mean) / (pairs - 1) : INFINITY;
        *stderr_out = sqrt(var > 0 ? var : 0) / sqrt((double)pairs);
    }
    return mean;
}

fang_optics_out_t fang_unmix(const fang_optics_raw_t *raw, const fang_optics_cal_t *cal)
{
    fang_optics_out_t o = {0, 0, false};
    if (raw->ref <= 0 || cal->k_trp <= cal->k_fuel) return o;
    /* normalise both colours to the reference photodiode: LED drift cancels */
    double a = raw->s350 / raw->ref, b = raw->s380 / raw->ref;
    /* a = F + T ; b = k_fuel F + k_trp T  ->  solve for T (tryptophan) and F (fuel) */
    double T = (b - cal->k_fuel * a) / (cal->k_trp - cal->k_fuel);
    double F = a - T;
    double tc = 1.0 + cal->tempco * (raw->temp_c - cal->t_ref_c);
    if (tc < 0.2) tc = 0.2;
    o.trp = T * cal->gain_350 / tc;
    o.fuel = F * cal->gain_350;
    o.valid = true;
    return o;
}

void fang_learn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw, double alpha)
{
    if (raw->s350 <= 0) return;
    double k = raw->s380 / raw->s350;
    if (k <= 0 || k >= cal->k_trp) return;        /* reject: looks biological, not fuel */
    cal->k_fuel = (1.0 - alpha) * cal->k_fuel + alpha * k;
}

fang_water_t fang_classify_water(double z)
{
    if (!(z > 0) || isnan(z)) return FANG_IMP_FAULT;
    if (z < 50.0) return FANG_IMP_FAULT;          /* electrodes shorted */
    /* water: 1e3-1e5 ohm; Jet A: >1e8 ohm (simulation/impedance). Threshold in the 4-decade gap. */
    return z < 3.0e6 ? FANG_WATER : FANG_DRY;
}

const fang_limits_t FANG_DEFAULT_LIMITS = {
    .trp_red = 1.0,      /* calibrated units: 1.0 = bench-defined 'heavy' biomass level */
    .trp_yellow = 0.35,
    .led_ma_min = 90.0, .led_ma_max = 110.0,
    .ref_min = 0.002,
};

fang_result_t fang_decide(const fang_test_t *t, const fang_limits_t *L, const char **why)
{
    const char *w = "";
    fang_result_t r;
    if (!t->upright_and_still) { r = FANG_ABORT; w = "cup moved or tilted during the read"; }
    else if (t->led_current_ma < L->led_ma_min || t->led_current_ma > L->led_ma_max) {
        r = FANG_ABORT; w = "UV LED current out of range: self-test failed";
    }
    else if (t->ref_amplitude < L->ref_min) { r = FANG_ABORT; w = "reference too low: clean the window"; }
    else if (t->water == FANG_IMP_FAULT) { r = FANG_ABORT; w = "electrode fault"; }
    else if (t->water == FANG_DRY) { r = FANG_GREEN; w = "no free water: no habitat for microbes"; }
    else if (!t->optics.valid) { r = FANG_YELLOW; w = "water found, optics invalid: re-test"; }
    else if (t->optics.trp >= L->trp_red) { r = FANG_RED; w = "water with microbial growth: send a sample to the lab"; }
    else if (t->optics.trp >= L->trp_yellow) { r = FANG_YELLOW; w = "water with rising biology: drain and re-test"; }
    else { r = FANG_YELLOW; w = "free water, no growth yet: keep draining"; }
    if (why) *why = w;
    return r;
}

bool fang_uv_permitted(bool upright_and_still, bool liquid_present, bool seated)
{
    return upright_and_still && liquid_present && seated;
}
