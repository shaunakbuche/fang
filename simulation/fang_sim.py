"""FANG validation simulations. Every number on the website's validation section comes from here.

    python3 fang_sim.py            -> figures/*.png + results.json

All results are SIMULATED from published physical constants and datasheet values; the parameter
table at the top of each section lists every input and where it comes from. They are design-stage
evidence, not measurements. design/bench-test-plan.md describes how each one gets measured.

Sections
  1  optics      photon budget, noise floor, limit of detection; the jet-fuel (naphthalene) problem and
                 how two-colour unmixing solves it; Monte Carlo over every uncertain input
  2  impedance   free water vs fuel at the 316L electrodes; how much water trips the sensor
  3  growth      early-warning race: annual kit vs monthly kit vs FANG on every flight day
  4  power       energy per test, tests per charge, standby life
  5  network     FANG Network: Bayesian tracing of a contaminated fuel source
  6  economics   cost per test, the 400x number, payback
"""
import json
import math
import os

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FIG = os.path.join(HERE, "figures")
os.makedirs(FIG, exist_ok=True)
rng = np.random.default_rng(20261212)
R = {}

# ---------------------------------------------------------------- figures: plots.py (website style) or ieee_plots.py (paper)
if os.environ.get("FANG_FIGS") == "ieee":
    import ieee_plots as plots  # noqa: E402
else:
    import plots  # noqa: E402


# ============================================================================
# 1. OPTICS
# ============================================================================
h, c, q, kB, NA = 6.626e-34, 2.998e8, 1.602e-19, 1.381e-23, 6.022e23
P = dict(
    led_mW=13.5,              # ams OSRAM SU CULCN1.VC typical radiant flux at 100 mA (datasheet)
    led_nm=280.0,
    coupling=(0.3, 0.6),      # fraction of LED flux entering the sump through window/bench (geometry estimate)
    trp_per_cell=1.2e7,       # tryptophan residues per bacterial cell (E. coli protein mass x Trp abundance 1.3%)
    eps_trp=5600.0,           # M^-1 cm^-1 at 280 nm (tryptophan)
    qy_trp=(0.08, 0.20),      # protein-bound tryptophan quantum yield range
    depth_cm=0.3,             # illuminated water layer in the sump
    A_bg_280=(0.05, 0.6),     # background absorbance of the water layer over 3 mm at 280 nm
    resp_350=0.17, resp_380=0.20,   # A/W, UV-enhanced Si (Hamamatsu S1336-BQ curve)
    area_350_mm2=5.7, area_380_mm2=1.2, dist_mm=7.0,
    filt_T=0.50, filt_fwhm=10.0,    # hard-coated bandpass peak transmission, nm
    stray=(1e-4, 1e-3), od=4.0,     # excitation reaching each filter; filter blocking (OD4)
    Rf=100e6, Cf=0.95e-12, T_K=300.0,
    # rev B read plan: 18 s of chopped UV as before, but the bright reference gets 1 s and each colour 8.5 s
    T_int_s=8.5, T_ref_s=1.0, chop_hz=500.0,
    naph_mgL=(0.1, 2.0),      # naphthalenes dissolved in tank water bottoms from Jet A (water-soluble fraction)
    eps_naph=5600.0, qy_naph=0.23,
)
lam = np.arange(280.0, 460.0, 0.25)


def gauss(x, mu, fwhm):
    s = fwhm / 2.3548
    return np.exp(-0.5 * ((x - mu) / s) ** 2)


def norm(s):
    return s / np.trapezoid(s, lam)


# emission spectra (area-normalised): bacterial tryptophan vs jet-fuel aromatics
S_trp = norm(gauss(lam, 343.0, 62.0))                                    # protein Trp in cells (peak-T ~340-350)
S_fuel = norm(0.45 * (gauss(lam, 322, 12) + 0.8 * gauss(lam, 336, 13))   # naphthalene
              + 0.40 * (gauss(lam, 327, 13) + 0.8 * gauss(lam, 341, 14))  # methylnaphthalenes
              + 0.15 * (gauss(lam, 332, 14) + 0.8 * gauss(lam, 347, 15))  # dimethylnaphthalenes
              + 0.03 * gauss(lam, 385, 60))                               # broad tail (3-ring aromatics, gums)


def filt(center):
    flat = (np.abs(lam - center) <= P["filt_fwhm"] / 2).astype(float)
    edge = gauss(lam, center, P["filt_fwhm"] * 1.15)
    return P["filt_T"] * np.maximum(flat * 0.92, edge)


F350, F380 = filt(350.0), filt(380.0)
band = lambda S, F: float(np.trapezoid(S * F, lam))  # noqa: E731
f_trp = (band(S_trp, F350), band(S_trp, F380))
f_fuel = (band(S_fuel, F350), band(S_fuel, F380))
R["optics_band_fractions"] = dict(trp_350=f_trp[0], trp_380=f_trp[1], fuel_350=f_fuel[0], fuel_380=f_fuel[1],
                                  trp_ratio_380_350=f_trp[1] / f_trp[0], fuel_ratio_380_350=f_fuel[1] / f_fuel[0])

plots.spectra(lam, S_fuel, S_trp, F350, F380, P["filt_T"],
              f_trp[1] / f_trp[0], f_fuel[1] / f_fuel[0])

# --------------------------------------------------- Monte Carlo photon budget and LOD
N = 200_000
U = lambda lo_hi: rng.uniform(*lo_hi, N)  # noqa: E731
LU = lambda lo_hi: np.exp(rng.uniform(np.log(lo_hi[0]), np.log(lo_hi[1]), N))  # noqa: E731
E_ph = lambda nm: h * c / (nm * 1e-9)  # noqa: E731

phi_led = P["led_mW"] * 1e-3 / E_ph(P["led_nm"]) * U(P["coupling"])          # photons/s into sample
A_bg = LU(P["A_bg_280"])
absorb_frac_per_A = (1 - 10 ** (-A_bg)) / A_bg                                # share of absorbed light per unit absorbance
c_trp_per_cell = P["trp_per_cell"] / NA * 1e3                                 # mol/L per (cell/mL)
A_trp_per_cell = P["eps_trp"] * c_trp_per_cell * P["depth_cm"]
qy = U(P["qy_trp"])
emit_per_cell = phi_led * A_trp_per_cell * absorb_frac_per_A * qy               # photons/s per (cell/mL)
geo = lambda area: area / (4 * math.pi * P["dist_mm"] ** 2)  # noqa: E731
sig350 = emit_per_cell * geo(P["area_350_mm2"]) * f_trp[0] * E_ph(350) * P["resp_350"]   # A per (cell/mL)
sig380 = emit_per_cell * geo(P["area_380_mm2"]) * f_trp[1] * E_ph(380) * P["resp_380"]

# noise in each channel: TIA Johnson + shot noise of stray excitation, averaged over T_int by the lock-in
stray = LU(P["stray"]) * 10 ** (-P["od"])
I_stray350 = P["led_mW"] * 1e-3 * U(P["coupling"]) * stray * geo(P["area_350_mm2"]) * 4 * math.pi * 0.12
enbw = 1 / (2 * P["T_int_s"])
i_j = math.sqrt(4 * kB * P["T_K"] / P["Rf"])


def lockin_fraction(chop_hz, tau=P["Rf"] * P["Cf"]):
    """Share of a chopped signal the lock-in recovers through a first-order amplifier (time constant tau).
    The 100 MOhm amplifiers are still settling at the start of every LED half period."""
    t_half = 1 / (2 * chop_hz)
    return 1 - (2 * tau / t_half) * math.tanh(t_half / (2 * tau))


amp = lockin_fraction(P["chop_hz"])          # 0.81 at the rev B 500 Hz chop (0.62 at rev A's 1 kHz)
# The LED is on for half of the read and the answer is (mean with the LED on) - (mean with it off).
# Each mean averages T/2 of white noise, and their difference doubles the variance, so the noise on the
# signal is 2x what a steady signal averaged for the whole read would have. (Up to here this model used
# 1.11, the sine-reference figure, which was too kind by 1.8x.) The amplifier's own low-pass trims about
# 10% off this; that is left out, so the number errs on the safe side.
CHOP_PENALTY = 2.0
noise350 = np.sqrt((i_j ** 2 + 2 * q * I_stray350) * enbw) * CHOP_PENALTY / amp
noise380 = np.sqrt((i_j ** 2) * enbw) * CHOP_PENALTY / amp                # both referred to the photocurrent
lod_elec = 3 * noise350 / sig350                                     # cells/mL, clean water
# rev A timing for comparison: 1 kHz chop, 6 s per colour
lod_rev_a = lod_elec * amp / lockin_fraction(1000.0) * math.sqrt(P["T_int_s"] / 6.0)

# fuel background: dissolved naphthalenes
naph_M = LU(P["naph_mgL"]) * 1e-3 / 128.17
A_n = P["eps_naph"] * naph_M * P["depth_cm"]
emit_n = phi_led * A_n * absorb_frac_per_A * P["qy_naph"]
bg350 = emit_n * geo(P["area_350_mm2"]) * f_fuel[0] * E_ph(350) * P["resp_350"]
bg380 = emit_n * geo(P["area_380_mm2"]) * f_fuel[1] * E_ph(380) * P["resp_380"]
# (a) single colour with a per-aircraft baseline: limited by drain-to-drain variation of the fuel glow (CV 20%)
lod_single = 3 * 0.20 * bg350 / sig350
# (b) two colours, unmixed with the fuel's own 380/350 ratio, learned by FANG from fuel-only drains of the
#     same fuel load (ratio known to +/-3%); residual error = ratio error x fuel signal in the 380 channel
k_fuel = bg380 / bg350
k_trp = sig380 / sig350
dk = 0.03 * k_fuel
resid = dk * bg350 / (k_trp - k_fuel)
lod_dual = 3 * np.sqrt(resid ** 2 + (noise380 / (k_trp - k_fuel)) ** 2 + noise350 ** 2) / sig350

pct = lambda a: {p: float(np.percentile(a, p)) for p in (5, 50, 95)}  # noqa: E731
R["optics"] = dict(
    params={k: v for k, v in P.items()},
    photons_into_sample_per_s_median=float(np.median(phi_led)),
    signal_350_fA_per_1e4_cells_mL=pct(sig350 * 1e4 * 1e15),
    noise_350_fA_rms=pct(noise350 * 1e15),
    tia_johnson_fA_per_rtHz=i_j * 1e15,
    lockin_fraction_500Hz=amp, lockin_fraction_1kHz=lockin_fraction(1000.0),
    lod_clean_water_cells_mL=pct(lod_elec),
    lod_clean_water_rev_a_timing_cells_mL=pct(lod_rev_a),
    lod_single_colour_with_fuel_cells_mL=pct(lod_single),
    lod_two_colour_with_fuel_cells_mL=pct(lod_dual),
    improvement_two_colour_vs_single_median=float(np.median(lod_single) / np.median(lod_dual)),
    literature_anchor="Low-cost 280/350 nm TLF sensor: LOD 1.4e3 CFU/mL in drinking water (Sensors 2018, 18, 2210)",
    # medians the website's test simulator runs on (web/src/sim.js): photocurrent per cell and per mg/L of
    # dissolved naphthalenes, and the amplifier constants the virtual cup needs to make ADC samples
    web_model=dict(
        trp_350_fA_per_cell_mL=float(np.median(sig350) * 1e15), trp_380_fA_per_cell_mL=float(np.median(sig380) * 1e15),
        fuel_350_fA_per_mgL=float(np.median(bg350 / (naph_M * 128.17 * 1e3)) * 1e15),
        fuel_380_fA_per_mgL=float(np.median(bg380 / (naph_M * 128.17 * 1e3)) * 1e15),
        k_trp=float(np.median(k_trp)), k_fuel=float(np.median(k_fuel)), fuel_ratio_sigma=0.03,
        tia_johnson_fA_per_rtHz=i_j * 1e15, Rf_ohm=P["Rf"], tau_s=P["Rf"] * P["Cf"],
        T_colour_s=P["T_int_s"], T_ref_s=P["T_ref_s"], chop_hz=P["chop_hz"], chop_penalty=CHOP_PENALTY,
    ),
)

plots.detection(lod_elec, lod_dual, lod_single)

# ============================================================================
# 2. IMPEDANCE
# ============================================================================
f = np.logspace(2, 5, 200)
w = 2 * np.pi * f
eps0 = 8.854e-12
# rev B electrodes: two 1.5 mm rods lying on the sump floor, 6 mm apart, 5.1 mm long, tips on the window rim.
# Rods on an insulating floor conduct through the half-space above them, so the cell constant is twice
# that of the same rods in open liquid.
d_pin, gap, L_wet = 1.5e-3, 6.0e-3, 5.1e-3            # electrode diameter, centre spacing, foot length
K = 2 * math.acosh(gap / d_pin) / (math.pi * L_wet)   # cell constant (1/m)
K_REV_A = math.acosh(gap / d_pin) / (math.pi * 2.0e-3)  # rev A: upright pins, 2 mm wetted


def z_cell(sigma, eps_r, cdl=None):
    zb = 1 / (sigma / K + 1j * w * eps_r * eps0 / K)
    if cdl:  # electrode double layer (constant-phase element, n = 0.85)
        zb = zb + 2 / ((1j * w) ** 0.85 * cdl)
    return zb


CDL = 2e-7 * (L_wet / 2.0e-3) / 2            # double layer scales with the wetted area (upper half of the rods)
cases = [("free water, fresh (100 uS/cm)", 100e-4, 80, CDL),
         ("free water, salty/biofilm (2000 uS/cm)", 2000e-4, 80, CDL),
         ("Jet A with antistatic additive (300 pS/m)", 300e-12, 2.1, None),
         ("dry air gap", 1e-15, 1.0, None)]
zs = {}
for lab, s_, er, cdl in cases:
    zs[lab] = np.abs(z_cell(s_, er, cdl))
i1k = np.argmin(np.abs(f - 1e3))
sep = zs["Jet A with antistatic additive (300 pS/m)"][i1k] / zs["free water, fresh (100 uS/cm)"][i1k]
plots.water_vs_fuel(float(zs[cases[0][0]][i1k]), float(zs[cases[1][0]][i1k]), float(zs[cases[2][0]][i1k]), f=f, zs=zs)
# sump geometry: a cone, 17 mm radius and 5 mm deep, down to the 20 mm window. Flat-layer fill model:
# it ignores beading, so the bench test (Q1) measures the real volumes.
r_e, R_s, D_s, r_w = 13.6, 17.0, 5.0, 10.6
h_e_rev_a = D_s * (r_e - r_w) / (R_s - r_w)           # rev A: upright pins left the cone wall this far above the window
vol_to_height = lambda hh: math.pi * hh / 3 * (r_w ** 2 + r_w * (r_w + (R_s - r_w) * hh / D_s) + (r_w + (R_s - r_w) * hh / D_s) ** 2) / 1000  # noqa: E731
# rev B: the electrode feet lie on the floor of a 9.0 x 6.3 mm well at window level, so they are wet as soon
# as the window is (0.3 mm layer). About 48 mm2 of the well lies outside the sump's own floor.
WET_DEPTH, WELL_AREA = 0.3, 48.0
wet_mL = vol_to_height(WET_DEPTH) + WELL_AREA * WET_DEPTH / 1000
# resistance of that thin layer between the feet (sheet of water, fresh 100 uS/cm), against the 3 MOhm line
z_thin = (gap - d_pin) / (100e-4 * WET_DEPTH * 1e-3 * L_wet)
R["impedance"] = dict(cell_constant_per_m=K, z_1kHz_fresh_water_ohm=float(zs[cases[0][0]][i1k]),
                      z_1kHz_salty_water_ohm=float(zs[cases[1][0]][i1k]),
                      z_1kHz_jetA_ohm=float(zs[cases[2][0]][i1k]), fuel_to_water_ratio_1kHz=float(sep),
                      orders_of_magnitude_separation=float(math.log10(sep)),
                      window_covered_at_mL=round(wet_mL, 2),
                      electrodes_wet_at_mL=round(wet_mL, 2),
                      electrodes_wet_at_mL_rev_a=round(vol_to_height(h_e_rev_a), 2),
                      z_1kHz_fresh_water_thin_layer_ohm=float(z_thin),
                      thin_layer_margin_to_3MOhm=float(3.0e6 / z_thin),
                      cell_constant_rev_a_per_m=K_REV_A)

# ============================================================================
# 3. GROWTH: the early-warning race
# ============================================================================
days = np.arange(0, 3 * 365)
trials = 20000
t0 = rng.uniform(0, 365, trials)                         # day contamination starts
td = np.exp(rng.uniform(np.log(1.0), np.log(5.0), trials))  # doubling time, days (tropics, water present)
N0, Ncap = 10.0, 1e8                                     # cells/mL at onset, carrying capacity
heavy = 1e6                                              # 'heavy' working threshold used here (cells/mL)
lod_cons = float(np.median(lod_dual))                    # conservative: intracellular tryptophan only
t_heavy = t0 + td * np.log2(heavy / N0)
# Realistic: a fuel-tank water bottom is not just free cells. Fungal hyphae (Hormoconis resinae, Aspergillus)
# carry 10-1000x the protein of a bacterium per colony-forming unit, and biofilm EPS adds dissolved protein.
# We treat that as a biomass factor BF, log-uniform 10-100, and show both cases. Bench tests replace the guess.
BF = np.exp(rng.uniform(np.log(10), np.log(100), trials))
kit_threshold = 1e3   # a culture kit detects far lower levels, but only on the day it is run
t_kit_level = t0 + td * np.log2(kit_threshold / N0)


def first_check(t_cross, period, offset):
    k = np.ceil((t_cross - offset) / period)
    return offset + k * period


res = {}
for name, period in (("annual kit", 365.0), ("monthly kit", 30.0)):
    res[name] = first_check(t_kit_level, period, rng.uniform(0, period, trials)) + 4.0   # +4 days incubation
lod_draw = rng.choice(lod_dual, trials)
for name, eff in (("FANG, conservative", lod_draw), ("FANG, realistic biomass", lod_draw / BF)):
    t_cross = t0 + td * np.log2(np.maximum(eff, N0 * 1.01) / N0)
    res[name] = t_cross + rng.uniform(0, 1.43, trials)   # tested every flight day (5 per week)
caught = {k: float(np.mean(v <= t_heavy)) for k, v in res.items()}
lag = {k: pct(v - t0) for k, v in res.items()}
warn = {k: pct(t_heavy - v) for k, v in res.items()}
R["growth"] = dict(fang_lod_conservative_cells_mL=lod_cons, biomass_factor="10-100 (log-uniform), assumption",
                   heavy_threshold=heavy, doubling_days="1-5 (log-uniform)",
                   caught_before_heavy=caught, days_from_onset_to_detection=lag, days_of_warning_before_heavy=warn,
                   note="Kits detect lower levels but only on the day they are used, plus ~4 days incubation.")
tt = np.linspace(0, 60, 400)
pop = Ncap / (1 + (Ncap / N0 - 1) * np.exp(-np.log(2) / 2.5 * tt))
lr = float(np.median(lod_dual / np.exp(rng.uniform(np.log(10), np.log(100), lod_dual.size))))
plots.early_warning(tt, pop, lr, lod_cons, heavy, caught, trials)

# ============================================================================
# 4. POWER
# ============================================================================
V = 3.7
loads = {  # (current A at rail, rail V, efficiency to battery, seconds per test)
    "UV LED (100 mA, 9 V boost, 50% duty)": (0.100 * 0.5, 9.0, 0.85, 18),  # 18 s of chopped UV: 1 + 8.5 + 8.5 s (firmware)
    "ESP32-S3 active, radio off": (0.040, 3.3, 0.85, 60),
    "BLE result sync": (0.090, 3.3, 0.85, 4),
    "analog front end + ADC + AD5933": (0.020, 3.3, 0.85, 25),
    "status LED": (0.012, 4.0, 1.0, 5),
}
E_test = {k: I * v / eta * t for k, (I, v, eta, t) in loads.items()}
E_tot = sum(E_test.values())
cap_J = 0.5 * 3600 * V * 0.85                     # 500 mAh, 85% usable
I_sleep = 55e-6 + 8e-6 + 2e-6 + 3e-6              # AP2112 Iq + ESP32 deep sleep + dividers + sensors
tests = cap_J / E_tot
standby_days = cap_J / (I_sleep * V) / 86400
per_day = 6
R["power"] = dict(energy_per_test_J=E_tot, breakdown_J=E_test, tests_per_charge=tests,
                  standby_days=standby_days, days_per_charge_at_6_tests_per_day=1 / (per_day / tests + 86400 * I_sleep * V / cap_J))
plots.power(E_test, tests, standby_days)

# ============================================================================
# 5. NETWORK: which fuel source is contaminated?
# ============================================================================
n_src, n_air, n_days = 6, 25, 30   # 25 aircraft fly per day at a 40-aircraft base
bad = 2
p_pos_bad, p_pos_good = 0.25, 0.04          # chance a reading is positive after fuel from a bad / clean source (assumption)
runs, needed = 2000, []
post_example = None
for rr in range(runs):
    logp = np.zeros(n_src)
    found = None
    hist = []
    for d in range(n_days):
        srcs = rng.integers(0, n_src, n_air)            # each aircraft refuels from a random truck/tank
        pos = rng.random(n_air) < np.where(srcs == bad, p_pos_bad, p_pos_good)
        for s_, y in zip(srcs, pos):
            # likelihood of this reading under 'source j is the bad one'
            pj = np.where(np.arange(n_src) == s_, p_pos_bad, p_pos_good)
            logp += np.log(pj if y else 1 - pj)
        post = np.exp(logp - logp.max()); post /= post.sum()
        hist.append(post.copy())
        if found is None and post.max() > 0.99:
            found = d + 1
    needed.append(found if found else n_days + 1)
    if rr == 0:
        post_example = np.array(hist)
R["network"] = dict(sources=n_src, aircraft=n_air, p_positive_from_bad_source=p_pos_bad, false_positive=p_pos_good,
                    days_to_99pct_identification=pct(np.array(needed)),
                    identified_within_7_days=float(np.mean(np.array(needed) <= 7)))
plots.network(post_example, bad)

# ============================================================================
# 6. ECONOMICS (same assumptions as design/cost-model.md)
# ============================================================================
kit = 136.54                 # $ per lab culture test kit incl. shipping
aircraft, tanks, flight_days = 20, 3, 200
tests_yr = aircraft * tanks * flight_days
fang_yr1 = 499 + aircraft * 15 * 12
R["economics"] = dict(kit_cost_per_test=kit, tests_per_year=tests_yr, kits_per_year_usd=tests_yr * kit,
                      fang_year1_usd=fang_yr1, fang_cost_per_test=fang_yr1 / tests_yr,
                      times_cheaper=kit / (fang_yr1 / tests_yr),
                      single_aircraft_year1_cost_per_test=(499 + 180) / (tanks * flight_days),
                      years_of_fang_per_avoided_100k_cleaning=100000 / fang_yr1)

# ============================================================================
# 7. CIRCUIT (ngspice): run spice/*.cir first (build script does this)
# ============================================================================
SP = os.path.join(HERE, "spice")
if os.path.exists(os.path.join(SP, "tia_ac.txt")):
    ac = np.loadtxt(os.path.join(SP, "tia_ac.txt"), skiprows=1)
    nz = np.loadtxt(os.path.join(SP, "tia_noise.txt"), skiprows=1)
    tr = np.loadtxt(os.path.join(SP, "tia_tran.txt"), skiprows=1)
    led = np.loadtxt(os.path.join(SP, "led_tran.txt"), skiprows=1)
    fz, zt = ac[:, 0], ac[:, 1]
    bw = float(fz[np.argmax(zt < zt[0] / math.sqrt(2))])
    peak_db = float(20 * np.log10(zt.max() / zt[0]))
    n1k = float(np.interp(1e3, nz[:, 0], nz[:, 1]))
    z1k = float(np.interp(1e3, fz, zt))
    t, il = led[:, 0], led[:, 1]
    on = (t > 0.2e-3) & (t < 0.7e-3)
    i_ss = float(np.median(il[(t > 0.6e-3) & (t < 0.7e-3)]))
    t10 = float(t[on][np.argmax(il[on] > 0.1 * i_ss)]); t90 = float(t[on][np.argmax(il[on] > 0.9 * i_ss)])
    over = float((il[on].max() - i_ss) / i_ss * 100)
    outside = on & (np.abs(il - i_ss) > 0.01 * i_ss)
    settle = float(t[outside].max() - 0.2e-3) if outside.any() else 0.0
    R["circuit"] = dict(tia_dc_gain_ohm=float(zt[0]), tia_bandwidth_Hz=bw, tia_peaking_dB=peak_db,
                        tia_input_noise_fA_per_rtHz_at_1kHz=n1k / z1k * 1e15,
                        led_current_mA=i_ss, led_rise_10_90_us=(t90 - t10) * 1e6, led_overshoot_pct=over,
                        led_settling_1pct_us=settle * 1e6)
    plots.circuits(fz, zt, t * 1e3, il, i_ss, settle * 1e6)
    print("circuit", {k: round(v, 3) for k, v in R["circuit"].items()})

json.dump(R, open(os.path.join(HERE, "results.json"), "w"), indent=1, default=float)
print(json.dumps({k: R[k] for k in ("optics_band_fractions",)}, indent=1))
for k in ("lod_clean_water_cells_mL", "lod_single_colour_with_fuel_cells_mL", "lod_two_colour_with_fuel_cells_mL", "signal_350_fA_per_1e4_cells_mL", "noise_350_fA_rms"):
    print(k, {p: f"{v:.3g}" for p, v in R["optics"][k].items()})
print("impedance", {k: (round(v, 3) if isinstance(v, float) else v) for k, v in R["impedance"].items()})
print("growth caught", R["growth"]["caught_before_heavy"]); print("warning days", {k:{p:round(v,1) for p,v in d.items()} for k,d in R["growth"]["days_of_warning_before_heavy"].items()})
print("power", round(R["power"]["energy_per_test_J"], 1), "J/test", round(R["power"]["tests_per_charge"]), "tests", round(R["power"]["standby_days"]), "days standby")
print("network", R["network"]["days_to_99pct_identification"], R["network"]["identified_within_7_days"])
print("economics", {k: round(v, 2) for k, v in R["economics"].items()})
