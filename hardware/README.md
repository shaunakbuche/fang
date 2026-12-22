# FANG hardware · rev A main board

70 mm round, 2-layer board that sits under the cup's sample sump.

| Block | Parts |
|---|---|
| Power | USB-C (5.1k CC), polyfuse, USBLC6 ESD, MCP73831 charger (250 mA), PMOS load sharing, AP2112K 3.3 V digital rail, LP5907 switchable low-noise analog rail |
| UV-C LED driver | MT3608 9 V boost (off by default), OPA2333 + AO3400A + 4.99 Ω current sink (100 mA), TS5A3159 chopper for the lock-in (500 Hz in rev B firmware) |
| Optical front end | 280 nm UV-C LED, S1336-5BQ (350 nm) and S1336-18BQ (380 nm) photodiodes behind bandpass filters, GUVA-S12SD GaN reference, 2× OPA2376 (100 MΩ / 1 MΩ TIAs + bias buffer), ADS1220 24-bit ADC |
| Impedance | AD5933 with AC-coupled, mid-rail-biased, buffered excitation (ADI CN-0217 method), pogo pads to two 316L electrodes |
| MCU | ESP32-S3-WROOM-1 (FANG edge-antenna footprint variant), BOOT + reset RC |
| Sensors / UI | TMP117 (±0.1 °C), LIS3DH (upright/still interlock), SK6812 status LED, TEST button, 11 test pads |

## Single source of truth

`scripts/fang_design.py` lists every part, footprint, pin-to-net mapping, part number, price estimate and the reason for each choice. Everything else is generated from it:

```bash
cd scripts
/usr/bin/python3 gen_footprints.py && python3 gen_models.py && /usr/bin/python3 gen_esp32_fp.py   # custom library
/usr/bin/python3 gen_schematic.py          # kicad/fang.kicad_sch + kicad/design.json
kicad-cli sch export netlist --format kicadsexpr -o ../outputs/fang.net ../kicad/fang.kicad_sch
/usr/bin/python3 check_netlist.py          # KiCad netlist == design, pin by pin; electrical rules
./build_pcb.sh                             # place -> Freerouting -> import + ground pour -> DRC
/usr/bin/python3 export_fab.py             # Gerbers, drill, BOM, CPL, STEP, SVG
python3 render_board.py <layer_pngs> ../outputs   # board renders (see build.sh)
```

## Outputs (`outputs/`)

| File | |
|---|---|
| `fang-schematic.pdf`, `fang.svg` | Schematic, one A3 sheet in six blocks |
| `netlist_check.json` | 64 nets, 331 pins, pass |
| `drc_report.txt` | 0 violations, 0 unconnected |
| `fang-gerbers.zip`, `gerbers/` | Fabrication files (JLCPCB/PCBWay) |
| `fang-bom.csv`, `cost_summary.json` | BOM with part numbers, prices, reasons; cost roll-up |
| `fang-cpl.csv` | Pick-and-place |
| `fang-pcb.step`, `fang-pcb.glb` | 3D board with component models |
| `fang-pcb-top.png`, `fang-pcb-bottom.png` | Renders |

## Before fabrication

- Re-quote prices.
- Verify land patterns of `FANG:LED_UVC_3535` and `FANG:GUVA-S12SD`, and the photodiode pinouts, against current datasheets (marked VERIFY).
- Check the optical bench (mechanical) against the placed parts in 3D.
