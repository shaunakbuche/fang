#include "fang_core.h"
#include <math.h>

/* ---------- 1. lock-in ---------------------------------------------------------- */
void fang_lockin_init(fang_lockin_t *li)
{
    li->sum = li->sum2 = 0.0;
    li->pairs = li->n = li->bad = 0;
    li->on = li->off = li->next_on = 0.0;
    li->held = false;
    li->vmin = INFINITY;
    li->vmax = -INFINITY;
}

static void lockin_add(fang_lockin_t *li, double d)
{
    li->sum += d;
    li->sum2 += d * d;
    li->pairs++;
}

void fang_lockin_push(fang_lockin_t *li, double s)
{
    if (!isfinite(s)) { li->bad++; s = 0.0; }
    else { if (s < li->vmin) li->vmin = s; if (s > li->vmax) li->vmax = s; }
    if ((li->n++ & 1u) == 0) { li->next_on = s; return; }      /* LED on: wait for its off sample */
    /* LED off: the pair before this one can now use the off samples on both sides of its on sample,
       which removes linear drift */
    if (li->held) lockin_add(li, li->on - 0.5 * (li->off + s));
    li->on = li->next_on;
    li->off = s;
    li->held = true;
}

double fang_lockin_finish(fang_lockin_t *li, double *stderr_out)
{
    if (li->held) { lockin_add(li, li->on - li->off); li->held = false; }   /* the last pair has one neighbour */
    if (li->pairs == 0) { if (stderr_out) *stderr_out = INFINITY; return 0.0; }
    double pairs = (double)li->pairs, mean = li->sum / pairs;
    if (stderr_out) {
        double var = li->pairs > 1 ? (li->sum2 - pairs * mean * mean) / (pairs - 1) : INFINITY;
        *stderr_out = sqrt(var > 0 ? var : 0) / sqrt(pairs);
    }
    return mean;
}

bool fang_lockin_clipped(const fang_lockin_t *li, double full_scale)
{
    if (li->bad > 0 || li->n == li->bad) return true;
    return li->vmax >= 0.98 * full_scale || li->vmin <= -0.98 * full_scale;
}

double fang_lockin(const double *s, size_t n, double *stderr_out)
{
    fang_lockin_t li;
    fang_lockin_init(&li);
    for (size_t i = 0; i < n; i++) fang_lockin_push(&li, s[i]);
    return fang_lockin_finish(&li, stderr_out);
}

uint8_t fang_pick_gain(double peak_v, double full_scale_g1, double headroom, uint8_t max_gain_log2)
{
    if (!isfinite(peak_v) || peak_v < 0) return 0;              /* no trustworthy probe: stay at gain 1 */
    uint8_t g = 0;
    while (g < max_gain_log2 && peak_v * (double)(1u << (g + 1)) <= headroom * full_scale_g1) g++;
    return g;
}

/* ---------- 2/3. optical model -------------------------------------------------- */
static double temp_factor(const fang_optics_raw_t *raw, const fang_optics_cal_t *cal)
{
    double tc = 1.0 + cal->tempco * (raw->temp_c - cal->t_ref_c);
    return tc < 0.2 ? 0.2 : tc;
}

fang_optics_out_t fang_unmix(const fang_optics_raw_t *raw, const fang_optics_cal_t *cal)
{
    fang_optics_out_t o = {0, 0, false};
    if (!(raw->ref > 0) || !isfinite(raw->s350) || !isfinite(raw->s380) || cal->k_trp <= cal->k_fuel) return o;
    /* normalise both colours to the reference photodiode: LED drift cancels */
    double a = raw->s350 / raw->ref, b = raw->s380 / raw->ref;
    /* a = F + T ; b = k_fuel F + k_trp T  ->  solve for T (tryptophan) and F (fuel) */
    double T = (b - cal->k_fuel * a) / (cal->k_trp - cal->k_fuel);
    double F = a - T;
    o.trp = T * cal->gain_350 / temp_factor(raw, cal);
    o.fuel = F * cal->gain_350;
    o.valid = true;
    return o;
}

double fang_unmix_noise(const fang_optics_raw_t *raw, double se350, double se380, const fang_optics_cal_t *cal)
{
    if (!(raw->ref > 0) || cal->k_trp <= cal->k_fuel || !isfinite(se350) || !isfinite(se380)) return INFINITY;
    /* T = (b - k_fuel a) / (k_trp - k_fuel): the two colour reads are independent, the reference is far quieter */
    double s = sqrt(se380 * se380 + cal->k_fuel * cal->k_fuel * se350 * se350) / raw->ref / (cal->k_trp - cal->k_fuel);
    return s * cal->gain_350 / temp_factor(raw, cal);
}

static bool fuel_ratio(const fang_optics_cal_t *cal, const fang_optics_raw_t *raw, double *k)
{
    if (!(raw->s350 > 0) || !isfinite(raw->s380)) return false;
    *k = raw->s380 / raw->s350;
    if (*k >= cal->k_trp) return false;                              /* looks biological, not fuel */
    return *k >= FANG_K_FUEL_MIN && *k <= FANG_K_FUEL_MAX;           /* and it has to look like jet fuel */
}

bool fang_learn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw, double alpha)
{
    double k;
    if (!fuel_ratio(cal, raw, &k)) return false;
    cal->k_fuel = (1.0 - alpha) * cal->k_fuel + alpha * k;
    return true;
}

bool fang_relearn_fuel_ratio(fang_optics_cal_t *cal, const fang_optics_raw_t *raw)
{
    double k;
    if (!fuel_ratio(cal, raw, &k)) return false;
    cal->k_fuel = k;
    return true;
}

/* ---------- 4. impedance ---------------------------------------------------------- */
fang_water_t fang_classify_water(double z)
{
    if (!(z > 0) || isnan(z)) return FANG_IMP_FAULT;
    if (z < 50.0) return FANG_IMP_FAULT;          /* electrodes shorted */
    /* water: 1e3-1e5 ohm; Jet A: >1e8 ohm (simulation/impedance). Threshold in the 4-decade gap. */
    return z < 3.0e6 ? FANG_WATER : FANG_DRY;
}

/* ---------- 5. decision ----------------------------------------------------------- */
const fang_limits_t FANG_DEFAULT_LIMITS = {
    .trp_red = 1.0,      /* calibrated units: 1.0 = bench-defined 'heavy' biomass level */
    .trp_yellow = 0.35,
    .led_ma_min = 90.0, .led_ma_max = 110.0,
    .ref_min = 0.002,
    .noise_max = 0.35 / 3.0,   /* the yellow line has to stand three sigma clear of the noise */
    .vbat_min = 3.3,
};

fang_result_t fang_decide(const fang_test_t *t, const fang_limits_t *L, const char **why)
{
    const char *w = "";
    fang_result_t r;
    if (t->vbat > 0 && t->vbat < L->vbat_min) { r = FANG_ABORT; w = "battery low: charge the cup"; }
    else if (!t->upright_and_still) { r = FANG_ABORT; w = "cup moved or tilted during the read"; }
    else if (t->no_liquid) { r = FANG_ABORT; w = "nothing over the window: fill the cup and test again"; }
    else if (t->led_current_ma < L->led_ma_min || t->led_current_ma > L->led_ma_max) {
        r = FANG_ABORT; w = "UV LED current out of range: self-test failed";
    }
    else if (t->ref_amplitude < L->ref_min) { r = FANG_ABORT; w = "reference too low: clean the window"; }
    else if (t->clipped) { r = FANG_ABORT; w = "sensor overloaded or not answering: shade the cup and test again"; }
    else if (t->water == FANG_IMP_FAULT) { r = FANG_ABORT; w = "electrode fault"; }
    else if (t->optics.valid && t->trp_noise > L->noise_max) {
        r = FANG_ABORT; w = "reading too noisy: keep the cup still and shaded, then test again";
    }
    else if (t->water == FANG_DRY) {
        /* The pins need about 1 mL of water before they trip. A smaller film on the window can still glow. */
        if (t->optics.valid && t->optics.trp >= L->trp_red) {
            r = FANG_YELLOW; w = "pins read dry but the glow looks biological: drain again and re-test";
        } else { r = FANG_GREEN; w = "no free water: no habitat for microbes"; }
    }
    else if (!t->optics.valid) { r = FANG_YELLOW; w = "water found, optics invalid: re-test"; }
    else if (t->optics.trp >= L->trp_red) { r = FANG_RED; w = "water with microbial growth: send a sample to the lab"; }
    else if (t->optics.trp >= L->trp_yellow) { r = FANG_YELLOW; w = "water with rising biology: drain and re-test"; }
    else { r = FANG_YELLOW; w = "free water, no growth yet: keep draining"; }
    if (why) *why = w;
    return r;
}

bool fang_fuel_read_is_clean(const fang_test_t *t, const fang_limits_t *L)
{
    return t->water == FANG_DRY && t->optics.valid && fang_decide(t, L, NULL) == FANG_GREEN;
}

bool fang_uv_permitted(bool upright_and_still, bool liquid_present, bool seated)
{
    return upright_and_still && liquid_present && seated;
}

bool fang_uv_probe_permitted(bool upright_and_still, bool seated)
{
    return upright_and_still && seated;
}
