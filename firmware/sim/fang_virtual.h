/*
 * FANG virtual cup: the firmware's test sequence run against a simulated sensor board.
 *
 * The measurement core (../core/fang_core.c) and the record code (../core/fang_record.c) are compiled in
 * unchanged. This file stands in for the hardware drivers: it makes the ADC samples a real board would
 * make (amplifier settling, thermal and shot noise, ADC range) and then runs the same steps, in the
 * same order, as run_test() in ../esp32/main/main.c. It builds for a PC (test_fang_virtual.c) and for
 * WebAssembly (build_wasm.sh), where the website's "Run a test yourself" section calls it.
 *
 * Everything it produces is SIMULATED. It shows what the firmware would decide for a given sample;
 * it is not a measurement.
 */
#ifndef FANG_VIRTUAL_H
#define FANG_VIRTUAL_H
#ifdef __cplusplus
extern "C" {
#endif

#define FV_TRACE 96          /* points kept of each colour read's running estimate */

/* The bench: the sample in the cup and the world around it. All doubles so any caller can fill it. */
typedef struct {
    double vbat;             /* battery volts */
    double z_ohm;            /* |Z| at 1 kHz between the electrodes */
    double temp_c;           /* sample temperature */
    double led_ma;           /* UV LED current during pulses */
    double ref_v;            /* reference photodiode amplitude at the ADC, volts */
    double i350_a, i380_a;   /* photocurrent with the LED on, amps (the part that follows the LED) */
    double dc350_a, dc380_a; /* steady stray light, amps */
    double noise_a_rthz;     /* amplifier current noise, A per root Hz (100 MOhm Johnson noise) */
    double rf_ohm, tau_s;    /* colour amplifier gain and time constant (Rf x Cf) */
    double still[4];         /* accelerometer says "upright and still": after settling, after the
                                reference read, after the 350 nm read, after the 380 nm read (0 or 1) */
    double seed;             /* noise seed: the same seed gives the same test */
} fv_bench_t;

/* What one test produced. All doubles, then the two strings. */
typedef struct {
    double result;           /* 0 green, 1 yellow, 2 red, 3 test again */
    double water;            /* 0 dry, 1 free water, 2 fault */
    double uv_probe, uv_read;/* 1 if the 50 ms probe ran / if the full 18 s read ran */
    double probe_v, probe_peak_v;
    double ref_v, led_ma;
    double gain350, gain380; /* ADC gain picked for each colour (1, 2, 4 ... 128) */
    double s350_v, se350_v, s380_v, se380_v;   /* lock-in amplitude and standard error, volts; the 380 nm
                                                  pair is already in 350-equivalent units (CH380_MATCH) */
    double clipped, no_liquid;
    double trp, fuel, trp_noise;               /* calibrated units, as the firmware reports them */
    double k_fuel_before, k_fuel_after, learned;
    double uv_seconds;
    double n350, n380;       /* points in each trace */
    double trace350[FV_TRACE], trace380[FV_TRACE];   /* running lock-in estimate, volts */
    char   why[96];
    char   json[256];        /* the line the cup prints over USB */
} fv_out_t;

void              fv_reset(double gain_350);   /* factory state; gain_350 is the calibration constant */
void              fv_new_fuel(void);           /* the app's "new fuel" command */
double            fv_k_fuel(void);
fv_bench_t       *fv_bench(void);              /* fill this, then call fv_run() */
const fv_out_t   *fv_run(void);

#ifdef __cplusplus
}
#endif
#endif
