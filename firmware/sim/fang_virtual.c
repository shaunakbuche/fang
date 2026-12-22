#include "fang_virtual.h"
#include "../core/fang_core.h"
#include "../core/fang_record.h"
#include <math.h>
#include <stdint.h>
#include <string.h>

/* ---- the same constants as ../esp32/main/main.c and drivers.h ------------------------------------- */
#define ADS1220_FULL_SCALE_V 2.048
#define CHOP_CONV 2
#define HALF_PERIODS_PER_S (2000 / CHOP_CONV)
#define REF_HALF_PERIODS    (1 * HALF_PERIODS_PER_S)
#define COLOUR_HALF_PERIODS (17 * HALF_PERIODS_PER_S / 2)
#define PROBE_HALF_PERIODS  (HALF_PERIODS_PER_S / 20)
#define PROBE_MIN_V        0.0005
#define GAIN_HEADROOM      0.6
#define K_FUEL_FACTORY     0.104
#define CH380_MATCH        4.384
#define CONV_S             (1.0 / 2000.0)      /* one ADS1220 conversion at 2000 samples a second */
#define TIA_RAIL_V         3.0                 /* the amplifiers run from 3.3 V */

enum { CH_350 = 0, CH_REF = 1, CH_380 = 2 };

static fang_optics_cal_t cal;
static bool     s_new_fuel;
static uint16_t s_next_id = 1;
static fang_log_t s_log;
static fv_bench_t B;
static fv_out_t   O;

/* ---- noise: xorshift64* and a sum of twelve uniforms (no libm, so a PC and a browser agree bit for bit) */
static uint64_t s_rng = 0x9E3779B97F4A7C15ull;
static double uniform(void)
{
    s_rng ^= s_rng >> 12; s_rng ^= s_rng << 25; s_rng ^= s_rng >> 27;
    return (double)((s_rng * 0x2545F4914F6CDD1Dull) >> 11) * (1.0 / 9007199254740992.0);
}
static double gauss(void)
{
    double s = 0;
    for (int i = 0; i < 12; i++) s += uniform();
    return s - 6.0;
}

/* ---- the simulated analogue front end ----------------------------------------------------------- */
static double s_frac[2][CHOP_CONV];   /* share of the LED-on signal seen in conversion c of an on / off half period */

static void front_end_init(void)
{
    /* A first-order amplifier (time constant tau) driven by a square wave, averaged over each conversion. */
    double x = CONV_S / B.tau_s;
    for (int c = 0; c < CHOP_CONV; c++) {
        double lag = B.tau_s > 0 ? (exp(-x * c) - exp(-x * (c + 1))) / x : 0.0;
        s_frac[1][c] = 1.0 - lag;     /* LED on: rising towards the full signal */
        s_frac[0][c] = lag;           /* LED off: the tail still decaying */
    }
}

/* One conversion, in volts at the ADC input, as ads_fetch() returns it. */
static double adc_conv(int ch, uint8_t gain_log2, bool led_on, int c)
{
    double v;
    if (ch == CH_REF) {
        v = (led_on ? B.ref_v : 0.0) + 4.0e-6 * gauss();          /* 1 MOhm amplifier: fast and quiet */
    } else {
        double i_led = ch == CH_350 ? B.i350_a : B.i380_a;
        double i_dc  = ch == CH_350 ? B.dc350_a : B.dc380_a;
        double i_now = i_led * s_frac[led_on ? 1 : 0][c] + i_dc;
        /* thermal noise of the feedback resistor plus shot noise of whatever light is falling on the diode */
        double dens = sqrt(B.noise_a_rthz * B.noise_a_rthz + 2.0 * 1.602e-19 * (i_now > 0 ? i_now : 0));
        double i = i_now + dens * sqrt(1.0 / (2.0 * CONV_S)) * gauss();
        v = i * B.rf_ohm;
        if (v > TIA_RAIL_V) v = TIA_RAIL_V;
    }
    double fs = ADS1220_FULL_SCALE_V / (double)(1u << gain_log2);
    if (v > fs) v = fs;
    if (v < -fs) v = -fs;
    /* the board wires the reference and 380 nm channels with the opposite sign; the firmware flips them back */
    return ch == CH_350 ? v : -v;
}

/* drivers.c capture_lockin(): the LED is toggled on the ADC's own clock, two conversions per half period */
static void capture_lockin(fang_lockin_t *li, int ch, size_t half_periods, uint8_t gain_log2, double *led_ma,
                           double sign, double *trace, double *n_trace)
{
    size_t every = half_periods / FV_TRACE; if (every < 2) every = 2; every += every & 1;
    size_t nt = 0;
    fang_lockin_init(li);
    for (size_t i = 0; i < half_periods; i++) {
        double acc = 0;
        for (int c = 0; c < CHOP_CONV; c++) acc += adc_conv(ch, gain_log2, (i % 2) == 0, c);
        fang_lockin_push(li, acc / CHOP_CONV);
        if (trace && li->pairs > 0 && (i + 1) % every == 0 && nt < FV_TRACE) trace[nt++] = sign * li->sum / (double)li->pairs;
    }
    if (n_trace) *n_trace = (double)nt;
    if (led_ma) *led_ma = B.led_ma;
    O.uv_seconds += (double)half_periods / HALF_PERIODS_PER_S;
}

typedef struct { double amp, se, peak; bool clipped; } channel_t;

static channel_t read_channel(int ch, uint8_t gain, double sign, size_t half_periods, double *led_ma,
                              double *trace, double *n_trace)
{
    fang_lockin_t li;
    channel_t c;
    capture_lockin(&li, ch, half_periods, gain, led_ma, sign, trace, n_trace);
    c.amp = sign * fang_lockin_finish(&li, &c.se);
    c.clipped = fang_lockin_clipped(&li, ADS1220_FULL_SCALE_V / (1 << gain));
    c.peak = fmax(fabs(li.vmin), fabs(li.vmax));
    return c;
}

static uint8_t gain_for(const channel_t *probe)
{
    return probe->clipped ? 0 : fang_pick_gain(probe->peak, ADS1220_FULL_SCALE_V, GAIN_HEADROOM, 7);
}

/* ---- public ------------------------------------------------------------------------------------- */
void fv_reset(double gain_350)
{
    cal.k_fuel = K_FUEL_FACTORY; cal.k_trp = 0.398; cal.gain_350 = gain_350; cal.tempco = -0.015; cal.t_ref_c = 25;
    s_new_fuel = false; s_next_id = 1;
    fang_log_clear(&s_log);
}
void   fv_new_fuel(void) { s_new_fuel = true; }
double fv_k_fuel(void)   { return cal.k_fuel; }
fv_bench_t *fv_bench(void) { return &B; }

/* The steps of run_test() in ../esp32/main/main.c, in the same order. */
const fv_out_t *fv_run(void)
{
    const fang_limits_t *L = &FANG_DEFAULT_LIMITS;
    fang_test_t t = {0};
    fang_optics_raw_t raw = {0};
    double z = NAN, temp = NAN;

    memset(&O, 0, sizeof O);
    O.k_fuel_before = cal.k_fuel;
    s_rng = 0x9E3779B97F4A7C15ull ^ (uint64_t)(B.seed < 0 ? -B.seed : B.seed);
    if (s_rng == 0) s_rng = 1;
    front_end_init();

    t.vbat = B.vbat;
    if (t.vbat >= L->vbat_min) {
        /* ... 30 s settling happens here on the real cup ... */
        t.upright_and_still = B.still[0] != 0;
        z = B.z_ohm;
        t.water = fang_classify_water(z);
        temp = B.temp_c;
        raw.temp_c = temp;
        if (fang_uv_probe_permitted(t.upright_and_still, true)) {
            channel_t p350 = read_channel(CH_350, 0, +1.0, PROBE_HALF_PERIODS, NULL, NULL, NULL);
            bool liquid = t.water == FANG_WATER || (!p350.clipped && p350.amp >= PROBE_MIN_V);
            O.uv_probe = 1; O.probe_v = p350.amp; O.probe_peak_v = p350.peak;
            if (fang_uv_permitted(t.upright_and_still, liquid, true)) {
                double ma = 0;
                channel_t ref = read_channel(CH_REF, 0, -1.0, REF_HALF_PERIODS, &ma, NULL, NULL);
                bool still = B.still[1] != 0;
                uint8_t g350 = gain_for(&p350);
                channel_t c350 = read_channel(CH_350, g350, +1.0, COLOUR_HALF_PERIODS, NULL, O.trace350, &O.n350);
                still = still && B.still[2] != 0;
                channel_t p380 = read_channel(CH_380, 0, -1.0, PROBE_HALF_PERIODS, NULL, NULL, NULL);
                uint8_t g380 = gain_for(&p380);
                channel_t c380 = read_channel(CH_380, g380, -1.0, COLOUR_HALF_PERIODS, NULL, O.trace380, &O.n380);
                t.upright_and_still = still && B.still[3] != 0;
                /* the 380 nm photodiode is smaller: bring it into the 350 nm channel's units */
                c380.amp *= CH380_MATCH; c380.se *= CH380_MATCH;
                for (int i = 0; i < FV_TRACE; i++) O.trace380[i] *= CH380_MATCH;
                raw.ref = ref.amp; raw.s350 = c350.amp; raw.s380 = c380.amp;
                t.led_current_ma = ma;
                t.ref_amplitude = raw.ref;
                t.clipped = ref.clipped || c350.clipped || c380.clipped;
                t.optics = fang_unmix(&raw, &cal);
                t.trp_noise = fang_unmix_noise(&raw, c350.se, c380.se, &cal);
                O.uv_read = 1; O.ref_v = ref.amp; O.led_ma = ma;
                O.gain350 = (double)(1u << g350); O.gain380 = (double)(1u << g380);
                O.s350_v = c350.amp; O.se350_v = c350.se; O.s380_v = c380.amp; O.se380_v = c380.se;
            } else {
                t.no_liquid = !liquid;
            }
        }
    }

    const char *why = "";
    fang_result_t r = fang_decide(&t, L, &why);
    if (s_new_fuel && t.water == FANG_DRY && t.optics.valid && r != FANG_ABORT && fang_relearn_fuel_ratio(&cal, &raw)) {
        s_new_fuel = false;
        t.optics = fang_unmix(&raw, &cal);
        r = fang_decide(&t, L, &why);
        O.learned = 2;
    } else if (fang_fuel_read_is_clean(&t, L)) {
        O.learned = fang_learn_fuel_ratio(&cal, &raw, 0.05) ? 1 : 0;
    }

    fang_record_t rec = {
        .id = s_next_id, .result = (uint8_t)r, .water = (uint8_t)t.water,
        .trp = (float)t.optics.trp, .fuel = (float)t.optics.fuel, .z_ohm = (float)z,
        .temp_centi = isfinite(temp) ? (int16_t)lround(temp * 100.0) : INT16_MIN,
        .vbat_mv = (uint16_t)lround(t.vbat * 1000.0),
    };
    fang_record_json(&rec, why, t.led_current_ma, O.json, sizeof O.json);
    fang_log_push(&s_log, &rec);
    s_next_id = (s_next_id == 0xFFFF) ? 1 : (uint16_t)(s_next_id + 1);

    O.result = (double)r; O.water = (double)t.water;
    O.clipped = t.clipped; O.no_liquid = t.no_liquid;
    O.trp = t.optics.valid ? t.optics.trp : NAN; O.fuel = t.optics.valid ? t.optics.fuel : NAN;
    O.trp_noise = t.optics.valid ? t.trp_noise : NAN;
    O.k_fuel_after = cal.k_fuel;
    strncpy(O.why, why, sizeof O.why - 1);
    return &O;
}
