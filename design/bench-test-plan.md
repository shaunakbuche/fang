# FANG rev A bench-test plan

Turns every SIMULATED number in [`validation-report.md`](validation-report.md) into a measured one. Organisms are BSL-1 only. Fuel work happens in a ventilated area with no ignition sources, in small volumes.

## Quick proof before 7 January 2027

The full rev A board is built in January. These four tests need no FANG board and give the first MEASURED results. Do them with an adult present, ideally in a school or university lab.

**Safety first.** 280 nm UV-C burns eyes and skin: keep the LED inside a closed box, wear UV-blocking glasses, never look at it. Kerosene or Jet A: under 50 mL at a time, good airflow, nothing that sparks, a closed metal can for waste. Use only BSL-1 organisms (baker's yeast, *E. coli* K-12, *Bacillus subtilis*), and bleach everything after.

| # | Test | What you need | Steps | What it proves | Pass |
|---|---|---|---|---|---|
| Q1 | Water pins | Two 316 stainless (A4) M3 screws 6 mm apart through a cup floor, tips 3 mm up; a multimeter; mineral oil as a fuel stand-in (kerosene or Jet A only in a lab); tap water; salt water (1 g/L) | Measure resistance between the pins in dry oil, then with 0.1, 0.25, 0.5, 1.0, 1.5 and 3 mL of water added and settled. 5 repeats each. Photograph the meter, and photograph where the water sits: one flat layer, or a bead? | Water is easy to tell from fuel electrically | Fuel reads open (over limit) every time; any water that touches both pins reads under 1 MΩ. Record the smallest volume that trips them: rev B's electrodes lie on the floor with their tips on the window, so the model says 0.12 mL; it assumes a flat layer, and water under fuel tends to bead |
| Q2 | Glow spectra (university fluorometer) | A lab spectrofluorometer with quartz cuvettes; L-tryptophan; yeast or *E. coli* K-12 at known counts | Excite at 280 nm, record emission 300–450 nm for: clean water; tryptophan at 1, 10, 100 µg/L; yeast or bacteria at 3–4 dilutions | The microbe glow is there and grows with the count | Straight-line response; record the smallest count that stands above clean water |
| Q3 | Fuel's own glow | As Q2, plus water shaken with kerosene or Jet A for 1 hour, then separated | Record the same spectra for fuel-contacted water, alone and with tryptophan or microbes added | Jet fuel glows where microbes do, and the 350/380 nm ratio tells them apart | Ratio for fuel-water and for microbes differs by at least 3×; two-colour estimate within ±30% of the added amount |
| Q4 | Cup mock-up | 3D-printed cup shell (from `mechanical/`), clear window insert | Drain water-in-fuel into it and film the water sliding onto the window | The cone floor collects the water where the sensor reads | Water covers the window within 30 seconds |

**Report.** Save raw numbers as CSV in `bench/`, one plot per test, and a photo of each setup. On the website, change the matching line from "planned" to "measured" and add the plot.

**Who can help with Q2 and Q3.** A chemistry or biology teacher, or a university lab with a spectrofluorometer (we plan to ask our Georgia Tech Aerospace Engineering contacts). One afternoon covers both.

## Full rev A plan (January–April 2027, built at the Hive and tested through Georgia Tech Aerospace Engineering)

| # | Test | Method | Equipment | Pass criterion |
|---|---|---|---|---|
| B1 | Power rails | Measure at TP1–TP4 on battery, USB and battery+USB; load-step the 3V3 rail with Wi-Fi TX | DMM, scope | 3V3 within ±3%, 3V3A ripple < 50 µV rms, VLED 9.0 ± 0.3 V |
| B2 | Sleep current | Series µA meter, deep sleep, LIS3DH wake armed | µCurrent / PPK2 | ≤ 80 µA, so ≥ 230 days standby |
| B3 | LED current loop | Scope ISENSE (TP5) during the 500 Hz chop; compare the ESP32 ISENSE_MON reading | scope | 100 ± 2 mA, rise < 10 µs, no ringing > 2% |
| B4 | TIA noise and bandwidth | Cover the optics (dark), record PD_SIG/PD_380 spectra; inject a 1 nA test current through 100 MΩ | scope, ADS1220 log | noise ≤ 20 fA/√Hz at 1 kHz; −3 dB 1.2–2.2 kHz |
| B5 | Tryptophan calibration | L-tryptophan in ultrapure water, 0.1–1,000 µg/L, 5 replicates per level in the sump | analytical balance, volumetric glassware | linear R² > 0.99; LOD (3σ blank) reported in µg/L |
| B6 | Fuel-glow interference | Spike tank-bottom water with naphthalene / 1-methylnaphthalene 0.1–2 mg/L, then add tryptophan at fixed levels | as B5 | two-colour estimate within ±20% of added tryptophan at ≥ 3× LOD |
| B7 | Live bacteria | *Bacillus subtilis* / *E. coli* K-12 in Bushnell-Haas + Jet A, counted by plate count; read FANG daily | incubator, plates | signal vs CFU/mL curve; LOD in CFU/mL |
| B8 | Fuel fungus, biomass factor | *Hormoconis resinae* (culture collection, BSL-1) in Bushnell-Haas under Jet A, 2–4 weeks | as B7 | TLF per CFU compared with B7: **measures the biomass factor** |
| B9 | Side by side with kits | Split samples: FANG vs FUELSTAT One (and a lab IP385 subset) | kits, partner lab | agreement on negligible / moderate / heavy ≥ 80% |
| B10 | Free water | Fresh, salty (2,000 µS/cm) and biofilm water in Jet A; drops added 0.05–2 mL | pipettes | water detected at ≤ 1.2 mL, never in dry fuel (0/50 false) |
| B11 | UV interlock | Tilt, shake, empty cup, lid off; measure UV leakage with a UV-C meter at 10 cm | UV-C radiometer | no full read in 7 of 8 interlock states; an empty, upright cup gets the 50 ms probe only; leakage below exposure limits |
| B12 | Fuel compatibility | 7-day soak of PC, POM, FKM, 316L, epoxy in Jet A and 100LL at 40 °C (ASTM D471-style mass/volume change) | balance, oven | < 2% mass change, no crazing |
| B13 | Drop and handling | 1.2 m drops onto concrete (6 faces), gloved one-hand operation | — | no leaks, optics recalibrate within 5% |
| B14 | Battery life | Automated test every 10 min until cut-off | rig | ≥ 200 tests per charge |
| B15 | Lock-in timing | Scope LED_PULSE against the ADS1220 DRDY line during a read. Then compare the lock-in amplitude with a DC (LED held on) reading of the same sample | scope, firmware log | LED edge within 20 µs after each DRDY; amplitude 75–86% of DC at the 500 Hz chop (the model says 81%), equal within 3% on the two colour channels. Also try `CHOP_CONV 1` (1 kHz) and 4 (250 Hz) and keep whichever gives the lowest noise |
| B16 | Gain and empty-cup probe | Log the 50 ms probe and the chosen gain for: empty cup, dry Jet A, water only, water under Jet A. 10 repeats each | firmware log | No clipped read in any case; probe amplitude in dry Jet A at least 10× the empty cup, which sets `PROBE_MIN_V`; the empty cup always ends in "test again" |
| B17 | Colour-channel match | Tryptophan standard in water (no fuel) over the window: log the raw 350 nm and 380 nm readings at 5 concentrations | L-tryptophan solution, firmware log | 380/350 ratio of the raw readings constant within 3%; `CH380_MATCH` set so the scaled ratio is 0.40 (design value 4.38) |

## Order

B1–B4 and B15–B16 (electronics alive, reads in step and in range), then B5–B6 (does the optics work, does unmixing work), then B10–B11 (safety + water), then B7–B9 (biology), then B12–B14 (ruggedness). B5, B6 and B8 decide whether rev B keeps the spectral approach or adds lifetime detection.

## Reporting

Each test logs raw ADC data and conditions to `bench/` as CSV, plus a short markdown result with the plot. The website's validation section switches the matching figure from SIMULATED to MEASURED.
