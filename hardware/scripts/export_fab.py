"""Fabrication + documentation outputs for FANG rev A.

  outputs/gerbers/          Gerbers + Excellon drill (JLCPCB/PCBWay ready) and fang-gerbers.zip
  outputs/fang-bom.csv      full BOM: board parts grouped by value/footprint + off-board parts, with costs
  outputs/fang-cpl.csv      pick-and-place (component placement list)
  outputs/fang-pcb.step     3D board with component models
  outputs/fang-pcb-top.svg / -bottom.svg   board renders (copper, mask, silk)
  outputs/cost_summary.json prototype and volume cost roll-up
"""
import csv
import json
import os
import shutil
import subprocess
import zipfile
from collections import OrderedDict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "outputs")
PCB = os.path.join(ROOT, "kicad", "fang.kicad_pcb")
env = dict(os.environ, KICAD7_FOOTPRINT_DIR="/usr/share/kicad/footprints",
           KICAD7_3DMODEL_DIR="/usr/share/kicad/3dmodels", KICAD7_SYMBOL_DIR="/usr/share/kicad/symbols")


def run(*args):
    r = subprocess.run(["kicad-cli", *args], env=env, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-800:], r.stderr[-800:])
        raise SystemExit("kicad-cli failed: " + " ".join(args[:3]))


g = os.path.join(OUT, "gerbers")
shutil.rmtree(g, ignore_errors=True); os.makedirs(g)
run("pcb", "export", "gerbers", "--layers", "F.Cu,B.Cu,F.Paste,B.Paste,F.SilkS,B.SilkS,F.Mask,B.Mask,Edge.Cuts",
    "--subtract-soldermask", "-o", g + "/", PCB)
run("pcb", "export", "drill", "--format", "excellon", "--excellon-separate-th", "--generate-map", "--map-format", "gerberx2",
    "-o", g + "/", PCB)
with zipfile.ZipFile(os.path.join(OUT, "fang-gerbers.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(g)):
        z.write(os.path.join(g, f), f)
run("pcb", "export", "pos", "--format", "csv", "--units", "mm", "--side", "both", "--use-drill-file-origin",
    "-o", os.path.join(OUT, "fang-cpl-raw.csv"), PCB)
run("pcb", "export", "step", "--subst-models", "--force", "-o", os.path.join(OUT, "fang-pcb.step"), PCB)
for side, layers in (("top", "F.Cu,F.Mask,F.SilkS,F.Paste,Edge.Cuts"), ("bottom", "B.Cu,B.Mask,B.SilkS,Edge.Cuts")):
    args = ["pcb", "export", "svg", "--layers", layers, "--exclude-drawing-sheet", "--page-size-mode", "2",
            "-o", os.path.join(OUT, f"fang-pcb-{side}.svg"), PCB]
    if side == "bottom":
        args.insert(-1, "--mirror")
    run(*args)

# ---- BOM -------------------------------------------------------------------
design = json.load(open(os.path.join(ROOT, "kicad", "design.json")))
groups = OrderedDict()
for ref, c in design["components"].items():
    if ref.startswith(("TP", "H")) or c["footprint"].startswith("FANG:Pogo"):
        continue  # copper features, not purchased parts
    key = (c["value"], c["footprint"], c["mpn"], c["manufacturer"])
    groups.setdefault(key, {"refs": [], "p1": c["price_qty1"], "p1k": c["price_qty1k"], "why": c["why"]})["refs"].append(ref)
rows = []
for (val, fp, mpn, mfr), d in groups.items():
    q = len(d["refs"])
    rows.append(dict(section="PCB", references=" ".join(sorted(d["refs"], key=lambda r: (r.rstrip("0123456789"), int("".join(ch for ch in r if ch.isdigit()) or 0)))),
                     qty=q, value=val, footprint=fp, mpn=mpn, manufacturer=mfr,
                     unit_usd_qty1=d["p1"], ext_usd_qty1=round(q * d["p1"], 2),
                     unit_usd_qty1k=d["p1k"], ext_usd_qty1k=round(q * d["p1k"], 3), why=d["why"]))
for o in design["offboard"]:
    rows.append(dict(section="Device", references="", qty=o["qty"], value=o["item"], footprint="", mpn=o["spec"],
                     manufacturer="", unit_usd_qty1=o["price_qty1"], ext_usd_qty1=round(o["qty"] * o["price_qty1"], 2),
                     unit_usd_qty1k=o["price_qty1k"], ext_usd_qty1k=round(o["qty"] * o["price_qty1k"], 3), why=o["why"]))
with open(os.path.join(OUT, "fang-bom.csv"), "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader(); w.writerows(rows)

# CPL in JLCPCB column names
with open(os.path.join(OUT, "fang-cpl-raw.csv")) as f, open(os.path.join(OUT, "fang-cpl.csv"), "w", newline="") as g2:
    r = csv.DictReader(f)
    w = csv.writer(g2)
    w.writerow(["Designator", "Mid X", "Mid Y", "Layer", "Rotation"])
    for row in r:
        if row["Ref"].startswith(("TP", "H")):
            continue
        w.writerow([row["Ref"], row["PosX"] + "mm", row["PosY"] + "mm", "Top" if row["Side"] == "top" else "Bottom", row["Rot"]])
os.remove(os.path.join(OUT, "fang-cpl-raw.csv"))

pcb_parts_1 = sum(r["ext_usd_qty1"] for r in rows if r["section"] == "PCB")
pcb_parts_1k = sum(r["ext_usd_qty1k"] for r in rows if r["section"] == "PCB")
dev_1 = sum(r["ext_usd_qty1"] for r in rows if r["section"] == "Device")
dev_1k = sum(r["ext_usd_qty1k"] for r in rows if r["section"] == "Device")
summary = {
    "board_parts_qty1_usd": round(pcb_parts_1, 2), "board_parts_qty1k_usd": round(pcb_parts_1k, 2),
    "offboard_qty1_usd": round(dev_1, 2), "offboard_qty1k_usd": round(dev_1k, 2),
    "prototype_bom_usd": round(pcb_parts_1 + dev_1, 2),
    "volume_parts_usd": round(pcb_parts_1k + dev_1k, 2),
    "volume_assembly_qa_usd": 20.0, "volume_shipping_usd": 6.0,
}
summary["volume_cogs_usd"] = round(summary["volume_parts_usd"] + 20 + 6, 2)
for price in (499, 899):
    summary[f"gross_margin_at_{price}"] = round(1 - summary["volume_cogs_usd"] / price, 3)
summary["unique_board_parts"] = len([r for r in rows if r["section"] == "PCB"])
summary["placed_board_parts"] = sum(r["qty"] for r in rows if r["section"] == "PCB")
json.dump(summary, open(os.path.join(OUT, "cost_summary.json"), "w"), indent=1)
print(json.dumps(summary, indent=1))
print("gerbers:", len(os.listdir(g)), "files")
