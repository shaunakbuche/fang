"""FANG smart fuel-tester cup: parametric CadQuery model.

Run:  python3 fang_cup.py      (needs cadquery + trimesh)
Writes mechanical/out/: one STEP and STL per part, the assembled STEP, a GLB for the
website (assembled and exploded) and parts.json (names, materials, masses, explode offsets).

How it works, top to bottom:
  sample chamber   clear polycarbonate, 76 mm OD, ~270 mL. The pilot drains fuel into it as with any tester.
  sensor floor     black acetal (POM). Its top is a cone that funnels free water and biomass into a sump.
                   The fused-silica window sits at the bottom of the sump; two 316L electrode pins pass
                   through the sump wall. Underneath, an optical bench holds the 350 nm filter over the
                   photodiode and a baffle blocks direct LED light.
  electronics bay  black acetal: the 70 mm FANG board, the 500 mAh cell, USB-C port, button, light pipe.
  base cap         closes the bay, with an FKM O-ring.
  probe arm        the side arm with the brass probe that pushes the aircraft's sump drain valve.
All wetted parts are fuel-compatible: polycarbonate, acetal, fused silica, 316L, FKM.
"""
import json
import math
import os

import cadquery as cq

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- parameters (mm)
OD = 80.0            # bay / floor outer diameter
CH_OD, CH_WALL, CH_H = 76.0, 2.4, 68.0
FLOOR_H = 14.0       # sensor floor thickness at the rim
CONE_DROP = 5.0      # cone falls 5 mm from rim to sump (about 8 degrees)
SUMP_R, SUMP_D = 17.0, 5.0
SUMP_OFF = (3.0, 0.0)  # sump axis is 3 mm off-centre, matching the board's optical centre
WIN_D, WIN_T = 20.0, 1.5
ELEC = [(SUMP_OFF[0] - 3.0, 13.6), (SUMP_OFF[0] + 3.0, 13.6)]
# Board positions (KiCad y points down, CAD y points up -> model y = -kicad_y). From hardware/outputs/placement.json:
LED_XY, REF_XY, PD350_XY, PD380_XY = (3.0, 3.6), (-2.4, 3.6), (3.0, -4.6), (9.4, 4.4)
BAY_H = 24.0
PCB_D, PCB_T = 70.0, 1.6
CAP_H = 4.0

DENS = {"polycarbonate": 1.20, "acetal (POM)": 1.41, "fused silica": 2.20, "316L stainless": 8.0,
        "FKM (Viton)": 1.85, "FR-4 + parts": 1.9, "brass": 8.5, "Li-ion pouch": 2.3, "acrylic": 1.18,
        "bandpass filter (glass)": 2.5}

parts = {}


def keep(name, shape, material, color, explode_z, note=""):
    parts[name] = dict(shape=shape, material=material, color=color, explode=explode_z, note=note)


# ---------------------------------------------------------------- sample chamber (clear)
chamber = (cq.Workplane("XY").circle(CH_OD / 2).circle(CH_OD / 2 - CH_WALL).extrude(CH_H)
           .faces(">Z").workplane().circle(CH_OD / 2 + 1.2).circle(CH_OD / 2 - CH_WALL).extrude(2.0))  # pour lip
# graduation ribs every 50 mL (cosmetic, outside)
for i in range(1, 5):
    z = 12 + i * 11.0
    rib = cq.Workplane("XY").workplane(offset=z).center(-CH_OD / 2 + 0.2, 0).rect(1.2, 10).extrude(0.6)
    chamber = chamber.union(rib)
chamber = chamber.translate((0, 0, FLOOR_H))
keep("sample_chamber", chamber, "polycarbonate", "#cfe8f0", 34, "Clear chamber, ~270 mL; graduations every 50 mL")

# ---------------------------------------------------------------- sensor floor (POM)
floor = cq.Workplane("XY").circle(OD / 2).extrude(FLOOR_H)
# spigot that the chamber sits on, with O-ring groove
floor = floor.faces(">Z").workplane().circle(CH_OD / 2 - CH_WALL - 0.1).circle(CH_OD / 2 - CH_WALL - 3.0).extrude(4.0)
# cone toward the sump: cut a cone solid from the top face
cone_cut = cq.Solid.makeCone(CH_OD / 2 - CH_WALL - 3.0, SUMP_R, CONE_DROP,
                             pnt=cq.Vector(SUMP_OFF[0], SUMP_OFF[1], FLOOR_H - CONE_DROP),
                             dir=cq.Vector(0, 0, 1))
# makeCone(r1 at base, r2 at top): we want wide at top -> build then flip
cone_cut = cq.Solid.makeCone(SUMP_R, CH_OD / 2 - CH_WALL - 3.2, CONE_DROP,
                             pnt=cq.Vector(SUMP_OFF[0], SUMP_OFF[1], FLOOR_H - CONE_DROP), dir=cq.Vector(0, 0, 1))
floor = floor.cut(cq.Workplane().add(cone_cut))
# sump: shallow cone from SUMP_R down to the window
sump = cq.Solid.makeCone(WIN_D / 2 + 0.6, SUMP_R, SUMP_D,
                         pnt=cq.Vector(SUMP_OFF[0], SUMP_OFF[1], FLOOR_H - CONE_DROP - SUMP_D), dir=cq.Vector(0, 0, 1))
floor = floor.cut(cq.Workplane().add(sump))
z_win_top = FLOOR_H - CONE_DROP - SUMP_D
# window seat (step) and optical port through to the underside
floor = floor.cut(cq.Workplane("XY").workplane(offset=z_win_top - WIN_T).center(*SUMP_OFF).circle(WIN_D / 2 + 0.1).extrude(WIN_T + 0.01))
floor = floor.cut(cq.Workplane("XY").center(*SUMP_OFF).circle(WIN_D / 2 - 1.2).extrude(z_win_top))
# electrode bores
for (x, y) in ELEC:
    floor = floor.cut(cq.Workplane("XY").center(x, y).circle(0.8).extrude(FLOOR_H))
# underside pocket for the optical bench (keeps 2 mm floor under the sump)
floor = floor.cut(cq.Workplane("XY").center(*SUMP_OFF).rect(20, 22).extrude(z_win_top - 2.0 - 0.0)
                  .edges("|Z").fillet(2.0) if False else
                  cq.Workplane("XY").center(*SUMP_OFF).circle(10.5).extrude(1.8))
# light-pipe and fastener holes
for a in (90, 210, 330):
    x, y = 30 * math.cos(math.radians(a)), -30 * math.sin(math.radians(a))
    floor = floor.cut(cq.Workplane("XY").center(x, y).circle(1.35).extrude(8))
keep("sensor_floor", floor, "acetal (POM)", "#1d1f1e", 16, "Cone + sump funnels water and biomass onto the window")

window = cq.Workplane("XY").workplane(offset=z_win_top - WIN_T).center(*SUMP_OFF).circle(WIN_D / 2).extrude(WIN_T)
keep("fused_silica_window", window, "fused silica", "#e8f6ff", 12, "UV-grade JGS1, 20 x 1.5 mm")

win_oring = (cq.Workplane("XY").workplane(offset=z_win_top - WIN_T - 0.9).center(*SUMP_OFF)
             .circle(WIN_D / 2 - 0.2).circle(WIN_D / 2 - 1.6).extrude(0.9))
keep("window_oring", win_oring, "FKM (Viton)", "#3a2a24", 8, "Seals the window, fuel-rated FKM")

electrodes = None
for (x, y) in ELEC:
    e = cq.Workplane("XY").workplane(offset=-1.0).center(x, y).circle(0.75).extrude(9.0)   # tip ~1.5 mm proud of the sump wall
    e = e.faces(">Z").edges().fillet(0.4)
    electrodes = e if electrodes is None else electrodes.union(e)
keep("electrodes_316L", electrodes, "316L stainless", "#b9bec2", 10, "Impedance electrodes, 6 mm apart")

chamber_oring = (cq.Workplane("XY").workplane(offset=FLOOR_H + 0.8)
                 .circle(CH_OD / 2 - CH_WALL - 0.2).circle(CH_OD / 2 - CH_WALL - 2.0).extrude(1.6))
keep("chamber_oring", chamber_oring, "FKM (Viton)", "#3a2a24", 26, "Chamber-to-floor seal")

# ---------------------------------------------------------------- optical bench (under the window)
bench = (cq.Workplane("XY").center(*SUMP_OFF).circle(9.0).extrude(5.0)
         .union(cq.Workplane("XY").center(*PD380_XY).circle(4.2).extrude(5.0)))
bench = bench.translate((0, 0, -5.0))
bench = bench.cut(cq.Workplane("XY").workplane(offset=-5.0).center(*LED_XY).rect(3.8, 3.8).extrude(5.0))       # LED port
bench = bench.cut(cq.Workplane("XY").workplane(offset=-5.0).center(*REF_XY).rect(3.4, 4.0).extrude(2.2))       # reference PD pocket
bench = bench.cut(cq.Workplane("XY").workplane(offset=-5.0).center(*PD350_XY).circle(4.8).extrude(3.2))        # TO-5 can
bench = bench.cut(cq.Workplane("XY").workplane(offset=-1.8).center(*PD350_XY).circle(6.3).extrude(1.8))        # 350 nm filter seat
bench = bench.cut(cq.Workplane("XY").workplane(offset=-5.0).center(*PD380_XY).circle(2.95).extrude(3.2))       # TO-18 can
bench = bench.cut(cq.Workplane("XY").workplane(offset=-1.8).center(*PD380_XY).circle(4.05).extrude(1.8))       # 380 nm filter seat
for xy, rr in ((PD350_XY, 2.0), (PD380_XY, 1.6)):
    bench = bench.cut(cq.Workplane("XY").workplane(offset=-3.0).center(*xy).circle(rr).extrude(1.5))           # apertures
keep("optical_bench", bench, "acetal (POM)", "#111312", -2, "Holds both filters; baffles stop direct LED light reaching the photodiodes")
filt = cq.Workplane("XY").workplane(offset=-1.8).center(*PD350_XY).circle(6.25).extrude(1.6)
keep("bandpass_filter_350nm", filt, "bandpass filter (glass)", "#7a55d6", 4, "350 nm CWL, 10 nm FWHM, OD4 blocking")
filt2 = cq.Workplane("XY").workplane(offset=-1.8).center(*PD380_XY).circle(4.0).extrude(1.6)
keep("bandpass_filter_380nm", filt2, "bandpass filter (glass)", "#4f7fe0", 5, "380 nm CWL, 10 nm FWHM: second colour for fuel/biology unmixing")

# ---------------------------------------------------------------- electronics bay
_a = math.atan2(17.5, 24.5)
_d = cq.Vector(math.cos(_a), math.sin(_a), 0)
bay = (cq.Workplane("XY").circle(OD / 2).circle(OD / 2 - 2.5).extrude(BAY_H)
       .translate((0, 0, -BAY_H)))
# USB-C port (board's USB is at +y edge in KiCad = -y in this model? KiCad y points down -> model y = -kicad_y)
bay = bay.cut(cq.Workplane("XZ").workplane(offset=OD / 2 - 4).center(0, -5.0).rect(9.6, 3.8).extrude(6.0))   # XZ normal is -Y: port on -Y = board bottom edge
# button and light-pipe bores (button at kicad (29, 2) -> model (29, -2); LED at (24.5, -17.5) -> (24.5, 17.5))
bay = bay.cut(cq.Workplane("YZ").workplane(offset=OD / 2 - 4).center(-2.0, -5.0).circle(3.0).extrude(6.0))
bay = bay.cut(cq.Workplane().add(cq.Solid.makeCylinder(1.7, 12, cq.Vector(30.0 * _d.x, 30.0 * _d.y, -5.2), _d)))
# PCB support ledge
bay = bay.union(cq.Workplane("XY").circle(OD / 2 - 2.0).circle(PCB_D / 2 - 1.2).extrude(1.5).translate((0, 0, -9.6)))
keep("electronics_bay", bay, "acetal (POM)", "#1d1f1e", -16, "Houses board + battery; USB-C, TEST button, light pipe")

pcb = (cq.Workplane("XY").circle(PCB_D / 2).extrude(PCB_T).translate((0, 0, -8.1)))
keep("fang_pcb_placeholder", pcb, "FR-4 + parts", "#0d3b2e", -6, "Replaced on the website by the real KiCad board model")

battery = (cq.Workplane("XY").rect(30, 35).extrude(5.0).edges("|Z").fillet(2.0).translate((-6, 4, -20.0)))
keep("battery_500mAh", battery, "Li-ion pouch", "#9aa3a8", -30, "503035 1S 500 mAh with protection board")

button = (cq.Workplane("YZ").workplane(offset=OD / 2 - 3.0).center(-2.0, -5.0).circle(2.7).extrude(3.6)
          .faces(">X").edges().fillet(0.8))
keep("test_button_cap", button, "acetal (POM)", "#e8b34a", -12, "Glove-friendly TEST button")

# status light: SK6812 at board (24.5, 17.5) -> horizontal acrylic pipe out through the bay wall
_a = math.atan2(17.5, 24.5)
_d = cq.Vector(math.cos(_a), math.sin(_a), 0)
lightpipe = cq.Workplane().add(cq.Solid.makeCylinder(1.6, 10.2, cq.Vector(30.2 * _d.x, 30.2 * _d.y, -5.2), _d))
keep("light_pipe", lightpipe, "acrylic", "#9fffcf", -4, "Carries the green/amber/red answer to the side of the cup")

cap = (cq.Workplane("XY").circle(OD / 2).extrude(CAP_H)
       .faces(">Z").workplane().circle(OD / 2 - 2.6).circle(OD / 2 - 6.0).extrude(3.0)
       .translate((0, 0, -BAY_H - CAP_H)))
keep("base_cap", cap, "acetal (POM)", "#2a2c2b", -44, "Closes the bay; FKM O-ring; anti-slip ring")

# ---------------------------------------------------------------- probe arm
arm = (cq.Workplane("XY").center(OD / 2 + 9, 0).rect(22, 12).extrude(10).edges("|Z").fillet(4)
       .translate((0, 0, FLOOR_H + 38)))
arm = arm.cut(cq.Workplane("XY").circle(CH_OD / 2 + 0.2).extrude(200))
probe = (cq.Workplane("XY").center(OD / 2 + 15, 0).circle(2.5).extrude(26).faces(">Z").chamfer(1.0)
         .translate((0, 0, FLOOR_H + 44)))
keep("probe_arm", arm, "acetal (POM)", "#1d1f1e", 40, "Clamps to the chamber; carries the drain probe")
keep("drain_probe", probe, "brass", "#c9a55a", 52, "Pushes the aircraft's quick-drain valve")

# ---------------------------------------------------------------- export
summary = {}
assy = cq.Assembly(name="FANG_cup")
for name, p in parts.items():
    shp = p["shape"]
    cq.exporters.export(shp, os.path.join(OUT, f"{name}.step"))
    cq.exporters.export(shp, os.path.join(OUT, f"{name}.stl"), tolerance=0.05, angularTolerance=0.2)
    vol = shp.val().Volume() if hasattr(shp, "val") else shp.Volume()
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
# chamber volume above the floor
inner_r = CH_OD / 2 - CH_WALL
summary["_chamber_volume_mL"] = round(math.pi * inner_r ** 2 * CH_H / 1000, 0)
json.dump(summary, open(os.path.join(OUT, "parts.json"), "w"), indent=1)

# GLB for the web viewer: one mesh per part, coloured, with explode offsets in extras
import trimesh  # noqa: E402

scene = trimesh.Scene()
for name, p in parts.items():
    m = trimesh.load(os.path.join(OUT, f"{name}.stl"))
    rgb = [int(p["color"][i:i + 2], 16) for i in (1, 3, 5)]
    m.visual = trimesh.visual.ColorVisuals(m, face_colors=rgb + [255])
    scene.add_geometry(m, node_name=name, geom_name=name)
scene.export(os.path.join(OUT, "fang_cup.glb"))
print(json.dumps({k: v for k, v in summary.items() if k.startswith("_")}))

# web export: CadQuery's own glTF writer keeps per-face smooth normals, part names and colours
from cadquery.occ_impl.exporters.assembly import exportGLTF  # noqa: E402
exportGLTF(assy, os.path.join(OUT, "fang_cup_web.glb"), binary=True, tolerance=0.08, angularTolerance=0.25)
print("web glb written")
