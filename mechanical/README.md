# FANG mechanical

`fang_cup.py` is a parametric CadQuery model of the whole cup (17 parts). Run `python3 fang_cup.py`; it writes `out/`:

- one STEP and STL per part, and `fang_cup_assembly.step`
- `fang_cup.glb` for the website
- `parts.json` with material, colour, volume, mass and explode offset per part

| Part | Material | Note |
|---|---|---|
| Sample chamber | Polycarbonate (clear) | 76 mm OD, ~271 mL, graduations every 50 mL |
| Sensor floor | Acetal (POM) | Cone toward a 17 mm sump, 3 mm off-axis to match the board's optical centre |
| Window | Fused silica (JGS1), 20 × 1.5 mm | UV-C transparent |
| Electrodes | 316L stainless, 2 × Ø1.5 mm | Sit ~1.5 mm proud of the sump wall |
| Optical bench + filters | POM; 350 nm (12.5 mm) and 380 nm (8 mm) bandpass | Baffles block direct LED light |
| Electronics bay, base cap, button, light pipe | POM, acrylic | USB-C port and button line up with the board |
| Seals | FKM (Viton) | Fuel-rated |
| Probe arm + drain probe | POM, brass | Pushes the aircraft quick-drain valve |

Envelope 100 × 80 × 112 mm, ~219 g (computed from volumes and densities). Positions of the LED, photodiodes, electrodes, USB-C, button and status LED come from `hardware/outputs/placement.json`. KiCad's y-axis points down, so model y = −KiCad y.
