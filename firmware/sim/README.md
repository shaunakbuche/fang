# FANG virtual cup

The firmware's test, run on a simulated sensor board. Nothing here is a measurement.

| File | What it is |
|---|---|
| `fang_virtual.c/.h` | Stands in for the hardware drivers. It makes the ADC samples a real board would make (amplifier settling, thermal and shot noise, the ADC's range), then runs the same steps in the same order as `run_test()` in `../esp32/main/main.c`. The measurement core and the record code are compiled in unchanged. |
| `test_fang_virtual.c` | 11 scenarios on a PC: dry fuel, water, water with growth, an empty cup, a bumped cup, bright sun, a low battery, a film that misses the pins, a new fuel load. Each must end the way the firmware's rules say. |
| `scenarios.h` | The model numbers those scenarios use (medians from `simulation/results.json`). |
| `build_wasm.sh` | Builds `web/public/fang_virtual.wasm` for the website. Needs zig (`pip install ziglang`). |
| `run_wasm.mjs` | Runs the same scenarios through the WebAssembly build and prints the same lines. |

```
cc -O2 -std=c99 -Wall -Wextra -Werror ../core/fang_core.c ../core/fang_record.c fang_virtual.c test_fang_virtual.c -lm -o virtual_tests
./virtual_tests > pc.txt
./build_wasm.sh && node run_wasm.mjs > wasm.txt
diff pc.txt wasm.txt     # only the sign of a printed zero and the closing line differ
```

What is assumed, until the bench tests replace it:

- The red line (1.0 in the firmware's units) is set at the glow of 20 million E. coli-like cells per mL.
- Neat fuel over the window glows at 3 nA in the 350 nm channel.
- The fuel's colour ratio moves 3% (one sigma) from test to test.
- Water is a flat layer. Real drops under fuel can bead.
