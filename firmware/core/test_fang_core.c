/* Host unit tests for the FANG core.  cc -O2 -std=c99 -Wall -Wextra fang_core.c test_fang_core.c -lm && ./a.out */
#include "fang_core.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

static int fails = 0, passes = 0;
#define CHECK(cond, msg) do { if (cond) { passes++; } else { fails++; printf("FAIL: %s (line %d)\n", msg, __LINE__); } } while (0)

static double gauss(void)  /* Box-Muller */
{
    double u = (rand() + 1.0) / (RAND_MAX + 2.0), v = (rand() + 1.0) / (RAND_MAX + 2.0);
    return sqrt(-2 * log(u)) * cos(6.283185307179586 * v);
}

static void test_lockin(void)
{
    /* 20 s at 1 kHz chop = 40,000 half-periods. Signal: 1 uV of fluorescence. */
    enum { N = 40000 };
    static double s[N];
    /* (a) 50 mV ambient offset + slow drift + 20 uV white noise */
    for (int i = 0; i < N; i++) {
        double t = i * 0.0005;
        s[i] = 0.05 + 1e-4 * t + 20e-6 * gauss() + ((i % 2 == 0) ? 1e-6 : 0);
    }
    double se, a = fang_lockin(s, N, &se);
    printf("  lock-in (noise): recovered %.3f uV (true 1.000), std err %.3f uV\n", a * 1e6, se * 1e6);
    CHECK(fabs(a - 1e-6) < 4 * se, "lock-in recovers 1 uV under a 50 mV background with drift");
    CHECK(se < 0.25e-6, "lock-in noise averages down with integration time");
    /* (b) add 2 mV of 60 Hz mains hum: 2000x the signal */
    for (int i = 0; i < N; i++) s[i] += 0.002 * sin(2 * 3.14159265358979 * 60 * i * 0.0005 + 0.3);
    a = fang_lockin(s, N, &se);
    printf("  lock-in (+2 mV hum): recovered %.3f uV\n", a * 1e6);
    CHECK(fabs(a - 1e-6) < 0.3e-6, "mains hum 2000x larger than the signal is rejected");
}

static void test_unmix(void)
{
    fang_optics_cal_t cal = {.k_fuel = 0.104, .k_trp = 0.398, .gain_350 = 1.0, .tempco = -0.015, .t_ref_c = 25};
    /* fuel glow 100x stronger than the bacteria: single colour would read 101, truth is 1 */
    double ref = 0.5, F = 100.0, T = 1.0;
    fang_optics_raw_t raw = {.s350 = (F + T) * ref, .s380 = (cal.k_fuel * F + cal.k_trp * T) * ref, .ref = ref, .temp_c = 25};
    fang_optics_out_t o = fang_unmix(&raw, &cal);
    printf("  unmix: tryptophan %.4f (true 1), fuel %.2f (true 100)\n", o.trp, o.fuel);
    CHECK(o.valid && fabs(o.trp - 1.0) < 1e-9 && fabs(o.fuel - 100.0) < 1e-9, "two-colour unmixing exact for known ratios");
    /* LED dims by 30%: both colours and the reference drop together; answer unchanged */
    fang_optics_raw_t dim = raw; dim.s350 *= 0.7; dim.s380 *= 0.7; dim.ref *= 0.7;
    CHECK(fabs(fang_unmix(&dim, &cal).trp - 1.0) < 1e-9, "reference ratio cancels LED ageing");
    /* 10 degC warmer: fluorescence 15% weaker, correction restores it */
    fang_optics_raw_t warm = raw; warm.s350 = (F + T * 0.85) * ref; warm.s380 = (cal.k_fuel * F + cal.k_trp * T * 0.85) * ref; warm.temp_c = 35;
    CHECK(fabs(fang_unmix(&warm, &cal).trp - 1.0) < 1e-6, "temperature compensation");
    /* learning the fuel ratio from fuel-only drains converges */
    fang_optics_cal_t c2 = cal; c2.k_fuel = 0.15;
    for (int i = 0; i < 60; i++) {
        double kk = 0.104 * (1 + 0.01 * gauss());
        fang_optics_raw_t f = {.s350 = 50, .s380 = 50 * kk, .ref = 0.5, .temp_c = 25};
        fang_learn_fuel_ratio(&c2, &f, 0.1);
    }
    printf("  fuel ratio learned: %.4f (true 0.104)\n", c2.k_fuel);
    CHECK(fabs(c2.k_fuel - 0.104) < 0.003, "fuel 380/350 ratio learned from fuel-only drains");
    fang_optics_raw_t bio = {.s350 = 10, .s380 = 4, .ref = 0.5, .temp_c = 25};
    double before = c2.k_fuel; fang_learn_fuel_ratio(&c2, &bio, 0.1);
    CHECK(c2.k_fuel == before, "biological-looking reading is not learned as fuel");
}

static void test_lockin_stream(void)
{
    /* the firmware pushes samples one at a time: same answer as the stored-array version, no 96 kB buffer */
    enum { N = 12001 };                      /* odd on purpose: the unpaired last sample is ignored */
    static double s[N];
    for (int i = 0; i < N; i++) s[i] = 0.01 + 3e-5 * i * 0.0005 + 5e-6 * gauss() + ((i % 2 == 0) ? 2e-6 : 0);
    double se_a, a = fang_lockin(s, N, &se_a), se_b;
    fang_lockin_t li; fang_lockin_init(&li);
    for (int i = 0; i < N; i++) fang_lockin_push(&li, s[i]);
    double b = fang_lockin_finish(&li, &se_b);
    CHECK(a == b && se_a == se_b && li.pairs == N / 2, "streaming lock-in matches the stored-array lock-in exactly");
    CHECK(!fang_lockin_clipped(&li, 2.048 / 64), "a 10 mV background is inside the +/-32 mV range at gain 64");
    /* the fuel's own glow (126 mV in the worked example) would rail the ADC at gain 64: it must be caught */
    fang_lockin_init(&li);
    for (int i = 0; i < 400; i++) fang_lockin_push(&li, (i % 2 == 0) ? 2.048 / 64 : 0.001);
    fang_lockin_finish(&li, NULL);
    CHECK(fang_lockin_clipped(&li, 2.048 / 64), "a read that hits the ADC rail is flagged as clipped");
    /* a sample the ADC never delivered (timeout -> NaN) spoils the read instead of hanging or passing */
    fang_lockin_init(&li);
    for (int i = 0; i < 400; i++) fang_lockin_push(&li, i == 123 ? NAN : 0.001);
    CHECK(isfinite(fang_lockin_finish(&li, NULL)) && fang_lockin_clipped(&li, 2.048), "a dropped ADC sample is flagged");
    fang_lockin_init(&li);
    CHECK(fang_lockin_clipped(&li, 2.048), "a read with no samples is never trusted");
}

static void test_gain(void)
{
    /* auto-range: probe at gain 1, then use the most gain that leaves 40% headroom */
    CHECK(fang_pick_gain(0.126, 2.048, 0.6, 7) == 3, "126 mV of fuel glow -> gain 8, not the gain 64 that clips");
    CHECK(fang_pick_gain(5.5e-6, 2.048, 0.6, 7) == 7, "a few microvolts -> full gain 128");
    CHECK(fang_pick_gain(2.0, 2.048, 0.6, 7) == 0 && fang_pick_gain(NAN, 2.048, 0.6, 7) == 0, "a huge or missing probe -> gain 1");
}

static void test_quality(void)
{
    fang_optics_cal_t cal = {.k_fuel = 0.100, .k_trp = 0.400, .gain_350 = 1.0, .tempco = -0.015, .t_ref_c = 25};
    fang_optics_raw_t raw = {.s350 = 1260, .s380 = 144, .ref = 1.0, .temp_c = 25};
    /* worked example on the website: (144 - 0.100 x 1260) / (0.40 - 0.100) = 60 */
    CHECK(fabs(fang_unmix(&raw, &cal).trp - 60.0) < 1e-9, "worked example: 60 pA of microbe glow under 1,200 pA of fuel glow");
    /* noise: sqrt(se380^2 + (k_fuel se350)^2) / (k_trp - k_fuel) */
    double n = fang_unmix_noise(&raw, 3.0, 0.4, &cal);
    CHECK(fabs(n - sqrt(0.4 * 0.4 + 0.3 * 0.3) / 0.3) < 1e-12, "noise on the unmixed glow follows from the two lock-in errors");
    CHECK(!isfinite(fang_unmix_noise(&raw, NAN, 0.4, &cal)), "an unknown lock-in error gives an unknown (infinite) noise");

    /* the fuel ratio is only ever learned from a reading that looks like jet fuel */
    fang_optics_cal_t c = cal;
    fang_optics_raw_t odd = {.s350 = 100, .s380 = 30, .ref = 1, .temp_c = 25};    /* 0.30: between fuel and microbes */
    fang_optics_raw_t low = {.s350 = 100, .s380 = 2, .ref = 1, .temp_c = 25};     /* 0.02: not fuel either */
    CHECK(!fang_learn_fuel_ratio(&c, &odd, 0.05) && !fang_learn_fuel_ratio(&c, &low, 0.05) && c.k_fuel == 0.100,
          "a ratio outside the jet-fuel window is never learned");
    fang_optics_raw_t batch = {.s350 = 100, .s380 = 11.35, .ref = 1, .temp_c = 25};
    CHECK(fang_relearn_fuel_ratio(&c, &batch) && fabs(c.k_fuel - 0.1135) < 1e-12, "new fuel load: one clean dry read sets the ratio");
    CHECK(!fang_relearn_fuel_ratio(&c, &odd) && fabs(c.k_fuel - 0.1135) < 1e-12, "even a relearn refuses a non-fuel ratio");

    /* decisions that end in 'test again' instead of a wrong colour */
    const fang_limits_t *L = &FANG_DEFAULT_LIMITS;
    const char *why;
    fang_test_t ok = {.upright_and_still = true, .led_current_ma = 100, .ref_amplitude = 0.4, .water = FANG_WATER,
                      .optics = {.trp = 2.0, .fuel = 50, .valid = true}, .trp_noise = 0.02, .vbat = 3.9};
    CHECK(fang_decide(&ok, L, &why) == FANG_RED, "a quiet, unclipped read still gives RED");
    fang_test_t t = ok; t.trp_noise = 0.5;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "a noisy read asks for a re-test instead of showing RED");
    t = ok; t.clipped = true;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "a clipped read (sunlight on the sensor) asks for a re-test");
    t = ok; t.vbat = 3.1;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "a low battery asks for a charge, not a result");
    t = ok; t.water = FANG_DRY; t.no_liquid = true; t.led_current_ma = 0; t.optics.valid = false;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "an empty cup never shows GREEN");
    printf("  empty-cup reason: %s\n", why);

    /* the blind zone: a water film too small for the pins, but glowing like microbes */
    fang_test_t dry = ok; dry.water = FANG_DRY; dry.optics.trp = 0.1;
    CHECK(fang_decide(&dry, L, &why) == FANG_GREEN && fang_fuel_read_is_clean(&dry, L), "clean dry fuel: GREEN, and the fuel ratio may be learned");
    dry.optics.trp = 1.4;
    CHECK(fang_decide(&dry, L, &why) == FANG_YELLOW && !fang_fuel_read_is_clean(&dry, L),
          "dry pins but a biological glow: YELLOW, and the fuel ratio is left alone");
    dry.optics.trp = 0.1; dry.upright_and_still = false;
    CHECK(!fang_fuel_read_is_clean(&dry, L), "an aborted read never changes the fuel ratio");
    CHECK(!fang_fuel_read_is_clean(&ok, L), "a read with water in it never changes the fuel ratio");
}

static void test_water(void)
{
    CHECK(fang_classify_water(3.5e4) == FANG_WATER, "fresh free water (35 kOhm) -> water");
    CHECK(fang_classify_water(6.5e3) == FANG_WATER, "salty / biofilm water -> water");
    CHECK(fang_classify_water(2.8e9) == FANG_DRY, "Jet A (2.8 GOhm) -> dry");
    CHECK(fang_classify_water(10) == FANG_IMP_FAULT, "shorted electrodes -> fault");
    CHECK(fang_classify_water(NAN) == FANG_IMP_FAULT, "NaN -> fault");
}

static void test_decide(void)
{
    const fang_limits_t *L = &FANG_DEFAULT_LIMITS;
    const char *why;
    fang_test_t t = {.upright_and_still = true, .led_current_ma = 100, .ref_amplitude = 0.4, .water = FANG_DRY,
                     .optics = {.trp = 0.0, .fuel = 50, .valid = true}};
    CHECK(fang_decide(&t, L, &why) == FANG_GREEN, "dry sample -> GREEN");
    t.water = FANG_WATER; t.optics.trp = 0.1;
    CHECK(fang_decide(&t, L, &why) == FANG_YELLOW, "free water without growth -> YELLOW");
    t.optics.trp = 2.0;
    CHECK(fang_decide(&t, L, &why) == FANG_RED, "water with growth -> RED");
    printf("  RED reason: %s\n", why);
    t.led_current_ma = 40;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "dim LED never reports a result");
    t.led_current_ma = 100; t.upright_and_still = false;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "tilted cup aborts");
    t.upright_and_still = true; t.ref_amplitude = 0.0001;
    CHECK(fang_decide(&t, L, &why) == FANG_ABORT, "dirty window aborts");
}

static void test_uv_interlock(void)
{
    int ok = 0;
    for (int m = 0; m < 8; m++) ok += fang_uv_permitted(m & 1, m & 2, m & 4);
    CHECK(ok == 1, "UV LED permitted in exactly one of 8 interlock states");
    CHECK(fang_uv_permitted(true, true, true), "UV allowed when upright, liquid present, seated");
    CHECK(fang_uv_probe_permitted(true, true) && !fang_uv_probe_permitted(false, true) && !fang_uv_probe_permitted(true, false),
          "the 50 ms liquid probe still needs an upright, still, seated cup");
}

int main(void)
{
    srand(12);
    printf("FANG core tests\n");
    test_lockin(); test_lockin_stream(); test_gain(); test_unmix(); test_quality(); test_water(); test_decide(); test_uv_interlock();
    printf("%d passed, %d failed\n", passes, fails);
    return fails ? 1 : 0;
}
