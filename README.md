# FANG: Fuel Analysis of Nascent Growth

**A smart fuel-tester cup that checks aircraft fuel for microbial contamination in 60 seconds, every flight day, with no consumables.**

[![firmware tests](https://github.com/shaunakbuche/fang/actions/workflows/firmware.yml/badge.svg)](https://github.com/shaunakbuche/fang/actions/workflows/firmware.yml)

Website: **https://shaunakbuche.github.io/fang/**

<p align="center">
  <img src="paper/ieee/figs/cup.png" alt="Exploded CAD render of the FANG cup: clear cup, sump with window, sensor board and base" width="360">
  <img src="hardware/outputs/fang-pcb-top-green-1k.png" alt="Render of the 70 mm round FANG main board, top side" width="360">
</p>
<p align="center"><sub>Left: exploded render of the cup from the CadQuery model. Right: render of the rev A main board. Both are generated from the files in this repo.</sub></p>

Pilots already drain fuel into a clear cup before every flight to look for water. FANG *is* that cup, and it answers the question the cup never could: is something growing in my fuel? Water sinks into a sump with a fused-silica window. A 280 nm UV LED makes the tryptophan in bacteria and fungi glow, and two photodiodes read that glow in two colours (350 nm and 380 nm) so the naphthalene glow of jet fuel can be subtracted. Two stainless electrodes measure free water. One light gives the answer: green, yellow or red.

By Shaunak Buche and Vishesh Sood.

---

## What's in this repository

| Folder | Contents | Status |
|---|---|---|
| [`hardware/`](hardware) | KiCad 7 schematic + PCB for the rev A main board, generated from one Python design file. Gerbers, drill, BOM, pick-and-place, STEP, renders, DRC report | **Schematic verified (331/331 pins), PCB routed, DRC 0 violations, 0 unconnected** |
| [`mechanical/`](mechanical) | Parametric CadQuery model of the cup: 17 parts, STEP/STL per part, assembly STEP, GLB for the web. `fit_check.py` loads the real board into the cup | Rev B (electrodes at the window rim): **0 collisions, 0 stray-light paths** against the KiCad board ([`fit-report.md`](mechanical/fit-report.md)). Not yet printed |
| [`simulation/`](simulation) | Optics (photon budget, Monte Carlo LOD, jet-fuel interference), impedance, ngspice circuits, early-warning, power, FANG Network source tracing, economics | All results labelled **SIMULATED**; `results.json` |
| [`firmware/`](firmware) | Portable C measurement core + record/history code + ESP-IDF application for the ESP32-S3, with the Bluetooth link to the app | Core **45/45** and record **15/15** host tests pass, and the virtual cup (`firmware/sim`) ends 11 simulated scenarios the way the rules say (all run in CI); **builds clean** with ESP-IDF 5.3 for the ESP32-S3 (625 KB image, 40% of the app partition free). Not yet run on hardware |
| [`design/`](design) | Design decisions, validation report, bench-test plan (with the quick proof before January), originality search, operator interview kit, video script, funding sources, cost model and three-year plan | |
| [`web/`](web) | Website source: Vite + three.js + GSAP + Lenis. Scroll story, clickable 3D cup, a test simulator that runs the firmware core in the browser, business plan. [`web/tools/film`](web/tools/film) holds the scripts that render the opening film | Source |
| [`docs/`](docs) | Built website served by GitHub Pages (`cd web && npm run assets && npm run build`) | Live |

## Headline numbers

| | Value | Source |
|---|---|---|
| Time to result | 60 s (30 s settle + 20 s read + checks) | firmware |
| Cost per test (20-aircraft school, 12,000 tests/yr) | $0.34 vs $136.54 kit → ≈400× | `simulation/fang_sim.py` §6 |
| Blind spot | 365 days → 1 day (99.7% smaller) | IATA: test at least every 12 months |
| Bacteria detectable, clean water | ~3,800 cells/mL (5–95%: 2,200–7,300), 8.5 s reads as in firmware | simulation, same order as a published 1,400 CFU/mL low-cost sensor |
| Jet-fuel interference | single colour 1.3×10⁸ → two colours 6.7×10⁶ cells/mL (19× better, conservative) | simulation |
| Free water vs Jet A | 4.9 decades apart in impedance; electrodes wet at 0.12 mL in a flat-layer model (rev A: 1.1 mL) | simulation |
| 100 MΩ amplifier | 100 MV/A, 1.68 kHz, 13.5 fA/√Hz | ngspice |
| UV LED current sink | 100.2 mA, 4.4 µs rise, 0.06% overshoot | ngspice |
| Battery | 22.4 J/test, 252 tests/charge (about 4 busy days at a 20-plane school, 36 days at 6 tests a day), 260 days standby | calculation |
| FANG Network | contaminated fuel source found in a median 5 days (40-aircraft base) | simulation |
| Prototype BOM | $525 (two catalogue optical filters are $325 of it) | `hardware/outputs/cost_summary.json` |
| Volume parts / cost to build and ship | $107 / $158 at 1,000 a year, all-in (assembly, QA, calibration, packaging, shipping) → 68% margin at $499; cost-down target $75 parts | [`design/cost-model.md`](design/cost-model.md) |

<p align="center">
  <img src="simulation/figures/optics_lod_montecarlo.png" alt="Simulated limit of detection from the Monte Carlo optics model" width="640">
</p>
<p align="center"><sub>Simulated limit of detection (Monte Carlo optics model). Simulated, pending bench tests.</sub></p>

The biggest open question is how much tryptophan-like fluorescence a real tank biofilm carries per colony. Conservative (free bacteria only), FANG sees growth late; with fungal and biofilm biomass at 10–100× more protein per colony, it catches 86% of contaminations before "heavy". The first bench tests measure exactly this. See [`design/validation-report.md`](design/validation-report.md).

The full method and results are written up in the research paper ([`web/public/fang-research-paper.pdf`](web/public/fang-research-paper.pdf)), with a one-page summary ([`web/public/fang-one-page.pdf`](web/public/fang-one-page.pdf)). The paper's LaTeX source is in `paper/journal/` (IEEE journal template; build with `latexmk -pdf paper.tex`); the one-page summary and an earlier conference-format draft are in `paper/ieee/`. The figures come from `FANG_FIGS=ieee python3 simulation/fang_sim.py`. The paper also reports a simulated end-to-end campaign ([`data/`](data)), labelled simulated throughout.

## Rebuild everything

```bash
./build.sh            # schematic -> netlist check -> PCB place/route/DRC -> fab files -> CAD -> simulations -> firmware tests
```

Needs KiCad 7 (`kicad-cli`, `pcbnew` Python), Java 25 + Freerouting 2.6 (Maven Central `app.freerouting:freerouting`), Python with `kiutils`, `cadquery`, `trimesh`, `numpy`, `matplotlib`, and `ngspice`. Each stage can also be run on its own; see the README in each folder.

## Copyright

Copyright © 2026 Shaunak Buche and Vishesh Sood. All rights reserved. FANG is not open source: these files are shared for review only. See [`LICENSE.md`](LICENSE.md).

The night map in the website's opening film is built from map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, used under the Open Database Licence.
