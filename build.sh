#!/bin/bash
# Rebuild FANG from source: hardware -> mechanical -> simulations -> firmware tests -> website assets.
set -e
cd "$(dirname "$0")"
export KICAD7_FOOTPRINT_DIR=/usr/share/kicad/footprints KICAD7_3DMODEL_DIR=/usr/share/kicad/3dmodels KICAD7_SYMBOL_DIR=/usr/share/kicad/symbols
PY_KICAD=${PY_KICAD:-/usr/bin/python3}   # python with pcbnew + kiutils
PY_CAD=${PY_CAD:-python3}                # python with cadquery + trimesh + numpy + matplotlib
echo "== hardware"
( cd hardware/scripts
  $PY_KICAD gen_footprints.py && $PY_CAD gen_models.py && $PY_KICAD gen_esp32_fp.py
  $PY_KICAD gen_schematic.py
  cd ../kicad
  kicad-cli sch export netlist --format kicadsexpr -o ../outputs/fang.net fang.kicad_sch
  kicad-cli sch export pdf -o ../outputs/fang-schematic.pdf fang.kicad_sch
  kicad-cli sch export svg -o ../outputs/ fang.kicad_sch
  cd ../scripts
  $PY_KICAD check_netlist.py
  ./build_pcb.sh
  $PY_KICAD export_fab.py
  $PY_CAD step2glb.py ../outputs/fang-pcb.step ../outputs/fang-pcb.glb 0.1
  L=$(mktemp -d)
  for layer in F.Cu F.Mask F.SilkS Edge.Cuts B.Cu B.Mask B.SilkS; do
    kicad-cli pcb export svg --layers "$layer,Edge.Cuts" --black-and-white --exclude-drawing-sheet --page-size-mode 2 -o $L/$layer.svg ../kicad/fang.kicad_pcb >/dev/null
    rsvg-convert -w 2048 -h 2048 --keep-aspect-ratio -b white $L/$layer.svg -o $L/$layer.png
  done
  $PY_CAD render_board.py $L ../outputs )
echo "== mechanical"
( cd mechanical && $PY_CAD fang_cup.py )
echo "== simulation"
( cd simulation/spice && ngspice -b tia.cir > tia.log 2>&1 && ngspice -b led_sink.cir > led.log 2>&1 )
( cd simulation && $PY_CAD fang_sim.py )
echo "== firmware"
( cd firmware/core && cc -O2 -std=c99 -Wall -Wextra -Werror fang_core.c test_fang_core.c -lm -o /tmp/fang_tests && /tmp/fang_tests | tee test_output.txt )
echo "== business plan"
$PY_CAD design/business_plan.py
echo "== website (web/ -> docs/)"
( cd hardware/scripts && L=$(mktemp -d) && for layer in F.Cu F.Mask F.SilkS Edge.Cuts B.Cu B.Mask B.SilkS; do
    kicad-cli pcb export svg --layers "$layer,Edge.Cuts" --black-and-white --exclude-drawing-sheet --page-size-mode 2 -o $L/$layer.svg ../kicad/fang.kicad_pcb >/dev/null
    rsvg-convert -w 2048 -h 2048 --keep-aspect-ratio -b white $L/$layer.svg -o $L/$layer.png
  done && $PY_CAD render_board.py $L ../outputs green )
rsvg-convert -w 3307 -b white hardware/outputs/fang.svg -o /tmp/fang-schematic.png
$PY_CAD - << 'PY'
from PIL import Image
import glob, os
out = "web/public/img"
for f in glob.glob("simulation/figures/*.png"):
    Image.open(f).convert("RGB").save(os.path.join(out, os.path.basename(f)[:-4] + ".webp"), quality=86, method=6)
Image.open("hardware/outputs/fang-pcb-top-green.png").convert("RGB").resize((1200, 1200)).save(f"{out}/board-top.webp", quality=86, method=6)
Image.open("hardware/outputs/fang-pcb-bottom-green.png").convert("RGB").resize((900, 900)).save(f"{out}/board-bottom.webp", quality=86, method=6)
Image.open("/tmp/fang-schematic.png").convert("RGB").save(f"{out}/schematic.webp", quality=82, method=6)
PY
cp hardware/outputs/fang-bom.csv hardware/outputs/cost_summary.json simulation/results.json web/public/data/
( cd web && npm ci && npm run assets && npm run build )
echo "done"
