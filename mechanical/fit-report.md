# Board-in-cup fit check (rev A.1)

`fit_check.py` loads the real rev A board (`hardware/outputs/fang-pcb.step`, the KiCad export) into the
cup model and checks every part against every other. The two photodiode cans are replaced with their
datasheet outlines at **maximum tolerance** (Hamamatsu S1336-5BQ: 9.3 flange, 4.5 mm tall with glass;
S1336-18BQ: 5.6 flange, 4.0 mm), and the five parts KiCad has no 3D model for (USB-C, JST, status LED,
inductor, TEST switch) are checked as datasheet envelope boxes.

Result on 18 December 2026: **0 collisions, 0 stray-light paths**, with 13 relief pockets cut into the
optical bench for board parts under it.

| Clearance | mm |
|---|---|
| TO-5 can top (max tolerance) to the 350 nm filter | 0.4 |
| TO-18 can top (max tolerance) to the 380 nm filter | 0.9 |
| Light-tight wall, LED port to 350 nm filter seat | 1.0 |
| Light-tight wall, LED port to 380 nm filter seat | 0.85 |
| 350 nm filter overlap past the photodiode window | 2.3 |
| 380 nm filter overlap past the photodiode window | 2.1 |
| 350 nm photodiode window inside the optical port | 100% |
| 380 nm photodiode window inside the optical port | 89% |
| Electrode tip above the J3 pads (spring-contact working height) | 5.3 |
| Electrode axes vs the J3 pad centres | 0.0 |
| Light pipe underside to the status LED top | 0.3 |

The TEST button was also checked as a mechanism: at rest its plunger clears the switch actuator
(0 mm³ overlap); pushed 2 mm in, its ramp presses the actuator (0.48 mm³ engagement) without
touching the switch body.

What changed from rev A to rev A.1:

- The optical bench is now designed around the real board: stepped light-tight bores for each
  photodiode can, the filter seats above them, a sealed reference channel from the LED port, and a
  relief pocket for every other part under it.
- The bench locating pegs moved to (-3.5, -10.5) and (12.5, -4.5) to land clear of board parts.
- The electrodes sit at the spring-contact working height over the board's J3 pads.
- The light pipe, TEST button, USB-C opening and battery-cable notch are all placed from
  `hardware/outputs/placement.json`, not guessed.

Still open for rev B, after the first print: tolerances for the printer actually used (these are
nominal dimensions with standard fits), thread or heat-set inserts for the three bay fasteners, and
the O-ring groove surface finish.
