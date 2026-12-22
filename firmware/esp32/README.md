# FANG firmware

| Folder | What it is | Status |
|---|---|---|
| `core/` | Portable C99 measurement core: streaming lock-in, gain selection, two-colour unmixing (tryptophan vs jet-fuel aromatics), noise estimate, temperature compensation, free-water classification, the GREEN / YELLOW / RED decision, UV-safety interlocks. Plus the 20-byte test record, its JSON line and the on-device history | **Compiled and unit-tested on a host PC: 45/45 core tests and 15/15 record tests pass** (`core/test_output.txt`). The same tests run in CI on every push |
| `esp32/` | ESP-IDF 5.x application for the ESP32-S3 on the FANG rev A board: drivers for ADS1220, AD5933, TMP117, LIS3DH, the UV LED chopper and the SK6812 status LED, and the Bluetooth link to the phone app | **Builds clean with ESP-IDF 5.3 for the ESP32-S3** (625 KB image, 40% of the app partition free). **Not yet run on hardware** |
| `tools/` | `chop_sync_sim.py`: a small simulation of why the LED chop is clocked from the ADC | Simulated |
| `sim/` | The virtual cup: the core and the test sequence run on simulated ADC samples (amplifier settling, thermal and shot noise, ADC range). Builds for a PC and for WebAssembly; the website's "Run a test yourself" section runs it | 11 scenarios pass on a PC (run in CI); the WebAssembly build gives the same numbers. Simulated |

Run the core tests:

```bash
cd core
cc -O2 -std=c99 -Wall -Wextra -Werror fang_core.c test_fang_core.c -lm -o core_tests && ./core_tests
cc -O2 -std=c99 -Wall -Wextra -Werror fang_core.c fang_record.c test_fang_record.c -lm -o record_tests && ./record_tests
```

Build for the board (needs ESP-IDF 5.1+):

```bash
cd esp32
idf.py set-target esp32s3
idf.py build flash monitor
```

## What one test does

1. The pilot presses TEST. If the battery is below 3.3 V the cup asks for a charge and stops there.
2. The LIS3DH waits until the cup is upright and still. Then 30 s of settling: free water and biomass
   sink into the sump over the window.
3. The AD5933 measures |Z| at 1 kHz between the two 316L electrodes, which lie on the sump floor with
   their tips on the window. Water is 10³–10⁵ Ω, Jet A is >10⁹ Ω.
4. A 50 ms UV probe on the 350 nm channel. Jet fuel glows under 280 nm light and an empty cup does not,
   so the probe proves there is liquid over the window. Without water on the pins or a glow in the probe,
   the full UV read is refused: an empty cup gets 50 ms of UV, never 18 s.
5. The UV LED is chopped at 500 Hz for 18 s. The ADS1220 reads the reference photodiode for 1 s, then the
   350 nm channel and the 380 nm channel for 8.5 s each. Each colour is read at the most gain that keeps it inside the ADC range
   (the fuel's own glow can be thousands of times brighter than a few microbes).
6. The lock-in removes ambient light and mains hum. Dividing by the reference cancels LED ageing.
   The two colours are unmixed to separate bacterial tryptophan from the naphthalene glow of the fuel.
7. Decision: no free water → GREEN. Water without growth → YELLOW (keep draining). Water with growth → RED.
8. The record is saved to the history (25 tests), printed as one JSON line over USB, and offered to the
   phone app over Bluetooth for a few seconds. Then the cup sleeps.

## When the answer is "test again" (purple)

A wrong colour is worse than no colour, so any of these ends the test without a result:

| Check | What it catches |
|---|---|
| Cup moved or tilted (LIS3DH, checked between reads) | Water not over the window |
| Battery below 3.3 V | A brown-out during the UV read or the save |
| Nothing over the window (50 ms probe) | An empty cup |
| UV LED current outside 90–110 mA | A failing LED or driver |
| Reference photodiode too low | A dead LED or a blocked reference channel |
| A read hit the ADC rails, or the ADC stopped answering | Sunlight straight on the sensor; a hardware fault |
| Electrode impedance below 50 Ω or unreadable | Shorted or broken pins |
| Noise on the microbe glow above a third of the yellow line | A read too noisy to trust |

One more guard gives YELLOW, not purple: the pins read dry but the glow looks biological. In the
flat-layer model the electrodes are wet as soon as the window is, but water under fuel can bead, so a
small drop on the window may still miss them.

## How the fuel's glow ratio is learned

The unmixing needs the 380/350 ratio of this fuel load's own glow. The cup learns it from dry drains,
5% per test. It only learns from a read that is dry, passed every check above and came out GREEN, and
only if the ratio lies between 0.05 and 0.20 (it has to look like jet fuel). After a change of fuel
supplier, the app's "new fuel" command (0x02 on the command characteristic) takes the ratio afresh from
the next clean dry test.

## Why the LED is clocked from the ADC

The ADS1220 runs from its own oscillator. If the ESP32's timer switched the LED, the ADC's 0.5 ms
conversions would drift across the LED edges and the lock-in would lose or invert the signal
(`tools/chop_sync_sim.py`, simulated). So the firmware switches the LED the moment each conversion
finishes: every conversion sees one LED state from start to finish.

The 100 MΩ photodiode amplifiers (1.68 kHz) are still settling after each LED edge. At rev A's 1 kHz chop
they passed about 62% of the signal. Rev B chops at 500 Hz (`CHOP_CONV 2` in `drivers.h`) and they pass
about 81%, the same for both colours. This is the first thing to measure on real hardware
(bench test B15 in `design/bench-test-plan.md`).
