# FANG rev A bench-test plan

Turns every SIMULATED number in [`validation-report.md`](validation-report.md) into a measured one. Organisms are BSL-1 only. Fuel work happens in a ventilated area with no ignition sources, in small volumes.

| # | Test | Method | Equipment | Pass criterion |
|---|---|---|---|---|
| B1 | Power rails | Measure at TP1–TP4 on battery, USB and battery+USB; load-step the 3V3 rail with Wi-Fi TX | DMM, scope | 3V3 within ±3%, 3V3A ripple < 50 µV rms, VLED 9.0 ± 0.3 V |
| B2 | Sleep current | Series µA meter, deep sleep, LIS3DH wake armed | µCurrent / PPK2 | ≤ 80 µA, so ≥ 230 days standby |
| B3 | LED current loop | Scope ISENSE (TP5) during the 1 kHz chop; compare the ESP32 ISENSE_MON reading | scope | 100 ± 2 mA, rise < 10 µs, no ringing > 2% |
| B4 | TIA noise and bandwidth | Cover the optics (dark), record PD_SIG/PD_380 spectra; inject a 1 nA test current through 100 MΩ | scope, ADS1220 log | noise ≤ 20 fA/√Hz at 1 kHz; −3 dB 1.2–2.2 kHz |
| B5 | Tryptophan calibration | L-tryptophan in ultrapure water, 0.1–1,000 µg/L, 5 replicates per level in the sump | analytical balance, volumetric glassware | linear R² > 0.99; LOD (3σ blank) reported in µg/L |
| B6 | Fuel-glow interference | Spike tank-bottom water with naphthalene / 1-methylnaphthalene 0.1–2 mg/L, then add tryptophan at fixed levels | as B5 | two-colour estimate within ±20% of added tryptophan at ≥ 3× LOD |
| B7 | Live bacteria | *Bacillus subtilis* / *E. coli* K-12 in Bushnell-Haas + Jet A, counted by plate count; read FANG daily | incubator, plates | signal vs CFU/mL curve; LOD in CFU/mL |
| B8 | Fuel fungus, biomass factor | *Hormoconis resinae* (culture collection, BSL-1) in Bushnell-Haas under Jet A, 2–4 weeks | as B7 | TLF per CFU compared with B7: **measures the biomass factor** |
| B9 | Side by side with kits | Split samples: FANG vs FUELSTAT One (and a lab IP385 subset) | kits, partner lab | agreement on negligible / moderate / heavy ≥ 80% |
| B10 | Free water | Fresh, salty (2,000 µS/cm) and biofilm water in Jet A; drops added 0.05–2 mL | pipettes | water detected at ≤ 1.2 mL, never in dry fuel (0/50 false) |
| B11 | UV interlock | Tilt, shake, empty cup, lid off; measure UV leakage with a UV-C meter at 10 cm | UV-C radiometer | no emission in 7 of 8 interlock states; leakage below exposure limits |
| B12 | Fuel compatibility | 7-day soak of PC, POM, FKM, 316L, epoxy in Jet A and 100LL at 40 °C (ASTM D471-style mass/volume change) | balance, oven | < 2% mass change, no crazing |
| B13 | Drop and handling | 1.2 m drops onto concrete (6 faces), gloved one-hand operation | — | no leaks, optics recalibrate within 5% |
| B14 | Battery life | Automated test every 10 min until cut-off | rig | ≥ 200 tests per charge |

## Order

B1–B4 (electronics alive), then B5–B6 (does the optics work, does unmixing work), then B10–B11 (safety + water), then B7–B9 (biology), then B12–B14 (ruggedness). B5, B6 and B8 decide whether rev B keeps the spectral approach or adds lifetime detection.

## Reporting

Each test logs raw ADC data and conditions to `bench/` as CSV, plus a short markdown result with the plot. The website's validation section switches the matching figure from SIMULATED to MEASURED.
