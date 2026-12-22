# FANG validation report: design stage

Every number here comes from `simulation/fang_sim.py`, `simulation/spice/*.cir`, `hardware/scripts/check_netlist.py`, the KiCad DRC, or `firmware/core/test_fang_core.c`. Results marked **SIMULATED** come from physical models and datasheet values, not measurements; [`bench-test-plan.md`](bench-test-plan.md) describes how each one gets measured on rev A hardware.

## 1. Electronics verification (done, deterministic)

| Check | Tool | Result |
|---|---|---|
| Schematic connectivity | KiCad's own netlist export vs `design.json`, pin by pin | **64/64 nets, 331/331 pins identical** |
| Footprints exist, every mapped pin has a pad | `check_netlist.py` against KiCad 7 libraries | pass |
| Every IC has MPN and manufacturer | `check_netlist.py` | pass |
| PCB design rules (0.15 mm clearance, 0.127 mm min track, 0.2 mm min drill, 0.35 mm edge) | `pcbnew.WriteDRCReport` | **0 violations, 0 unconnected pads** |
| Routing | Freerouting 2.6.0, 2 layers | 0 unrouted, 0 violations; GND poured both layers |
| Antenna keep-out | ESP32-S3-WROOM-1 rule area respected; copper-free cap at board edge | pass |

## 2. Optics (SIMULATED, Monte Carlo, 200,000 draws)

**Model.** 13.5 mW at 280 nm (ams OSRAM SU CULCN1.VC), 30–60% coupled into a 3 mm water layer in the sump. Each bacterial cell carries ~1.2×10⁷ tryptophan residues (protein mass × 1.3% Trp). ε₂₈₀ = 5,600 M⁻¹cm⁻¹, quantum yield 0.08–0.20. Inner-filter effect from a background absorbance of 0.05–0.6. Collection by solid angle onto a 5.7 mm² (350 nm) or 1.2 mm² (380 nm) UV-enhanced Si photodiode at 7 mm, behind 10 nm FWHM bandpass filters (T = 0.5, OD4). Noise: 100 MΩ Johnson noise (12.9 fA/√Hz), shot noise from stray excitation leaking through OD4, a lock-in average over 20 s and a 1.11 square-wave penalty.

| Result | Median (5–95%) |
|---|---|
| 350 nm signal from 10⁴ cells/mL | 60 fA (32–105) |
| Noise (8.5 s lock-in, 500 Hz chop; the amplifiers pass 81% of the signal; LED on half the time) | 7.7 fA rms |
| **LOD, clean water** | **3.8×10³ cells/mL (2,200–7,300), rev B read plan as in firmware** |
| The same with rev A timing (1 kHz chop passes 62%, 6 s reads) | 5.9×10³ cells/mL |
| LOD with Jet A naphthalenes (0.1–2 mg/L), single colour | 1.3×10⁸ (3.0×10⁷–5.2×10⁸) |
| **LOD with Jet A, two-colour unmixing** | **6.7×10⁶ (1.6×10⁶–2.8×10⁷)**, 19× better |

**Sanity check against literature:** a low-cost 280/350 nm tryptophan sensor reported an LOD of 1.4×10³ CFU/mL in drinking water (Sensors 2018, 18, 2210). Our clean-water figure lands on it.

**The jet-fuel problem.** Jet A contains ~1.8 wt% naphthalene, which fluoresces near 320–340 nm under 280 nm excitation (US 10,895,533). Dissolved in tank water at mg/L levels, it outshines intracellular tryptophan by orders of magnitude. A single-colour sensor is not viable in fuel. FANG's answer is a second colour: at 380 nm tryptophan keeps 40% of its 350 nm signal while the naphthalene family keeps ~10%. The firmware learns each fuel load's 380/350 ratio from fuel-only drains (±3% assumed) and solves for the biological part.

**Limits of this model.**
- Spectra are Gaussian approximations.
- The naphthalene family's spectral shape varies with fuel composition.
- The ±3% ratio-learning accuracy is an assumption.
- The model counts only intracellular tryptophan of free bacteria.

## 3. Early warning (SIMULATED, 20,000 contamination events)

Logistic growth from 10 cells/mL with doubling times of 1–5 days (log-uniform). "Heavy" is a working threshold of 10⁶ cells/mL. Kits detect 10³ but only on the day they're run, plus 4 days of incubation. FANG tests every flight day (5/week).

| Strategy | Caught before "heavy" |
|---|---|
| Annual kit | 6% |
| Monthly kit | 64% |
| FANG, conservative (free bacteria only) | 0% |
| **FANG, realistic biomass factor 10–100×** | **86%** |

**What this means.** The answer hinges on the biomass factor: how much tryptophan-like fluorescence a real tank biofilm (fungal hyphae, EPS) gives per colony-forming unit, compared with a free bacterium. We have not measured it. It is the first item in the bench-test plan. If it turns out near 1, FANG's fluorescence channel needs the lifetime upgrade (§7) before it adds value over the free-water channel.

## 4. Free-water impedance (SIMULATED)

Rev B: two 1.5 mm 316L rods, 6 mm apart, each bent to an L. The feet lie on the sump floor in a well at window level, 5.1 mm long, with their tips on the rim of the window. The cell constant is 258 m⁻¹ (parallel-cylinder formula, doubled because rods on an insulating floor conduct through the half-space above them), with a double-layer constant-phase element for water.

| Medium | |Z| at 1 kHz |
|---|---|
| Fresh free water (100 µS/cm) | 27 kΩ |
| The same water as a 0.3 mm layer between the feet | 290 kΩ |
| Salty / biofilm water (2,000 µS/cm) | 5.1 kΩ |
| Jet A with antistatic additive (300 pS/m) | 2.2 GΩ |

Water and fuel sit 4.9 decades apart, and the decision threshold is 3 MΩ. In a flat-layer model of the sump, a 0.3 mm layer of free water (0.12 mL) covers the window and wets the electrode feet at the same time. Rev A's upright pins left the cone wall 2.6 mm above the window and needed 1.1 mL. The model ignores beading; bench test Q1 measures the real volume.

## 5. Circuits (ngspice)

- **350 nm transimpedance amplifier:** single-pole OPA2376 macro-model (5.5 MHz GBW), with a 65 pF photodiode. Gain 100 MV/A, −3 dB at 1.68 kHz, no peaking, 13.5 fA/√Hz at 1 kHz (resistor-noise limited).
- **UV LED current sink:** OPA2333 macro-model (350 kHz GBW), AO3400A level-1 MOSFET, 4.99 Ω sense resistor, R14/C11 compensation, chopped at 1 kHz. Result: 100.2 mA, 4.4 µs rise, 0.06% overshoot, settles within 1% in 11.9 µs.

These macro-models leave out op-amp voltage noise, output-swing limits under load and real MOSFET capacitance curves. Bench tests B3 and B4 measure the real circuit.

## 6. Power, network, economics

- **Energy:** 22.4 J per test (ESP32 awake for 60 s dominates), so 252 tests per 500 mAh charge and 260 days of standby (~70 µA sleep current).
- **Network:** 6 fuel sources and 25 flights/day at a 40-aircraft base, with readings positive with probability 0.25 after fuel from the bad source and 0.04 otherwise. A Bayesian posterior names the bad source with 99% confidence in a median 5 days (84% within a week).
- **Economics:** 20 aircraft × 3 tanks × 200 flight days = 12,000 tests/yr. Kits: $1.64M. FANG: $4,099, so $0.34/test (≈400×). One aircraft in year one: $1.13/test. One avoided $100k cleaning pays for 24 years of FANG.

## 7. Firmware (host unit tests: core 45/45, record 15/15)

Builds clean for the ESP32-S3 with ESP-IDF 5.3. Not yet run on hardware. The December design review
([`design-review-2026-12.md`](design-review-2026-12.md)) added the checks in the lower half of this table.

| Behaviour | Result |
|---|---|
| Lock-in recovery of 1 µV under a 50 mV background with drift | 0.83 ± 0.17 µV recovered |
| Mains hum 2,000× the signal | rejected (0.85 µV recovered) |
| Two-colour unmixing with fuel glow 100× stronger than biology | exact |
| LED ageing cancelled by the reference ratio | yes |
| Temperature compensation | yes |
| Fuel-ratio learning | converges to ±0.3% |
| Biological-looking readings are not learned as fuel | yes |
| Decision logic | dry → GREEN, water → YELLOW, growth → RED |
| Aborts (dim LED, tilted cup, dirty window, electrode fault) | never produce a result |
| UV interlock | permits exactly 1 of 8 states |
| Sample-by-sample lock-in | identical to the stored-array version, no sample buffer |
| A read that hits the ADC rails, or a dropped ADC sample | flagged; the test ends in "test again" |
| Gain selection | 126 mV of fuel glow reads at gain 8, a few microvolts at gain 128 |
| Worked example on the website | 60 pA of microbe glow recovered under 1,200 pA of fuel glow |
| Fuel-ratio learning guards | only from a clean dry GREEN read; never a ratio outside 0.05 to 0.20 |
| Noisy read, low battery, empty cup | "test again", never a colour |
| Dry pins but a biological glow | YELLOW, and the fuel ratio is left alone |

## 8. Known gaps and next steps

1. **Biomass factor:** measure TLF per CFU for fuel-tank organisms (bench B7–B8).
2. **Fluorescence lifetime (rev C):** tryptophan decays in ~3 ns, naphthalene in tens of ns. Frequency-domain detection at ~10 MHz would separate them without relying on spectra, but needs a faster detector and amplifier.
3. **Optical bench packaging:** finalise the bench outline against the placed board (3D clearance check in KiCad/FreeCAD).
4. **Datasheet checks:** verify the land patterns of the UV LED and GUVA-S12SD and the photodiode pinouts (marked VERIFY).
5. **ESP-IDF build and BLE layer:** build for the target and run on hardware.
