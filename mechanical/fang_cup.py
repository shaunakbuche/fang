"""FANG smart fuel-tester cup: parametric CadQuery model (rev B: electrodes at the window rim).

Run:  python3 fang_cup.py      (needs cadquery + trimesh)
Writes mechanical/out/: one STEP and STL per part, the assembled STEP, a GLB for the
website (assembled and exploded) and parts.json (names, materials, masses, explode offsets).
Run fit_check.py afterwards: it loads the real KiCad board and checks every part against it.

How it works, top to bottom:
  sample chamber   clear polycarbonate, 76 mm OD, ~270 mL. The pilot drains fuel into it as with any tester.
                   It slides over the floor's spigot and seals on an FKM O-ring in a groove.
  sensor floor     black acetal (POM). Its top is a cone that funnels free water and biomass into a sump.
                   The fused-silica window sits flush with the bottom of the sump on a flat FKM gasket,
                   held by a fuel-resistant adhesive fillet. Two 316L electrodes come up through the floor in a
                   well at window level and lie flat, with their tips resting on the rim of the window:
                   the first water that wets the window also bridges the electrodes (rev B).
  optical bench    black acetal, between the floor and the board. It stands on the board (0.1 mm gap) and
                   gives each optical part its own light-tight pocket: the UV LED shines up a square port,
                   each photodiode can sits in a stepped bore under its own bandpass filter, and a small
                   channel lets the reference photodiode see the LED directly. Every other board part under
                   it gets a relief pocket. Two pegs locate it in the floor; the board clamps it in place.
  electronics bay  black acetal: the 70 mm FANG board, the 500 mAh cell, USB-C port, TEST button, light pipe.
                   Spring contacts on the board's J3 pads press on the electrode pins from below.
  base cap         closes the bay, with an anti-slip ring.
  probe arm        the side arm with the brass probe that pushes the aircraft's sump drain valve.
All wetted parts are fuel-compatible: polycarbonate, acetal, fused silica, 316L, FKM.
"""
import json
import math
import os

import cadquery as cq

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
STEP = os.path.join(HERE, "..", "hardware", "outputs", "fang-pcb.step")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- parameters (mm)
OD = 80.0            # bay / floor outer diameter
CH_OD, CH_WALL, CH_H = 76.0, 2.4, 68.0
FLOOR_H = 14.0       # sensor floor thickness at the rim
CONE_DROP = 5.0      # cone falls 5 mm from rim to sump (about 8 degrees)
SUMP_R, SUMP_D = 17.0, 5.0
SUMP_OFF = (3.0, 0.0)  # sump axis is 3 mm off-centre, matching the board's optical centre
WIN_D, WIN_T = 20.0, 1.5
ELEC = [(SUMP_OFF[0] - 3.0, 13.6), (SUMP_OFF[0] + 3.0, 13.6)]   # over the board's J3 pads
# Board positions (KiCad y points down, CAD y points up -> model y = -kicad_y). From hardware/outputs/placement.json,
# taken at the part's optical centre (the TO-can footprints have their origin on pin 1).
LED_XY, REF_XY, PD350_XY, PD380_XY = (3.0, 3.6), (-2.4, 3.6), (3.0, -4.6), (9.4, 4.4)
SW2_XY, D6_XY, J2_XY = (29.0, -2.0), (24.5, 17.5), (-14.0, -24.0)
BAY_H = 24.0
PCB_D, PCB_T = 70.0, 1.6
CAP_H = 4.0
PCB_BOT = -8.1
PCB_TOP = PCB_BOT + PCB_T                 # -6.5

# window stack
Z_SUMP = FLOOR_H - CONE_DROP - SUMP_D     # 4.0: top of the window = bottom of the sump
WIN_Z0 = Z_SUMP - WIN_T                   # 2.5
GASKET_T = 0.6                            # FKM gasket, 0.8 mm die-cut, shown compressed to 0.6
PORT_R = WIN_D / 2 - 1.2                  # 8.8 mm clear aperture under the window

# optical bench
BENCH_Z0, BENCH_Z1 = PCB_TOP + 0.1, 0.0   # stands 0.1 mm above the board, up to the floor
LED_PORT = 3.8
FILT_T = 1.6
FILT350_XY, FILT350_D, FILT350_SEAT_R = (PD350_XY[0], PD350_XY[1] - 1.0), 12.5, 6.3   # offset 1 mm away from the LED
FILT380_XY, FILT380_D, FILT380_SEAT_R = (PD380_XY[0] + 0.4, PD380_XY[1]), 8.0, 4.05   # offset 0.4 mm away from the LED
FILT350_Z0 = FILT380_Z0 = BENCH_Z1 - FILT_T   # filters sit flush with the bench top; the floor clamps them
PEGS = [(-3.5, -10.5), (12.5, -4.5)]
# real photodiode cans (Hamamatsu S1336 datasheet, maximum tolerance)
TO5 = dict(flange=9.3, cap=8.2, h=4.5)     # S1336-5BQ: 9.1+0.2, 8.1+0.1, 4.1+0.2 (+0.2 glass)
TO18 = dict(flange=5.6, cap=4.8, h=4.0)    # S1336-18BQ: 5.4+0.2, 4.7+0.1, 3.6+0.2 (+0.2 glass)

# electrodes and spring contacts
SPRING_H = 5.3                            # working height of the spring contact on each J3 pad
ELEC_Z0 = PCB_TOP + SPRING_H              # bottom end of each electrode, on its spring contact
# Rev B: each electrode is an L. The leg comes up over its J3 pad; the foot lies on the sump floor and
# points at the window, with its tip resting 1 mm onto the glass (outside the 8.8 mm clear aperture).
# Rev A had straight pins that left the cone wall 2.6 mm above the window: 1.1 mL of water to reach them.
ELEC_R = 0.75
ELEC_FOOT_Z = Z_SUMP + ELEC_R + 0.05      # foot axis: the foot rests on the floor and the glass
ELEC_TIP_Y = 8.5                          # far end of the foot (window edge is at y = 9.54 on these x)
ELEC_Z1 = ELEC_FOOT_Z + ELEC_R            # highest point of an electrode
WELL_X = (ELEC[0][0] - 1.5, ELEC[1][0] + 1.5)   # the well: sump floor carried out to the electrodes
WELL_Y = (ELEC_TIP_Y + 0.4, ELEC[0][1] + 1.6)

# chamber seal: AS568-041 FKM O-ring (ID 67.95, CS 1.78), radial squeeze ~21%
SPIG_R1 = CH_OD / 2 - CH_WALL - 0.1       # 35.5 spigot outer radius
SPIG_R0 = CH_OD / 2 - CH_WALL - 3.0       # 32.6
GROOVE_R0 = 34.2

# status light and TEST button heights
D6_H, SW2_H = 1.8, 2.5
LP_R = 1.6
LP_Z = PCB_TOP + D6_H + 0.3 + LP_R        # light-pipe axis: 0.3 mm above the LED
BTN_PRESS = 0.3                           # how far the ramp pushes the switch actuator down
BTN_LOW = PCB_TOP + SW2_H - BTN_PRESS     # underside of the plunger once pushed home
BTN_Z = BTN_LOW + 0.8                     # plunger axis

DENS = {"polycarbonate": 1.20, "acetal (POM)": 1.41, "fused silica": 2.20, "316L stainless": 8.0,
        "FKM (Viton)": 1.85, "FR-4 + parts": 1.9, "brass": 8.5, "Li-ion pouch": 2.3, "acrylic": 1.18,
        "bandpass filter (glass)": 2.5}

parts = {}


def keep(name, shape, material, color, explode_z, note=""):
    parts[name] = dict(shape=shape, material=material, color=color, explode=explode_z, note=note)


def cyl(r, h, x, y, z):
    return cq.Workplane("XY").workplane(offset=z).center(x, y).circle(r).extrude(h)


def box(x0, x1, y0, y1, z0, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


# ---------------------------------------------------------------- the real board's parts
def board_components():
    """Board parts in the cup frame: KiCad models from the board STEP, the two photodiode cans at their
    real (datasheet, max-tolerance) size, and envelope boxes for parts KiCad has no 3D model for."""
    comps = []
    if os.path.exists(STEP):
        for s in cq.importers.importStep(STEP).solids().vals():
            s = s.translate(cq.Vector(-100.0, 100.0, PCB_BOT))
            b = s.BoundingBox()
            if b.xlen > 60:
                continue                                   # the FR-4 itself
            cx, cy = (b.xmin + b.xmax) / 2, (b.ymin + b.ymax) / 2
            if any(math.hypot(cx - px, cy - py) < 2.5 for px, py in (PD350_XY, PD380_XY)) and b.zmax > PCB_TOP + 5:
                continue                                   # KiCad's TO models stand on 7 mm of unformed leads
            comps.append(("kicad", s))
    for (x, y), d in ((PD350_XY, TO5), (PD380_XY, TO18)):
        can = cyl(d["flange"] / 2, 0.6, x, y, PCB_TOP).union(cyl(d["cap"] / 2, d["h"], x, y, PCB_TOP))
        comps.append(("photodiode can", can.val()))
    # envelopes (approximate datasheet outlines) for parts with no KiCad 3D model
    env = {
        "J1 USB-C (HRO TYPE-C-31-M-12)": (0.0, -30.4, 8.94, 7.35, 3.26),
        "J2 JST-PH (S2B-PH-SM4-TB)": (J2_XY[0], J2_XY[1], 8.0, 7.5, 4.8),
        "D6 status LED (SK6812MINI-E)": (D6_XY[0], D6_XY[1], 3.5, 3.5, D6_H),
        "L1 inductor (NR4018)": (27.0, 9.5, 4.0, 4.0, 1.8),
        "SW2 TEST switch body (PTS810)": (SW2_XY[0], SW2_XY[1], 3.2, 4.2, 2.0),
    }
    for name, (x, y, w, h, t) in env.items():
        comps.append((name, box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, PCB_TOP, PCB_TOP + t).val()))
    comps.append(("SW2 actuator", cyl(0.8, SW2_H, SW2_XY[0], SW2_XY[1], PCB_TOP).val()))
    return comps


# ---------------------------------------------------------------- sample chamber (clear)
chamber = (cq.Workplane("XY").circle(CH_OD / 2).circle(CH_OD / 2 - CH_WALL).extrude(CH_H)
           .faces(">Z").workplane().circle(CH_OD / 2 + 1.2).circle(CH_OD / 2 - CH_WALL).extrude(2.0))  # pour lip
for i in range(1, 5):                      # graduation ribs every 50 mL (outside)
    z = 12 + i * 11.0
    rib = cq.Workplane("XY").workplane(offset=z).center(-CH_OD / 2 + 0.2, 0).rect(1.2, 10).extrude(0.6)
    chamber = chamber.union(rib)
chamber = chamber.translate((0, 0, FLOOR_H))
keep("sample_chamber", chamber, "polycarbonate", "#cfe8f0", 34, "Clear chamber, ~270 mL; graduations every 50 mL")

# ---------------------------------------------------------------- sensor floor (POM)
floor = cq.Workplane("XY").circle(OD / 2).extrude(FLOOR_H)
floor = floor.faces(">Z").workplane().circle(SPIG_R1).circle(SPIG_R0).extrude(4.0)          # spigot for the chamber
floor = floor.cut(cyl(SPIG_R1 + 0.1, 2.4, 0, 0, FLOOR_H + 1.0).cut(cyl(GROOVE_R0, 2.4, 0, 0, FLOOR_H + 1.0)))  # O-ring groove
cone_cut = cq.Solid.makeCone(SUMP_R, SPIG_R0 - 0.2, CONE_DROP,
                             pnt=cq.Vector(SUMP_OFF[0], SUMP_OFF[1], FLOOR_H - CONE_DROP), dir=cq.Vector(0, 0, 1))
floor = floor.cut(cq.Workplane().add(cone_cut))
sump = cq.Solid.makeCone(WIN_D / 2 + 0.6, SUMP_R, SUMP_D,
                         pnt=cq.Vector(SUMP_OFF[0], SUMP_OFF[1], Z_SUMP), dir=cq.Vector(0, 0, 1))
floor = floor.cut(cq.Workplane().add(sump))
floor = floor.cut(cyl(WIN_D / 2 + 0.1, WIN_T + GASKET_T + 0.01, *SUMP_OFF, WIN_Z0 - GASKET_T))  # window + gasket seat
floor = floor.cut(cyl(PORT_R, WIN_Z0 - GASKET_T, *SUMP_OFF, 0))                               # optical port
for (x, y) in ELEC:
    floor = floor.cut(cyl(0.8, Z_SUMP + 0.01, x, y, 0))                                      # electrode bores
well = (cq.Workplane("XY").workplane(offset=Z_SUMP)
        .center((WELL_X[0] + WELL_X[1]) / 2, (WELL_Y[0] + WELL_Y[1]) / 2)
        .rect(WELL_X[1] - WELL_X[0], WELL_Y[1] - WELL_Y[0]).extrude(FLOOR_H - Z_SUMP)
        .edges("|Z").fillet(1.2))
floor = floor.cut(well)                                                                      # electrode well (rev B)
for (x, y) in PEGS:
    floor = floor.cut(cyl(1.05, 1.4, x, y, 0))                                               # bench locating holes
for a in (90, 210, 330):                                                                     # bay fastener holes
    x, y = 30 * math.cos(math.radians(a)), -30 * math.sin(math.radians(a))
    floor = floor.cut(cyl(1.35, 8, x, y, 0))
keep("sensor_floor", floor, "acetal (POM)", "#1d1f1e", 16, "Cone + sump funnels water and biomass onto the window")

window = cyl(WIN_D / 2, WIN_T, *SUMP_OFF, WIN_Z0)
keep("fused_silica_window", window, "fused silica", "#e8f6ff", 12, "UV-grade JGS1, 20 x 1.5 mm, flush with the sump floor")

gasket = cyl(WIN_D / 2, GASKET_T, *SUMP_OFF, WIN_Z0 - GASKET_T).cut(cyl(PORT_R, GASKET_T, *SUMP_OFF, WIN_Z0 - GASKET_T))
keep("window_oring", gasket, "FKM (Viton)", "#3a2a24", 8,
     "FKM window gasket, die-cut 20 x 17.6 x 0.8 mm; a fuel-resistant adhesive fillet holds the window on it")

electrodes = None
for (x, y) in ELEC:
    leg = cyl(ELEC_R, ELEC_FOOT_Z - ELEC_Z0, x, y, ELEC_Z0)
    y_end = ELEC_TIP_Y + ELEC_R               # centre of the rounded end; the rod stops at ELEC_TIP_Y
    foot = (cq.Workplane("XZ").workplane(offset=-y).center(x, ELEC_FOOT_Z).circle(ELEC_R).extrude(y - y_end))
    ball = lambda yy: cq.Workplane("XY").sphere(ELEC_R).translate((x, yy, ELEC_FOOT_Z))  # noqa: E731
    e = leg.union(foot).union(ball(y)).union(ball(y_end))
    electrodes = e if electrodes is None else electrodes.union(e)
keep("electrodes_316L", electrodes, "316L stainless", "#b9bec2", 10,
     "Impedance electrodes: 1.5 mm 316L rod bent to an L, 6 mm apart. Each foot lies on the sump floor with "
     "its tip on the rim of the window; spring contacts on the board press on the lower ends")

chamber_oring = cyl(CH_OD / 2 - CH_WALL, 1.9, 0, 0, FLOOR_H + 1.25).cut(cyl(GROOVE_R0, 1.9, 0, 0, FLOOR_H + 1.25))
keep("chamber_oring", chamber_oring, "FKM (Viton)", "#3a2a24", 26, "AS568-041 FKM O-ring in the spigot groove (shown compressed)")


# ---------------------------------------------------------------- optical bench (between the floor and the board)
def hull(points):
    pts = sorted(set((round(x, 4), round(y, 4)) for x, y in points))

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def ring(c, r, n=48):
    return [(c[0] + r * math.cos(2 * math.pi * k / n), c[1] + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


WALL = 1.2
outline = (ring(FILT350_XY, FILT350_SEAT_R + WALL) + ring(FILT380_XY, FILT380_SEAT_R + WALL)
           + [(-5.3, 0.4), (6.1, 0.4), (6.1, 6.8), (-5.3, 6.8)] + sum((ring(p, 2.0, 16) for p in PEGS), []))
BENCH_OUTLINE = hull(outline)
bench = cq.Workplane("XY").workplane(offset=BENCH_Z0).polyline(BENCH_OUTLINE).close().extrude(BENCH_Z1 - BENCH_Z0)
for (x, y) in PEGS:
    bench = bench.union(cyl(1.0, 1.2, x, y, BENCH_Z1))
H = BENCH_Z1 - BENCH_Z0
# UV LED: square port straight up to the window
bench = bench.cut(box(LED_XY[0] - LED_PORT / 2, LED_XY[0] + LED_PORT / 2, LED_XY[1] - LED_PORT / 2, LED_XY[1] + LED_PORT / 2,
                      BENCH_Z0, BENCH_Z1))
# reference photodiode (GUVA-S12SD, 2.8 x 3.5 x 0.9): closed pocket + a 1 mm channel from the LED port at board level
bench = bench.cut(box(REF_XY[0] - 1.7, REF_XY[0] + 1.7, REF_XY[1] - 2.0, REF_XY[1] + 2.0, BENCH_Z0, PCB_TOP + 2.5))
bench = bench.cut(box(REF_XY[0] + 1.6, LED_XY[0] - LED_PORT / 2 + 0.1, LED_XY[1] - 0.5, LED_XY[1] + 0.5, BENCH_Z0, PCB_TOP + 1.6))
# photodiode cans: flange counterbore, cap bore, then the filter seat (stepped, so light only reaches them through the filter)
for xy, d, fxy, fr in ((PD350_XY, TO5, FILT350_XY, FILT350_SEAT_R), (PD380_XY, TO18, FILT380_XY, FILT380_SEAT_R)):
    bench = bench.cut(cyl(d["flange"] / 2 + 0.25, PCB_TOP + 0.9 - BENCH_Z0, *xy, BENCH_Z0))
    bench = bench.cut(cyl(d["cap"] / 2 + 0.2, FILT350_Z0 - BENCH_Z0, *xy, BENCH_Z0))
    bench = bench.cut(cyl(fr, FILT_T + 0.01, *fxy, FILT350_Z0))
# relief pockets for every other board part under the bench
RELIEFS = []
_bench_bb = bench.val().BoundingBox()
_skip = [LED_XY, REF_XY, PD350_XY, PD380_XY]
for kind, s in (board_components() if os.path.exists(STEP) else []):
    if kind == "photodiode can":
        continue
    b = s.BoundingBox()
    if b.xmax < _bench_bb.xmin or b.xmin > _bench_bb.xmax or b.ymax < _bench_bb.ymin or b.ymin > _bench_bb.ymax:
        continue
    cx, cy = (b.xmin + b.xmax) / 2, (b.ymin + b.ymax) / 2
    if any(math.hypot(cx - x, cy - y) < 1.0 for x, y in _skip):
        continue
    r = box(b.xmin - 0.3, b.xmax + 0.3, b.ymin - 0.3, b.ymax + 0.3, BENCH_Z0 - 0.01, b.zmax + 0.3)
    if bench.intersect(r).val().Volume() > 1e-3:
        RELIEFS.append([round(v, 2) for v in (b.xmin, b.xmax, b.ymin, b.ymax, b.zmax)])
        bench = bench.cut(r)
keep("optical_bench", bench, "acetal (POM)", "#111312", -2,
     "Light-tight pockets: LED port, two stepped photodiode bores under the filters, reference channel")
filt = cyl(FILT350_D / 2, FILT_T, *FILT350_XY, FILT350_Z0)
keep("bandpass_filter_350nm", filt, "bandpass filter (glass)", "#7a55d6", 4, "350 nm CWL, 10 nm FWHM, OD4 blocking")
filt2 = cyl(FILT380_D / 2, FILT_T, *FILT380_XY, FILT380_Z0)
keep("bandpass_filter_380nm", filt2, "bandpass filter (glass)", "#4f7fe0", 5,
     "380 nm CWL, 10 nm FWHM: second colour for fuel/biology unmixing")

# ---------------------------------------------------------------- electronics bay
_a = math.atan2(D6_XY[1], D6_XY[0])
_d = cq.Vector(math.cos(_a), math.sin(_a), 0)
bay = cyl(OD / 2, BAY_H, 0, 0, -BAY_H).cut(cyl(OD / 2 - 2.5, BAY_H, 0, 0, -BAY_H))
# USB-C port on -Y (KiCad +y edge), centred on the receptacle
bay = bay.cut(cq.Workplane("XZ").workplane(offset=OD / 2 - 4).center(0, PCB_TOP + 1.63).rect(9.6, 3.8).extrude(6.0))
# TEST button bore and light-pipe bore
bay = bay.cut(cq.Workplane("YZ").workplane(offset=OD / 2 - 4).center(SW2_XY[1], BTN_Z).circle(2.6).extrude(6.0))
bay = bay.cut(cq.Workplane().add(cq.Solid.makeCylinder(LP_R + 0.1, 12, cq.Vector(30.0 * _d.x, 30.0 * _d.y, LP_Z), _d)))
# PCB support ledge, with a notch for the battery cable next to J2
ledge = cyl(OD / 2 - 2.0, 1.5, 0, 0, PCB_BOT - 1.5).cut(cyl(PCB_D / 2 - 1.2, 1.5, 0, 0, PCB_BOT - 1.5))
_aj = math.atan2(J2_XY[1], J2_XY[0])
notch = (cq.Workplane("XY").box(6.0, 6.0, 1.7).translate((35.5, 0, PCB_BOT - 0.75))
         .rotate((0, 0, 0), (0, 0, 1), math.degrees(_aj)))
bay = bay.union(ledge.cut(notch))
keep("electronics_bay", bay, "acetal (POM)", "#1d1f1e", -16, "Houses board + battery; USB-C, TEST button, light pipe")

pcb = cyl(PCB_D / 2, PCB_T, 0, 0, PCB_BOT)
keep("fang_pcb_placeholder", pcb, "FR-4 + parts", "#0d3b2e", -6, "Replaced on the website by the real KiCad board model")

battery = (cq.Workplane("XY").rect(30, 35).extrude(5.0).edges("|Z").fillet(2.0).translate((-6, 4, -20.0)))
keep("battery_500mAh", battery, "Li-ion pouch", "#9aa3a8", -30, "503035 1S 500 mAh with protection board")

# TEST button: a plunger through the bay wall. Its underside ramps down 20 degrees, so pushing it 2 mm in
# slides the low part over the switch actuator and presses it 0.3 mm. At rest it clears the actuator.
_tan = math.tan(math.radians(20))
_ramp_x = SW2_XY[0] + 2.0                  # ramp meets the flat underside here: 2 mm push
head = cq.Workplane("YZ").workplane(offset=OD / 2 - 3.0).center(SW2_XY[1], BTN_Z).circle(2.4).extrude(3.6)
head = head.faces(">X").edges().fillet(0.8)
stem = box(SW2_XY[0] - 1.0, OD / 2 - 2.9, SW2_XY[1] - 1.1, SW2_XY[1] + 1.1, BTN_LOW, BTN_LOW + 1.6)
_rise = (_ramp_x - (SW2_XY[0] - 1.0)) * _tan
wedge = (cq.Workplane("XZ").polyline([(SW2_XY[0] - 1.0, BTN_LOW), (_ramp_x, BTN_LOW), (SW2_XY[0] - 1.0, BTN_LOW + _rise)])
         .close().extrude(2.4).translate((0, SW2_XY[1] + 1.2, 0)))
button = head.union(stem.cut(wedge))
keep("test_button_cap", button, "acetal (POM)", "#e8b34a", -12, "Glove-friendly TEST button; ramped plunger presses the switch")

# status light: horizontal acrylic pipe over the SK6812, 45-degree end face turns the light out through the wall
_s = cq.Vector(D6_XY[0], D6_XY[1], LP_Z) - _d * 2.2
lightpipe = cq.Workplane().add(cq.Solid.makeCylinder(LP_R, 40.2 - (math.hypot(*D6_XY) - 2.2), _s, _d))
_m = (cq.Vector(0, 0, 1) - _d).normalized()
_cut = cq.Workplane(cq.Plane(origin=cq.Vector(D6_XY[0], D6_XY[1], LP_Z), xDir=cq.Vector(-_d.y, _d.x, 0), normal=_m)).rect(20, 20).extrude(10)
lightpipe = lightpipe.cut(_cut)
keep("light_pipe", lightpipe, "acrylic", "#9fffcf", -4, "Carries the green/amber/red answer to the side of the cup")

cap = (cq.Workplane("XY").circle(OD / 2).extrude(CAP_H)
       .faces(">Z").workplane().circle(OD / 2 - 2.6).circle(OD / 2 - 6.0).extrude(3.0)
       .translate((0, 0, -BAY_H - CAP_H)))
keep("base_cap", cap, "acetal (POM)", "#2a2c2b", -44, "Closes the bay; FKM O-ring; anti-slip ring")

# ---------------------------------------------------------------- probe arm
arm = (cq.Workplane("XY").center(OD / 2 + 9, 0).rect(22, 12).extrude(10).edges("|Z").fillet(4)
       .translate((0, 0, FLOOR_H + 38)))
arm = arm.cut(cq.Workplane("XY").circle(CH_OD / 2 + 0.2).extrude(200))
arm = arm.cut(cyl(2.5, 4.01, OD / 2 + 15, 0, FLOOR_H + 44))          # bore the probe presses into
probe = (cq.Workplane("XY").center(OD / 2 + 15, 0).circle(2.5).extrude(26).faces(">Z").chamfer(1.0)
         .translate((0, 0, FLOOR_H + 44)))
keep("probe_arm", arm, "acetal (POM)", "#1d1f1e", 40, "Clamps to the chamber; carries the drain probe")
keep("drain_probe", probe, "brass", "#c9a55a", 52, "Pushes the aircraft's quick-drain valve")


# ---------------------------------------------------------------- export
def export_all():
    summary = {}
    assy = cq.Assembly(name="FANG_cup")
    for name, p in parts.items():
        shp = p["shape"]
        cq.exporters.export(shp, os.path.join(OUT, f"{name}.step"))
        cq.exporters.export(shp, os.path.join(OUT, f"{name}.stl"), tolerance=0.05, angularTolerance=0.2)
        vol = shp.val().Volume()
        summary[name] = dict(material=p["material"], color=p["color"], explode_z=p["explode"], note=p["note"],
                             volume_cm3=round(vol / 1000, 2), mass_g=round(vol / 1000 * DENS[p["material"]], 1))
        assy.add(shp, name=name, color=cq.Color(p["color"]))
    assy.save(os.path.join(OUT, "fang_cup_assembly.step"))

    bb = None
    for p in parts.values():
        b = p["shape"].val().BoundingBox()
        bb = b if bb is None else bb.add(b)
    summary["_envelope_mm"] = dict(x=round(bb.xlen, 1), y=round(bb.ylen, 1), z=round(bb.zlen, 1))
    summary["_total_mass_g"] = round(sum(v["mass_g"] for k, v in summary.items() if not k.startswith("_")), 1)
    inner_r = CH_OD / 2 - CH_WALL
    summary["_chamber_volume_mL"] = round(math.pi * inner_r ** 2 * CH_H / 1000, 0)
    summary["_bench_reliefs"] = RELIEFS
    json.dump(summary, open(os.path.join(OUT, "parts.json"), "w"), indent=1)

    # GLB for the web viewer: one mesh per part, coloured, with explode offsets in extras
    import trimesh
    scene = trimesh.Scene()
    for name, p in parts.items():
        m = trimesh.load(os.path.join(OUT, f"{name}.stl"))
        rgb = [int(p["color"][i:i + 2], 16) for i in (1, 3, 5)]
        m.visual = trimesh.visual.ColorVisuals(m, face_colors=rgb + [255])
        scene.add_geometry(m, node_name=name, geom_name=name)
    scene.export(os.path.join(OUT, "fang_cup.glb"))
    print(json.dumps({k: v for k, v in summary.items() if k.startswith("_") and k != "_bench_reliefs"}))

    # web export: CadQuery's own glTF writer keeps per-face smooth normals, part names and colours
    from cadquery.occ_impl.exporters.assembly import exportGLTF
    exportGLTF(assy, os.path.join(OUT, "fang_cup_web.glb"), binary=True, tolerance=0.08, angularTolerance=0.25)
    print("web glb written")


if __name__ == "__main__":
    export_all()
