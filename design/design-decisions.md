# FANG design decisions

Why each major choice was made, what else we considered, and what would change our mind. Component-level reasons for every part on the board are in `hardware/kicad/design.json` (field `why`) and in the BOM.

| # | Decision | Alternatives considered | Why | Revisit if |
|---|---|---|---|---|
| D1 | **Form factor: replace the fuel-tester cup** | Reader base for existing cups, dip wand, smart drain valve, airline flow cell | Pilots already drain into a cup before every flight, so zero new steps; nothing installed on the aircraft means no aircraft-part approval | Operators want automated logging from installed sensors (v3: smart drain valve) |
| D2 | **Detect tryptophan fluorescence (280 nm → ~350 nm)** | ATP bioluminescence (consumables), immunoassay (consumables), culture (days), impedance-only | Every bacterium and fungus contains tryptophan, no reagents, result in seconds; published low-cost sensors reach ~10³ CFU/mL | Bench B8 shows tank biomass gives too little signal |
| D3 | **Two emission colours (350 + 380 nm)** | Single 350 nm channel; 3-band; lifetime | Jet A naphthalenes glow at 320–340 nm and swamp a single channel (simulated 1.3×10⁸ cells/mL LOD). Two colours give 19× better; cheapest fix on the same board | B6 shows unmixing error above ±20%, then go 3-band or lifetime (rev C) |
| D4 | **Reference photodiode on the LED** | Open-loop LED drive | UV-C LEDs lose output with age and temperature; ratio cancels both | — |
| D5 | **Chopped LED + lock-in** (500 Hz, clocked from the ADC) | DC measurement | Rejects sunlight, 50/60 Hz hum and amplifier drift (unit test: 2,000× hum rejected) | — |
| D6 | **100 MΩ photovoltaic-mode TIA (OPA2376)** | Photoconductive bias, SiPM, PMT | Femtoamp signals; zero-bias gives lowest dark current; SiPM/PMT cost and HV | Lifetime detection (needs fast detector) |
| D7 | **Free-water check by impedance (AD5933)** | Optical water detection, capacitive (ESP32 touch) | Water vs Jet A is 4.9 decades apart: robust. "No water, no bugs" decides most tests GREEN | Cost-down: ESP32 capacitive sensing likely enough (saves ~$11) |
| D8 | **ESP32-S3-WROOM-1 module** | nRF52840, STM32 + separate radio | Pre-certified Wi-Fi + BLE (avoids ~$10k radio certification), native USB, ample ADC/GPIO | Power budget becomes critical |
| D9 | **Op-amp current sink + 9 V boost for the LED** | LED driver IC, resistor | UV-C LED Vf ~6–7 V > battery; precise, chop-able current; boost is off by default (safety) | — |
| D10 | **Separate switchable analog rail (LP5907)** | One LDO | 6.5 µVrms noise for the femtoamp front end; turning it off also kills the LED loop (second safety layer) | — |
| D11 | **70 mm round 2-layer board, optics at centre** | Rectangular board, 4 layers | Fits the cup; 2-layer is cheapest; ground pours on both sides; optical axis offset 3 mm so the ESP32 module fits with its antenna over a copper-free cap | EMI or noise problems in B4 |
| D12 | **Cone floor + sump with fused-silica window** | Flat floor | Water is denser than fuel; the cone concentrates water and biomass onto a 20 mm UV-transparent window | — |
| D13 | **Materials: PC, POM, FKM, 316L, fused silica** | PETG, nitrile, aluminium | All used in fuel systems; nitrile and many plastics swell in aromatics; ordinary glass absorbs 280 nm | B12 shows swelling |
| D14 | **UV interlock: upright, still, wet** | Lid switch only | 280 nm is hazardous; accelerometer + impedance confirm the cup is in use, at no extra cost | — |
| D15 | **Schematic and PCB generated from one Python file** | Hand-drawn schematic | Single source of truth, so schematic/board/BOM can't drift; machine-checkable (331/331 pins) | — |
| D16 | **Early market: humanitarian bush aviation** | Airlines first, flight schools first | Hottest, wettest fuel, drum refuelling, no labs nearby, high cost of grounding; distinct from typical student projects | Field partner access |
