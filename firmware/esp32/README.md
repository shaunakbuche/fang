# FANG firmware

| Folder | What it is | Status |
|---|---|---|
| `core/` | Portable C99 measurement core: lock-in demodulation, two-colour unmixing (tryptophan vs jet-fuel aromatics), temperature compensation, free-water classification, GREEN/YELLOW/RED decision, UV-safety interlock | **Compiled and unit-tested on a host PC: 21/21 tests pass** (`core/test_output.txt`) |
| `esp32/` | ESP-IDF 5.x application for the ESP32-S3 on the FANG rev A board: drivers for ADS1220, AD5933, TMP117, LIS3DH, the UV LED chopper and the SK6812 status LED | Written against the datasheets and the board's pin map; **not yet built for the target or run on hardware** |

Run the core tests:

```bash
cd core
cc -O2 -std=c99 -Wall -Wextra -Werror fang_core.c test_fang_core.c -lm -o fang_tests && ./fang_tests
```

Build for the board (needs ESP-IDF 5.1+):

```bash
cd esp32
idf.py set-target esp32s3
idf.py build flash monitor
```

## What one test does

1. Pilot presses TEST. The LIS3DH waits until the cup is upright and still.
2. 30 s of settling: free water and biomass sink into the sump over the window.
3. AD5933 measures |Z| at 1 kHz between the two 316L electrodes. Water is 10³–10⁵ Ω, Jet A is >10⁹ Ω.
4. If liquid is present and the cup is still, the 9 V boost turns on and the UV-C LED is chopped at 1 kHz.
   The ADS1220 reads the reference photodiode, the 350 nm channel and the 380 nm channel, 6 s each.
5. The lock-in removes ambient light and mains hum. Dividing by the reference cancels LED ageing.
   The two colours are unmixed to separate bacterial tryptophan from the naphthalene glow of the fuel.
6. Decision: no free water → GREEN. Water without growth → YELLOW (keep draining). Water with growth → RED.
   A dim LED, a dirty window or a tilted cup never produce a result: they abort.
7. The record goes out as one JSON line (USB) and to the phone app over BLE (BLE layer: next milestone).
