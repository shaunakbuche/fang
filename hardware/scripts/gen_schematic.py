"""Generate the FANG rev A schematic (KiCad) from fang_design.py.

Run with the system Python that has kiutils:  /usr/bin/python3 gen_schematic.py

Outputs
  hardware/lib/fang.kicad_sym        custom symbols (AD5933)
  hardware/kicad/fang.kicad_sch      the schematic (one A2 sheet, six functional blocks)
  hardware/kicad/design.json         netlist of record (what the PCB and the netlist check use)

Every pin gets a net label (or a ground symbol / no-connect flag) right at its tip,
so connectivity is exact and machine-checkable: check_netlist.py compares KiCad's own
netlist export against design.json pin by pin.
"""
import copy
import textwrap
import json
import math
import os
import sys
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fang_design import PARTS, OFFBOARD  # noqa: E402

from kiutils.schematic import Schematic  # noqa: E402
from kiutils.symbol import Symbol, SymbolLib, SymbolPin  # noqa: E402
from kiutils.items.common import Effects, Font, Justify, PageSettings, Position, Property, TitleBlock  # noqa: E402
from kiutils.items.schitems import (LocalLabel, NoConnect, SchematicSymbol, SymbolInstance,  # noqa: E402
                                    HierarchicalSheetInstance, Text)
from kiutils.items.syitems import SyRect, SyPolyLine, SyCircle, SyArc, Fill as SyFill, Stroke  # noqa: E402

KLIB = "/usr/share/kicad/symbols/"
ROOT = os.path.join(HERE, "..")
G = 2.54


def uid():
    return str(uuid.uuid4())


def snap(v, g=G):
    return round(round(v / g) * g, 4)


# ---------------------------------------------------------------------------
# Custom symbol: AD5933 (SSOP-16)
# ---------------------------------------------------------------------------
def make_ic_symbol(name, ref, left, right, top=(), bottom=(), descr="", fp="", w=17.78):
    """Rectangular IC symbol. left/right/top/bottom are lists of (number, name, type)."""
    s = Symbol.create_new(name, "U", name)
    s.libraryNickname = None
    s.pinNamesOffset = 0.508
    s.properties = [
        Property("Reference", ref, 0, Position(0, 0, 0), Effects(Font(height=1.27, width=1.27))),
        Property("Value", name, 1, Position(0, 0, 0), Effects(Font(height=1.27, width=1.27))),
        Property("Footprint", fp, 2, Position(0, 0, 0), Effects(Font(height=1.27, width=1.27), hide=True)),
        Property("Datasheet", "https://www.analog.com/media/en/technical-documentation/data-sheets/AD5933.pdf", 3,
                 Position(0, 0, 0), Effects(Font(height=1.27, width=1.27), hide=True)),
        Property("ki_description", descr, 4, Position(0, 0, 0), Effects(Font(height=1.27, width=1.27), hide=True)),
    ]
    n = max(len(left), len(right))
    h = (n + 1) * G
    body = Symbol()
    body.entryName, body.unitId, body.styleId = name, 1, 1
    rect = SyRect()
    rect.start, rect.end = Position(-w / 2, h / 2), Position(w / 2, -h / 2)
    rect.stroke = Stroke(width=0.254)
    rect.fill = SyFill(type="background")
    body.graphicItems = [rect]
    pins = []

    def mk(num, nm, typ, x, y, ang):
        p = SymbolPin()
        p.electricalType, p.graphicalStyle = typ, "line"
        p.position, p.length = Position(x, y, ang), 2.54
        p.name, p.number = nm, num
        p.nameEffects, p.numberEffects = Effects(Font(height=1.27, width=1.27)), Effects(Font(height=1.27, width=1.27))
        return p

    for i, (num, nm, typ) in enumerate(left):
        pins.append(mk(num, nm, typ, -w / 2 - 2.54, h / 2 - G * (i + 1), 0))
    for i, (num, nm, typ) in enumerate(right):
        pins.append(mk(num, nm, typ, w / 2 + 2.54, h / 2 - G * (i + 1), 180))
    body.pins = pins
    s.units = [body]
    return s


ad5933 = make_ic_symbol(
    "AD5933", "U",
    left=[("9", "DVDD", "power_in"), ("10", "AVDD1", "power_in"), ("11", "AVDD2", "power_in"),
          ("8", "MCLK", "input"), ("15", "SDA", "bidirectional"), ("16", "SCL", "input"),
          ("1", "NC", "no_connect"), ("2", "NC", "no_connect"), ("3", "NC", "no_connect")],
    right=[("6", "VOUT", "output"), ("5", "VIN", "input"), ("4", "RFB", "passive"), ("7", "NC", "no_connect"),
           ("12", "DGND", "power_in"), ("13", "AGND1", "power_in"), ("14", "AGND2", "power_in")],
    descr="1 MSPS 12-bit impedance converter, network analyzer (SSOP-16)",
    fp="Package_SO:SSOP-16_5.3x6.2mm_P0.65mm")
for p in ad5933.units[0].pins:
    if p.electricalType == "no_connect":
        p.hide = False
fang_lib = SymbolLib(version="20211014", generator="fang_gen")
fang_lib.symbols = [ad5933]
os.makedirs(os.path.join(ROOT, "lib"), exist_ok=True)
fang_lib.to_file(os.path.join(ROOT, "lib", "fang.kicad_sym"))

# ---------------------------------------------------------------------------
# Library access with "extends" flattening
# ---------------------------------------------------------------------------
_libs = {"FANG": fang_lib}


def libsym(lib, name):
    if lib not in _libs:
        _libs[lib] = SymbolLib.from_file(KLIB + lib + ".kicad_sym")
    syms = {s.entryName: s for s in _libs[lib].symbols}
    s = copy.deepcopy(syms[name])
    if s.extends:
        parent = libsym(lib, s.extends)
        s.units = copy.deepcopy(parent.units)
        for unit in s.units:
            unit.entryName = name
        for attr in ("pinNames", "pinNamesHide", "pinNamesOffset", "hidePinNumbers", "inBom", "onBoard", "isPower"):
            setattr(s, attr, getattr(parent, attr))
        keys = {p.key for p in s.properties}
        s.properties += [copy.deepcopy(p) for p in parent.properties if p.key not in keys]
        s.extends = None
    s.libraryNickname = lib
    return s


def unit_pins(sym, unit):
    out = []
    for u in sym.units:
        if u.unitId in (0, unit) and u.styleId in (0, 1):
            out += u.pins
    return out


def unit_count(sym):
    return max([u.unitId for u in sym.units] + [1])


def unit_graphics_bbox(sym, unit):
    xs, ys = [], []
    for u in sym.units:
        if u.unitId in (0, unit) and u.styleId in (0, 1):
            for g in u.graphicItems:
                if isinstance(g, SyRect):
                    xs += [g.start.X, g.end.X]; ys += [g.start.Y, g.end.Y]
                elif isinstance(g, SyPolyLine):
                    xs += [p.X for p in g.points]; ys += [p.Y for p in g.points]
                elif isinstance(g, SyCircle):
                    xs += [g.center.X - g.radius, g.center.X + g.radius]
                    ys += [g.center.Y - g.radius, g.center.Y + g.radius]
                elif isinstance(g, SyArc):
                    xs += [g.start.X, g.end.X, g.mid.X]; ys += [g.start.Y, g.end.Y, g.mid.Y]
            for p in u.pins:
                xs.append(p.position.X); ys.append(p.position.Y)
    if not xs:
        return (-2.54, -2.54, 2.54, 2.54)
    return (min(xs), min(ys), max(xs), max(ys))


def pin_tip(p):
    return p.position.X, p.position.Y, int(p.position.angle or 0) % 360


# ---------------------------------------------------------------------------
# Build placement list: one entry per (part, unit)
# ---------------------------------------------------------------------------
BLOCKS = {  # (x0, y0, x1, y1) on an A2 sheet (594 x 420 mm), title, one-line explanation
    "power":     (8, 18, 207, 98, "1  POWER",
                  "USB-C in -> fuse/ESD -> 250 mA Li-ion charger -> load sharing -> 3.3 V digital rail + switchable low-noise 3.3 V analog rail"),
    "led":       (211, 18, 412, 98, "3  UV-C LED DRIVER",
                  "9 V boost (off by default) -> op-amp current sink, 100 mA set by 0.50 V / 4.99 R; analog switch chops it for lock-in detection"),
    "optics":    (8, 102, 207, 182, "2  OPTICAL FRONT END",
                  "280 nm LED excites tryptophan. Two photodiodes read two colours (350 + 380 nm) so the naphthalene glow of jet fuel can be subtracted; a GaN diode tracks the LED -> three 100M/1M TIAs -> 24-bit ADC"),
    "impedance": (211, 102, 412, 182, "6  IMPEDANCE (FREE WATER)",
                  "AD5933 sine sweep, AC-coupled and re-biased to mid-supply (ADI CN-0217), buffered into two 316L electrodes through the cup floor"),
    "mcu":       (8, 186, 207, 288, "4  MCU + RADIO",
                  "ESP32-S3: lock-in demodulation, decision, BLE to the pilot's phone, Wi-Fi sync to the FANG Network"),
    "sensors":   (211, 186, 412, 248, "5  SENSORS, INTERFACE, TEST",
                  "TMP117 temperature compensation, LIS3DH upright/still interlock for the UV LED, one button, one RGB light, probe points"),
}
BLOCK_OF = {"power": "power", "led": "led", "optics": "optics", "impedance": "impedance", "mcu": "mcu",
            "ui": "sensors", "sensors": "sensors", "test": "sensors", "mech": "sensors"}

LABEL_CH = 1.25  # mm per character of a 1.27 mm label (approx.)

items = []
for part in PARTS:
    sym = libsym(part.lib, part.sym)
    for un in range(1, unit_count(sym) + 1):
        pins = unit_pins(sym, un)
        gx0, gy0, gx1, gy1 = unit_graphics_bbox(sym, un)
        vert = bool(pins) and all(int(p.position.angle or 0) % 180 == 90 for p in pins)
        # extend bbox by label lengths in each direction
        ext = {"L": 0, "R": 0, "U": 0, "D": 0}
        for p in pins:
            net = part.pins.get(p.number, "__missing__")
            if net == "__missing__":
                raise SystemExit(f"{part.ref}: pin {p.number} ({p.name}) not mapped in fang_design.py")
            x, y, a = pin_tip(p)
            out = (a + 180) % 360
            if net in (None, "GND"):
                L = 3.0
                d = out
            else:
                L = len(net) * LABEL_CH + 2.0
                d = 0 if vert else out
            key = {180: "L", 0: "R", 90: "U", 270: "D"}[d]
            if vert and d == 0:
                ext["R"] = max(ext["R"], L - (gx1 - x))
            else:
                ext[key] = max(ext[key], L)
        if vert:  # reference/value go to the left of the body
            ext["L"] = max(ext["L"], max(len(part.ref), len(part.value)) * LABEL_CH + 1.0)
        # lib coords are y-up; convert bbox to sheet orientation (y-down)
        x0, x1 = gx0 - ext["L"], gx1 + ext["R"]
        y0, y1 = -(gy1 + ext["U"]) - 3.2, -(gy0 - ext["D"]) + 3.2  # room for ref/value text
        items.append(dict(part=part, sym=sym, unit=un, pins=pins, bbox=(x0, y0, x1, y1), vert=bool(vert)))

# skyline-pack each block (1 mm cells): each part drops into the lowest gap that fits, roughly in design order
GAP = 2.5


def wrap_expl(bname, bx0, bx1):
    return textwrap.wrap(BLOCKS[bname][5], int((bx1 - bx0 - 3) / 1.12))


def pack(blk, bx0, bx1, ytop, nlines=1):
    W = int(bx1 - bx0 - 4)
    sky = [ytop + 9.0 + 2.1 * nlines] * W
    for it in blk:
        x0, y0, x1, y1 = it["bbox"]
        w, h = int(math.ceil(x1 - x0 + GAP)), y1 - y0
        best = None
        for xi in range(0, max(1, W - w + 1)):
            top = max(sky[xi:xi + w])
            if best is None or top < best[1] - 0.5:
                best = (xi, top)
        xi, top = best
        it["origin"] = (snap(bx0 + 2 + xi - x0), snap(top - y0))
        for k in range(xi, min(W, xi + w)):
            sky[k] = top + h + GAP
    return max(sky) - ytop  # height used


COLUMNS = [((14, 145), ("power", "sensors")), ((149, 278), ("optics", "mcu")), ((282, 407), ("led", "impedance"))]
placed, ends = [], []
for (bx0, bx1), names in COLUMNS:
    y = 16.0
    for bname in names:
        blk = [it for it in items if BLOCK_OF[it["part"].block] == bname]
        h = pack(blk, bx0, bx1, y, len(wrap_expl(bname, bx0, bx1))) + 1
        _, _, _, _, t, e = BLOCKS[bname]
        BLOCKS[bname] = (bx0, y, bx1, y + h, t, e)
        placed += blk
        y += h + 4
    ends.append(y)
y = max(ends)
print("columns end at y =", [round(e) for e in ends], "mm (A3: border 287, title block x>297,y>250)")

# ---------------------------------------------------------------------------
# Write the schematic
# ---------------------------------------------------------------------------
sch = Schematic.create_new()
sch.version, sch.generator = "20211014", "eeschema"
sch.paper = PageSettings(paperSize="A3")
sch.titleBlock = TitleBlock(title="FANG main board (Fuel Analysis of Nascent Growth)", date="2026-12-12",
                            revision="A", company="FANG team: Shaunak Buche, Vedant Kalipatnapu, Vishwa Rajan, Vedant Mehta",
                            comments={1: "Generated from hardware/scripts/fang_design.py; do not edit by hand",
                                      2: "Open hardware: CERN-OHL-S-2.0",
                                      3: "Parts marked VERIFY need a datasheet check before fabrication"})

lib_done = {}
for it in placed:
    s = it["sym"]
    lid = f"{s.libraryNickname}:{s.entryName}"
    if lid not in lib_done:
        ls = copy.deepcopy(s)
        lib_done[lid] = ls
        sch.libSymbols.append(ls)

pwr = libsym("power", "GND")
pflag = libsym("power", "PWR_FLAG")
sch.libSymbols += [pwr, pflag]

F = lambda: Effects(Font(height=1.27, width=1.27))  # noqa: E731
pwr_n = [0]


def add_power(name, x, y, ang, sym=pwr):
    pwr_n[0] += 1
    ref = f"#PWR{pwr_n[0]:03d}" if sym is pwr else f"#FLG{pwr_n[0]:03d}"
    ss = SchematicSymbol()
    ss.libraryNickname, ss.entryName = "power", sym.entryName
    ss.position, ss.unit, ss.inBom, ss.onBoard, ss.uuid = Position(x, y, ang), 1, True, True, uid()
    vy = 5.0 if ang == 0 else -5.0
    ss.properties = [Property("Reference", ref, 0, Position(x, y + vy, 0), Effects(Font(height=1.27, width=1.27), hide=True)),
                     Property("Value", name, 1, Position(x, y + (3.8 if ang == 0 else -3.8), 0),
                              Effects(Font(height=1.0, width=1.0), hide=(sym is pwr))),
                     Property("Footprint", "", 2, Position(x, y, 0), Effects(Font(height=1.27, width=1.27), hide=True)),
                     Property("Datasheet", "", 3, Position(x, y, 0), Effects(Font(height=1.27, width=1.27), hide=True))]
    ss.pins = {"1": uid()}
    sch.schematicSymbols.append(ss)
    sch.symbolInstances.append(SymbolInstance(path=f"/{ss.uuid}", reference=ref, unit=1, value=name, footprint=""))


def add_label(net, x, y, ang):
    j = "left" if ang in (0, 90) else "right"
    sch.labels.append(LocalLabel(text=net, position=Position(x, y, ang),
                                 effects=Effects(Font(height=1.27, width=1.27), Justify(horizontally=j)), uuid=uid()))


GND_ROT = {180: 270, 0: 90, 270: 0, 90: 180}  # outward pin direction -> GND symbol rotation
design = {"board": "FANG main board rev A", "components": {}, "nets": {}}

for it in placed:
    part, s, un = it["part"], it["sym"], it["unit"]
    ox, oy = it["origin"]
    x0, y0, x1, y1 = it["bbox"]
    ss = SchematicSymbol()
    ss.libraryNickname, ss.entryName = s.libraryNickname, s.entryName
    ss.position, ss.unit, ss.inBom, ss.onBoard, ss.uuid = Position(ox, oy, 0), un, True, True, uid()
    gx0, gy0, gx1, gy1 = unit_graphics_bbox(s, un)
    top, bot = oy - gy1, oy - gy0
    hide_val = part.lib == "Connector" and part.sym == "TestPoint"
    if it["vert"]:
        tx = ox + min(gx0, -0.8) - 1.0
        rpos, vpos, jst = Position(tx, oy - 0.8, 0), Position(tx, oy + 1.6, 0), "right"
    else:
        rpos, vpos, jst = Position(ox, oy + y0 + 2.2, 0), Position(ox, oy + y1 - 2.0, 0), None
    props = [("Reference", part.ref, rpos, False),
             ("Value", part.value, vpos, hide_val),
             ("Footprint", part.fp, Position(ox, oy, 0), True),
             ("Datasheet", "", Position(ox, oy, 0), True),
             ("MPN", part.mpn, Position(ox, oy, 0), True),
             ("Manufacturer", part.mfr, Position(ox, oy, 0), True)]
    ss.properties = [Property(k, v, i, pos, Effects(Font(height=1.27, width=1.27),
                                                     Justify(horizontally=jst) if (jst and i < 2) else Justify(), hide=h))
                     for i, (k, v, pos, h) in enumerate(props)]
    ss.pins = {p.number: uid() for p in it["pins"]}
    sch.schematicSymbols.append(ss)
    sch.symbolInstances.append(SymbolInstance(path=f"/{ss.uuid}", reference=part.ref, unit=un,
                                              value=part.value, footprint=part.fp))
    for p in it["pins"]:
        px, py, a = pin_tip(p)
        X, Y = round(ox + px, 4), round(oy - py, 4)
        out = (a + 180) % 360
        net = part.pins[p.number]
        if net is None:
            sch.noConnects.append(NoConnect(position=Position(X, Y), uuid=uid()))
        elif net == "GND":
            add_power("GND", X, Y, GND_ROT[out])
        else:
            add_label(net, X, Y, 0 if it["vert"] else out)

# record the netlist of record
for part in PARTS:
    design["components"][part.ref] = dict(value=part.value, footprint=part.fp, symbol=f"{part.lib}:{part.sym}",
                                          mpn=part.mpn, manufacturer=part.mfr, block=part.block,
                                          price_qty1=part.p1, price_qty1k=part.p1k, why=part.why,
                                          pins={k: v for k, v in part.pins.items()})
    for pin, net in part.pins.items():
        if net:
            design["nets"].setdefault(net, []).append(f"{part.ref}.{pin}")
design["offboard"] = [dict(item=o[0], spec=o[1], qty=o[2], price_qty1=o[3], price_qty1k=o[4], why=o[5]) for o in OFFBOARD]

# PWR_FLAGs: tell ERC which nets are driven by sources outside the sheet (connector, battery, regulators)
fx = 560
for i, net in enumerate(["GND", "VBUS_C", "VBUS", "VBAT", "VSYS", "+3V3", "+3V3A", "VLED"]):
    x, y = fx - 30 * (i % 4), 18 - 0 + 0 * i
    x, y = BLOCKS["mcu"][0] + 60 + 9 * (i % 8), BLOCKS["mcu"][3] - 10
    add_power(net, x, y, 0, sym=pflag)
    if net == "GND":
        add_power("GND", x, y, 0)
    else:
        add_label(net, x, y, 90)

# block titles and explanations
for bname, (bx0, by0, bx1, by1, title, expl) in BLOCKS.items():
    sch.texts.append(Text(text=title, position=Position(bx0 + 1, by0 + 4, 0),
                          effects=Effects(Font(height=2.5, width=2.5, thickness=0.5, bold=True), Justify(horizontally="left")), uuid=uid()))
    sch.texts.append(Text(text=(chr(92) + "n").join(wrap_expl(bname, bx0, bx1)), position=Position(bx0 + 1, by0 + 8, 0),
                          effects=Effects(Font(height=1.27, width=1.27, italic=True), Justify(horizontally="left")), uuid=uid()))
    # frame
    from kiutils.items.schitems import PolyLine
    pl = PolyLine()
    pl.points = [Position(bx0, by0), Position(bx1, by0), Position(bx1, by1), Position(bx0, by1), Position(bx0, by0)]
    pl.stroke = Stroke(width=0.3, type="dash")
    pl.uuid = uid()
    sch.graphicalItems.append(pl)

sch.sheetInstances = [HierarchicalSheetInstance(instancePath="/", page="1")]
os.makedirs(os.path.join(ROOT, "kicad"), exist_ok=True)
sch.to_file(os.path.join(ROOT, "kicad", "fang.kicad_sch"))
with open(os.path.join(ROOT, "kicad", "design.json"), "w") as f:
    json.dump(design, f, indent=1)
print(f"schematic: {len(PARTS)} parts, {len(placed)} symbol units, {len(design['nets'])} nets")
