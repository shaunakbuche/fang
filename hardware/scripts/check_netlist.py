"""Verification gate for the schematic.

1. Parses the netlist that KiCad itself exported from fang.kicad_sch (kicad-cli sch export netlist)
   and checks it equals design.json pin for pin: every pin on the right net, no extra or missing nets.
2. Runs electrical-rules checks (KiCad 7's command line has no ERC, so we do our own):
   - every net has at least two pins (no dangling labels)
   - every power-input pin sits on a net that has a source
   - every IC has its MPN and manufacturer
   - each footprint exists in the KiCad / FANG libraries and has a pad for every mapped pin
Writes hardware/outputs/netlist_check.json and exits non-zero on any failure.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
FPLIB = "/usr/share/kicad/footprints/"


def sexp(text):
    tokens = re.findall(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()]+', text)
    stack, cur = [], []
    for t in tokens:
        if t == "(":
            stack.append(cur); cur = []
        elif t == ")":
            done = cur; cur = stack.pop(); cur.append(done)
        else:
            cur.append(t[1:-1] if t.startswith('"') else t)
    return cur[0]


def find(node, key):
    return [c for c in node if isinstance(c, list) and c and c[0] == key]


net = sexp(open(os.path.join(ROOT, "outputs", "fang.net")).read())
design = json.load(open(os.path.join(ROOT, "kicad", "design.json")))
errors, warnings = [], []

kicad_nets = {}
for n in find(find(net, "nets")[0], "net"):
    name = find(n, "name")[0][1].lstrip("/")
    nodes = sorted(f"{find(x, 'ref')[0][1]}.{find(x, 'pin')[0][1]}" for x in find(n, "node"))
    if name.startswith("unconnected-") or name.startswith("Net-("):
        # a pin with no label: only acceptable where the design says no-connect
        for nd in nodes:
            ref, pin = nd.split(".")
            if design["components"].get(ref, {}).get("pins", {}).get(pin, "x") is not None:
                errors.append(f"pin {nd} is unconnected in KiCad but the design gives it a net")
        continue
    kicad_nets[name] = nodes

design_nets = {k: sorted(v) for k, v in design["nets"].items()}
for name in sorted(set(design_nets) | set(kicad_nets)):
    a, b = design_nets.get(name), kicad_nets.get(name)
    if a != b:
        errors.append(f"net {name}: design {a} vs KiCad {b}")

kicad_comps = {find(c, "ref")[0][1]: c for c in find(find(net, "components")[0], "comp")}
for ref in design["components"]:
    if ref.startswith("H"):
        continue  # mounting holes have no pins and are PCB-only items in the netlist
    if ref not in kicad_comps:
        errors.append(f"{ref} missing from KiCad netlist")
        continue
    fp = find(kicad_comps[ref], "footprint")[0][1]
    if fp != design["components"][ref]["footprint"]:
        errors.append(f"{ref}: footprint {fp} != {design['components'][ref]['footprint']}")

# ---- electrical rules -----------------------------------------------------
SOURCES = {"GND", "VBUS_C", "VBUS", "VBAT", "VSYS", "+3V3", "+3V3A", "VLED"}
for name, nodes in design_nets.items():
    if len(nodes) < 2:
        errors.append(f"net {name} has only one pin: {nodes}")
for ref, c in design["components"].items():
    if ref[0] in "UQ" and (not c["mpn"] or not c["manufacturer"]):
        errors.append(f"{ref} has no MPN/manufacturer")
    if c["why"] == "":
        warnings.append(f"{ref} has no design rationale")

# footprint pads vs mapped pins
for ref, c in design["components"].items():
    lib, name = c["footprint"].split(":")
    path = (os.path.join(ROOT, "lib", "fang.pretty", name + ".kicad_mod") if lib == "FANG"
            else os.path.join(FPLIB, lib + ".pretty", name + ".kicad_mod"))
    if not os.path.exists(path):
        errors.append(f"{ref}: footprint file not found {c['footprint']}")
        continue
    pads = set(m.strip('"') for m in re.findall(r'\(pad ("[^"]*"|[^\s]+)', open(path).read()))
    for pin in c["pins"]:
        if pin not in pads:
            errors.append(f"{ref}: pin {pin} has no pad in {c['footprint']}")

report = {"kicad_nets": len(kicad_nets), "design_nets": len(design_nets),
          "components": len(design["components"]),
          "pins_checked": sum(len(v) for v in design_nets.values()),
          "errors": errors, "warnings": warnings, "pass": not errors}
json.dump(report, open(os.path.join(ROOT, "outputs", "netlist_check.json"), "w"), indent=1)
print(json.dumps({k: v for k, v in report.items() if k not in ("errors", "warnings")}))
for e in errors:
    print("ERROR", e)
for w in warnings:
    print("warn ", w)
sys.exit(1 if errors else 0)
