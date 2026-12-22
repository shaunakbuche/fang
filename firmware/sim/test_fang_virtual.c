/* PC test of the virtual cup: each scenario must end the way the firmware's rules say.
 *   cc -O2 -std=c99 -Wall -Wextra -Werror ../core/fang_core.c ../core/fang_record.c fang_virtual.c test_fang_virtual.c -lm
 */
#include "fang_virtual.h"
#include "scenarios.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static int fails;
#define CHECK(c) do { if (!(c)) { printf("FAIL line %d: %s\n", __LINE__, #c); fails++; } } while (0)

static double lock_fraction(void) { double th = 1.0 / 1000.0; return 1.0 - (2 * FV_TAU / th) * tanh(th / (2 * FV_TAU)); }

static void bench(double water_z, double cells, double naph_mgL, double dry_fuel)
{
    fv_bench_t *b = fv_bench();
    memset(b, 0, sizeof *b);
    b->vbat = 3.9; b->z_ohm = water_z; b->temp_c = 25; b->led_ma = 100; b->ref_v = FV_REF_V;
    b->i350_a = (cells * FV_TRP350_FA + naph_mgL * FV_FUEL350_FA) * 1e-15 + dry_fuel;
    b->i380_a = (cells * FV_TRP380_FA + naph_mgL * FV_FUEL380_FA) * 1e-15 + dry_fuel * FV_FUEL380_FA / FV_FUEL350_FA;
    b->noise_a_rthz = FV_NOISE; b->rf_ohm = FV_RF; b->tau_s = FV_TAU;
    b->still[0] = b->still[1] = b->still[2] = b->still[3] = 1;
    b->seed = 7;
}

static const fv_out_t *run(const char *name)
{
    const fv_out_t *o = fv_run();
    printf("%-22s result=%d water=%d trp=%.4f noise=%.4f s350=%.4e s380=%.4e g=%g/%g k=%.5f uv=%.2f | %s\n", name,
           (int)o->result, (int)o->water, o->trp, o->trp_noise, o->s350_v, o->s380_v, o->gain350, o->gain380,
           o->k_fuel_after, o->uv_seconds, o->why);
    printf("  %s\n", o->json);
    return o;
}

int main(void)
{
    const fv_out_t *o;
    double gain = FV_REF_V / (FV_RED_CELLS * FV_TRP350_FA * 1e-15 * FV_RF * lock_fraction());
    fv_reset(gain);

    bench(2.23e9, 0, 0, FV_DRY_FUEL_A);                 o = run("dry clean fuel");
    CHECK(o->result == 0 && o->water == 0 && o->learned == 1 && o->uv_read == 1);
    CHECK(fabs(o->uv_seconds - 18.1) < 1e-9);           /* 0.05 + 1 + 8.5 + 0.05 + 8.5 */
    CHECK(fabs(o->trp) < 0.05);

    bench(27.2e3, 0, 0.5, 0);                           o = run("water, no microbes");
    CHECK(o->result == 1 && o->water == 1 && fabs(o->trp) < 0.35);
    CHECK(o->trp_noise > 0 && o->trp_noise < 0.02);

    bench(27.2e3, 1.0e8, 0.5, 0);                       o = run("water with growth");
    CHECK(o->result == 2 && fabs(o->trp - 5.0) < 0.15);
    CHECK(fabs(o->s380_v / o->s350_v - (0.398 * 1e8 * FV_TRP350_FA + 0.1036 * 0.5 * FV_FUEL350_FA) / (1e8 * FV_TRP350_FA + 0.5 * FV_FUEL350_FA)) < 0.004);

    bench(27.2e3, 1.0e7, 0.5, 0);                       o = run("water, rising");
    CHECK(o->result == 1 && o->trp > 0.35 && o->trp < 1.0);

    bench(1.0e12, 0, 0, 0);                             o = run("empty cup");
    CHECK(o->result == 3 && o->no_liquid == 1 && o->uv_read == 0 && fabs(o->uv_seconds - 0.05) < 1e-9);

    bench(27.2e3, 0, 0.5, 0); fv_bench()->still[2] = 0; o = run("bumped mid-read");
    CHECK(o->result == 3 && strstr(o->why, "moved") != NULL);

    bench(27.2e3, 0, 0.5, 0); fv_bench()->dc350_a = 40e-9; fv_bench()->dc380_a = 40e-9; o = run("bright sunlight");
    CHECK(o->result == 3 && o->clipped == 1);

    bench(27.2e3, 0, 0.5, 0); fv_bench()->vbat = 3.2;   o = run("low battery");
    CHECK(o->result == 3 && o->uv_probe == 0);

    bench(2.23e9, 6.0e7, 0.5, 0);                       o = run("film misses the pins");
    CHECK(o->result == 1 && o->water == 0 && o->trp >= 1.0);

    /* the lock-in's own noise estimate must match the physics: thermal + shot noise, chopped */
    bench(27.2e3, 0, 0, 0);                             o = run("clean water, no fuel");
    {
        double i_sigma = FV_NOISE * sqrt(2.0 / 8.5);                 /* amps, on (mean on - mean off) */
        double v_sigma = i_sigma * FV_RF;
        CHECK(o->se350_v > 0.6 * v_sigma && o->se350_v < 1.6 * v_sigma);
        CHECK(o->gain350 == 128);
    }

    /* a new fuel load: the next clean dry read replaces the learned ratio outright */
    fv_new_fuel();
    bench(2.23e9, 0, 0, FV_DRY_FUEL_A); fv_bench()->i380_a *= 1.08; o = run("new fuel, relearn");
    CHECK(o->learned == 2 && fabs(o->k_fuel_after - 0.1036 * 1.08) < 0.002);

    printf(fails ? "\n%d check(s) FAILED\n" : "\nall virtual-cup checks passed\n", fails);
    return fails != 0;
}
