# Design review, 21 December 2026

A pass over the whole product before the board is built. It found six problems in the firmware that would
have shown up on the first day of bench testing, and fixed them. It left the cup's geometry and every
headline number alone. Nothing here has run on hardware yet.

## Fixed in the firmware

| # | Problem | What it would have done | Fix |
|---|---|---|---|
| 1 | The LED chop was timed by the ESP32, the ADC by its own oscillator | The ADC's 0.5 ms conversions drift across the LED edges. The lock-in loses or inverts the signal, the reference reads negative, and every test ends in "test again" (`firmware/tools/chop_sync_sim.py`, simulated) | The LED is switched the moment each ADC conversion finishes, so every conversion sees one LED state |
| 2 | Both colours were read at a fixed gain of 64 (±32 mV range) | The fuel's own glow in the worked example is 126 mV at the amplifier. The read would clip, with no check | A 50 ms look at gain 1 picks the gain for each 6 s read. Any read that touches the ADC rails ends in "test again" |
| 3 | "Is there liquid?" was true whenever the impedance was a finite number | It always is. The UV LED would run for 18 s in an empty cup | A 50 ms UV probe looks for the fuel's glow. No water on the pins and no glow means no full read |
| 4 | The fuel's glow ratio was learned from any dry reading | It was learned even from a tilted or failed read, and from any ratio below the microbe ratio | Learned only from a dry read that passed every check and came out GREEN, and only if the ratio looks like jet fuel (0.05 to 0.20) |
| 5 | Waiting for the ADC had no time limit | A dead ADC would hang the cup with the UV supply on | 5 ms time limit; the read is marked bad |
| 6 | The lock-in's noise estimate was computed and thrown away | A noisy read (sunlight, a shaking hand) gave a colour anyway | Noise on the microbe glow above a third of the yellow line ends in "test again" |

Also: the 96 kB sample buffer is gone (the lock-in now runs one sample at a time), the cup asks for a
charge below 3.3 V instead of testing, and the app has a "new fuel" command for a change of fuel supplier.
Core host tests went from 21 to 45. The ESP32-S3 build is 625 KB.

One repo fix: `firmware/esp32/sdkconfig.defaults` was being ignored by git, so a fresh clone could not
build the Bluetooth code. It is now tracked.

## Rev B, the same day: the three open items below are now done

| Open item | Rev B change | Result (simulated or checked by computer) |
|---|---|---|
| Pins needed 1.1 mL; the window needs 0.1 mL | The two electrodes are L-shaped. They lie on the sump floor in a well at window level, tips on the rim of the window. The board is unchanged | Flat-layer model: wet at 0.12 mL, with the window. Fit check: 0 collisions, 0 stray-light paths, tips 0.2 mm outside the clear aperture |
| Amplifiers pass 63% of the signal at a 1 kHz chop | Chop at 500 Hz (two ADC conversions per LED state) | 81% of the signal (`firmware/tools/chop_sync_sim.py`) |
| The reference read took 6 of the 18 s | Reference 1 s, each colour 8.5 s. Still 18 s of UV, so the battery numbers hold | Noise 16% lower |

Net effect on the detection limit in clean water: 2,100 bacteria per mL with the settling loss now in the
model. The same model gives 3,300 for rev A's timing. Water reads 27 kΩ and Jet A 2.2 GΩ between the new
electrodes, still 4.9 decades apart.

The simulated campaign in `data/` was generated for rev A. Its two "below the wetting volume" rows
(0.15 and 0.55 mL reading dry) are what this change is for. The beading question is still open, and bench
test Q1 answers it.

## Found on 21 December (the text below is the review as first written)

**1. The pins need about 1 mL of water. The window needs about 0.1 mL.**
Between those two volumes the pins read dry and the light is green, but a water film can sit on the window.
The firmware now shows yellow if that film glows like microbes. It can't tell a faintly glowing film from a
new fuel load: two colours aren't enough for that.

The 1.1 mL is from a flat-layer model. Water under jet fuel beads (the capillary length is about 4 to 5 mm),
so the real number may be larger. Bench test Q1 now measures it at six volumes. For rev B, the pins should
sit where the first drop collects: at the window's edge, not 14 mm out on the cone wall.

This was left alone because the paper and the simulated campaign both state the 1.1 mL figure.

**2. At a 1 kHz chop the photodiode amplifiers pass about 63% of the signal.**
The 100 MΩ amplifiers have a 1.68 kHz bandwidth, so they are still settling for the first part of every
0.5 ms half period. The optical simulation assumes all of the signal. If the bench confirms 63%, the
detection limit is about 1.6 times higher than simulated (about 3,300 bacteria per mL in clean water, not
2,100), unless the chop is slowed. `CHOP_CONV 2` in `drivers.c` (500 Hz) recovers about 81%. Bench test B15
measures this. The simulation and the headline number were not changed.

**3. The reference photodiode is read for 6 s.**
It is thousands of times brighter than the colour channels and needs perhaps 1 s. Giving the other 5 s to
the two colours would lower the noise by about 16%. Not changed: the paper and the power model state 6 s
reads.

## What to check first on the real board

Bench tests B15 (lock-in timing) and B16 (gain and the empty-cup probe) in
[`bench-test-plan.md`](bench-test-plan.md). They take an hour with a scope and decide two constants:
`PROBE_MIN_V` and `CHOP_CONV`.

## 22 December: two more findings, from building the test simulator

The website's "Run a test yourself" section runs the firmware core on simulated ADC samples
(`firmware/sim`). Building it sample by sample showed two things the summary models had missed.

**7. The noise model was too kind by 1.8 times. Fixed in the simulation.**
The LED is on for half of each read, and the answer is the mean with the LED on minus the mean with it
off. Each mean averages only half the read, and subtracting them doubles the variance. So the noise on
the signal is twice what a steady signal averaged for the whole read would have. `simulation/fang_sim.py`
used 1.11 (the figure for a sine-wave reference). It now uses 2.0.

| | Before | Now |
|---|---|---|
| Noise, 350 nm channel, 8.5 s read | 4.3 fA rms | 7.7 fA rms |
| Detection limit, clean water (median) | 2,100 bacteria per mL | 3,800 bacteria per mL (2,200 to 7,300) |
| The same with rev A timing | 3,300 | 5,900 |
| Detection limit in fuel-contacted water, two colours | 6.7 million | 6.7 million (set by the fuel's glow, not by noise) |
| Share of contaminations caught before "heavy" | 86% | 86% |

The virtual cup's own lock-in reports the same noise from its samples, which is how the error showed up.
The website, the README and the validation report now say 3,800. The paper and the one-page summary still
say 2,100 and need the same correction.

**8. The two colour channels were not in the same units. Fixed in the firmware.**
The 380 nm photodiode (S1336-18BQ, 1.2 mm²) is smaller than the 350 nm one (S1336-5BQ, 5.7 mm²). Both
amplifiers are 100 MΩ, so for the same light the 380 nm channel reads 0.228 times as much: area 1.2/5.7,
responsivity 0.20/0.17, photon energy 350/380. The colour ratios in the firmware (`k_trp` 0.398, `k_fuel`
0.104) are ratios of light, not of raw readings. Used on raw readings they make the microbe signal come
out negative, so the cup could never have shown red. `main.c` now scales the 380 nm reading by
`CH380_MATCH` (4.384) before unmixing. This is a design value. The factory has to measure it with a
tryptophan standard; that is new bench test B17.

