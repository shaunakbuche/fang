"""Build the FANG rev A PCB from design.json with KiCad's pcbnew API.

Run:  /usr/bin/python3 gen_pcb.py place     -> kicad/fang.kicad_pcb (placed, unrouted) + outputs/fang.dsn
      (Freerouting autoroutes fang.dsn -> fang.ses; see build_hardware.sh)
      /usr/bin/python3 gen_pcb.py finish    -> imports the routes, pours ground, writes the final board

Board: 70 mm round, 2 layers, sized to sit under the sample sump of the cup.
  - UV LED and signal photodiode at the centre, looking up through the fused-silica window
  - ESP32-S3 at the edge with its antenna over a copper-free cap (Espressif keep-out)
  - USB-C at the edge, electrode pogo pads beside the window, test pads on the bottom
"""
import json
import math
import os
import re
import sys

import pcbnew

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
KFP = "/usr/share/kicad/footprints/"
BOARD = os.path.join(ROOT, "kicad", "fang.kicad_pcb")
DSN = os.path.join(ROOT, "outputs", "fang.dsn")
SES = os.path.join(ROOT, "outputs", "fang.ses")
CX, CY, RAD = 100.0, 100.0, 35.0   # board centre (mm, KiCad coordinates) and radius


def mm(v):
    return int(round(v * 1e6))


def V(x, y):
    return pcbnew.VECTOR2I(mm(CX + x), mm(CY + y))


design = json.load(open(os.path.join(ROOT, "kicad", "design.json")))
comps = design["components"]

# ---------------------------------------------------------------------------
# Fixed placements (x, y relative to board centre in mm, rotation deg, side)
# ---------------------------------------------------------------------------
FIXED = {
    "D3": (3.0, -3.6, 0, "F"),      # UV-C LED, under the window
    "D4": (3.0, 4.6, 0, "F"),       # signal photodiode (TO-39, centre of can), behind the 350 nm filter
    "D5": (-2.4, -3.6, 90, "F"),    # GaN reference photodiode, sees the LED's side emission
    "D7": (9.4, -4.4, 0, "F"),      # 380 nm photodiode (TO-18, centre of can), second fluorescence colour
    "U10": (-20.2, 0.0, 90, "F"),   # ESP32-S3, antenna flush with the left edge
    "J1": (0.0, 30.4, 0, "F"),      # USB-C at the bottom edge
    "J3": (3.0, -13.6, 0, "F"),     # electrode pogo pads, inside the sump footprint
    "J2": (-14.0, 24.0, 0, "F"),    # battery connector
    "SW2": (29.0, 2.0, 90, "F"),    # TEST button at the rim
    "D6": (24.5, -17.5, 0, "F"),    # status LED under the light pipe
    "H1": (0.0, -30.0, 0, "F"), "H2": (25.98, 15.0, 0, "F"), "H3": (-22.8, 20.5, 0, "F"),
}
OPTICAL_PARTS = {"D3", "D4", "D5", "D7"}
OPTICAL_CENTRE = (3.0, 0.0)       # optical axis of the window / sump (offset 3 mm to clear the ESP32 module)
OPTICAL_KEEPOUT_R = 9.0           # window holder footprint: nothing else on top inside this radius
TARGET = {"U7": (13.5, 5.5), "U14": (15.5, -2.5), "U8": (14.0, 13.0), "U9": (15.0, -17.0), "U6": (14.5, -11.0),
          "Q2": (8.0, -11.0), "U12": (20.0, -12.0), "U5": (24.0, -4.0), "L1": (24.0, -9.5), "D2": (20.0, 2.0), "U2": (-9.0, 23.0),
          "Q1": (-4.0, 25.0), "D1": (-9.0, 18.0), "U3": (9.0, 22.0), "U4": (14.0, 20.0), "U1": (6.0, 26.5),
          "U11": (-3.5, -14.5), "U13": (21.0, 16.0)}
ANCHOR = {"power": (13, 22), "led": (19, -9), "optics": (14, 6), "impedance": (9, -20),
          "mcu": (-14, -12), "sensors": (-8, -21), "ui": (22, 10), "test": (0, 0), "mech": (0, 0)}
BIG_NETS = {"GND", "+3V3", "+3V3A", "VSYS"}


def load_fp(ref, c):
    lib, name = c["footprint"].split(":")
    path = os.path.join(ROOT, "lib", "fang.pretty") if lib == "FANG" else os.path.join(KFP, lib + ".pretty")
    fp = pcbnew.FootprintLoad(path, name)
    if fp is None:
        raise SystemExit(f"cannot load {c['footprint']}")
    fp.SetFPID(pcbnew.LIB_ID(lib, name))
    fp.SetReference(ref)
    fp.SetValue(c["value"])
    return fp


def layer_box(fp, layers):
    xs, ys = [], []
    for g in fp.GraphicalItems():
        if g.GetLayer() in layers:
            b = g.GetBoundingBox()
            xs += [b.GetLeft(), b.GetRight()]; ys += [b.GetTop(), b.GetBottom()]
    if not xs:
        return None
    return [min(xs) / 1e6 - CX, min(ys) / 1e6 - CY, max(xs) / 1e6 - CX, max(ys) / 1e6 - CY]


def body_box(fp, ref):
    """Collision box (mm, board-relative). Module uses its body outline, not the oversized antenna courtyard."""
    if ref == "U10":
        b = layer_box(fp, (pcbnew.F_Fab, pcbnew.B_Fab))
        return [b[0] - 0.4, b[1] - 0.4, b[2] + 0.4, b[3] + 0.4]
    b = layer_box(fp, (pcbnew.F_CrtYd, pcbnew.B_CrtYd))
    if b is None:
        bb = fp.GetBoundingBox(False, False)
        b = [bb.GetLeft() / 1e6 - CX, bb.GetTop() / 1e6 - CY, bb.GetRight() / 1e6 - CX, bb.GetBottom() / 1e6 - CY]
    return b


def overlap(a, b, m=0.25):
    return not (a[2] + m <= b[0] or b[2] + m <= a[0] or a[3] + m <= b[1] or b[3] + m <= a[1])


def inside_circle(b, r=RAD - 0.6):
    return all(math.hypot(x, y) <= r for x in (b[0], b[2]) for y in (b[1], b[3]))


def place():
    board = pcbnew.NewBoard(BOARD)
    ds = board.GetDesignSettings()
    ds.SetCopperLayerCount(2)
    ds.m_TrackMinWidth = mm(0.127)  # JLCPCB 2-layer capability: 5 mil
    ds.m_MinClearance = mm(0.15)
    ds.m_ViasMinSize = mm(0.55)
    ds.m_MinThroughDrill = mm(0.2)   # the ESP32 footprint's thermal vias are 0.2 mm
    ds.m_CopperEdgeClearance = mm(0.35)
    nc = ds.m_NetSettings.m_DefaultNetClass
    nc.SetClearance(mm(0.15)); nc.SetTrackWidth(mm(0.25)); nc.SetViaDiameter(mm(0.6)); nc.SetViaDrill(mm(0.3))
    try:  # wider tracks for supply and LED current paths
        pw = pcbnew.NETCLASS("Power")
        pw.SetClearance(mm(0.2)); pw.SetTrackWidth(mm(0.45)); pw.SetViaDiameter(mm(0.7)); pw.SetViaDrill(mm(0.35))
        ds.m_NetSettings.m_NetClasses["Power"] = pw
        power_class = True
    except Exception as e:  # noqa: BLE001
        print("power netclass not set:", e)
        power_class = False

    # nets
    nets = {}
    for name in sorted(design["nets"]):
        ni = pcbnew.NETINFO_ITEM(board, name)
        board.Add(ni)
        nets[name] = ni
    if power_class:
        for n in ("VBUS_C", "VBUS", "VSYS", "VBAT", "VLED", "SW_BOOST", "LED_K", "ISENSE", "+3V3"):
            nets[n].SetNetClass(ds.m_NetSettings.m_NetClasses["Power"]) if hasattr(nets[n], "SetNetClass") else None

    # board outline
    edge = pcbnew.PCB_SHAPE(board)
    edge.SetShape(pcbnew.SHAPE_T_CIRCLE)
    edge.SetCenter(V(0, 0)); edge.SetEnd(V(RAD, 0))
    edge.SetLayer(pcbnew.Edge_Cuts); edge.SetWidth(mm(0.1))
    board.Add(edge)

    placed = {}       # ref -> (box, side)
    keepouts = []     # boxes nobody else may use (top side)
    fps = {}

    def commit(ref, fp, x, y, rot, side):
        fp.SetOrientationDegrees(rot if side == "F" else -rot)
        fp.SetPosition(V(x, y))
        fps[ref] = fp
        placed[ref] = (body_box(fp, ref), side)

    # 1) fixed parts. D4: position given is the can centre, so offset from pad 1
    for ref, (x, y, rot, side) in FIXED.items():
        fp = load_fp(ref, comps[ref])
        board.Add(fp)
        commit(ref, fp, x, y, rot, side)
        if ref in ("D4", "D7"):
            b = placed[ref][0]
            dx, dy = (b[0] + b[2]) / 2 - x, (b[1] + b[3]) / 2 - y
            commit(ref, fp, x - dx, y - dy, rot, side)
        if ref == "U10":  # antenna keep-out (from the footprint's own rule area)
            for z in fp.Zones():
                zb = z.GetBoundingBox()
                keepouts.append([zb.GetLeft() / 1e6 - CX, zb.GetTop() / 1e6 - CY, zb.GetRight() / 1e6 - CX, zb.GetBottom() / 1e6 - CY])

    def free(ref, b, side):
        if not inside_circle(b):
            return False
        if side == "F":
            if ref not in OPTICAL_PARTS:
                # keep the window holder area clear
                ox, oy = OPTICAL_CENTRE
                cx_, cy_ = max(b[0], min(ox, b[2])), max(b[1], min(oy, b[3]))
                if math.hypot(cx_ - ox, cy_ - oy) < OPTICAL_KEEPOUT_R:
                    return False
            for k in keepouts:
                if overlap(b, k, 0.0):
                    return False
        for r2, (b2, s2) in placed.items():
            if r2 == ref:
                continue
            thru = (comps[r2]["footprint"].startswith(("Package_TO_SOT_THT", "MountingHole")) or r2.startswith("H")
                    or r2 == "U10")  # U10: its thermal-via field reaches the bottom layer
            if (s2 == side or thru) and overlap(b, b2, 0.3 if not r2.startswith("H") else 0.6):
                return False
        return True

    def centroid(ref):
        pts, wts = [], []
        for pin, net in comps[ref]["pins"].items():
            if not net:
                continue
            w = 0.15 if net in BIG_NETS else 1.0
            for node in design["nets"][net]:
                r2 = node.split(".")[0]
                if r2 != ref and r2 in placed:
                    b = placed[r2][0]
                    pts.append(((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)); wts.append(w)
        if not pts:
            return ANCHOR[comps[ref]["block"]]
        s = sum(wts)
        return (sum(p[0] * w for p, w in zip(pts, wts)) / s, sum(p[1] * w for p, w in zip(pts, wts)) / s)

    def spiral_place(ref, target, side="F", rots=(0, 90)):
        fp = load_fp(ref, comps[ref])
        board.Add(fp)
        if side == "B":
            fp.Flip(fp.GetPosition(), False)   # once: footprint now lives on the bottom layers
        tx, ty = target
        for r in [i * 0.5 for i in range(0, 90)]:
            n = max(1, int(2 * math.pi * r / 0.6))
            for k in range(n):
                a = 2 * math.pi * k / n
                x, y = tx + r * math.cos(a), ty + r * math.sin(a)
                for rot in rots:
                    commit(ref, fp, x, y, rot, side)
                    if side == "B":
                        # Flip mirrors, re-evaluate box
                        pass
                    if free(ref, placed[ref][0], side):
                        return True
                    del placed[ref]
        raise SystemExit(f"could not place {ref}")

    # 2) active parts at their block anchors (bigger first), then 3) passives by connectivity
    actives = [r for r in comps if r not in FIXED and r[0] in "UQLDJ"]
    actives.sort(key=lambda r: -len(comps[r]["pins"]))
    for ref in actives:
        spiral_place(ref, TARGET.get(ref) or centroid(ref), rots=(0, 90, 180, 270))
    # test pads go on the bottom for a bed-of-nails / probe fixture
    rest = [r for r in comps if r not in placed and not r.startswith("TP")]
    while rest:
        # most-connected-to-placed first
        rest.sort(key=lambda r: -sum(1 for n in comps[r]["pins"].values() if n and n not in BIG_NETS
                                     for node in design["nets"][n] if node.split(".")[0] in placed))
        ref = rest.pop(0)
        spiral_place(ref, centroid(ref))
    for ref in [r for r in comps if r.startswith("TP")]:
        spiral_place(ref, centroid(ref), side="B", rots=(0,))

    # nets onto pads
    for ref, fp in fps.items():
        for pad in fp.Pads():
            net = comps[ref]["pins"].get(pad.GetNumber())
            if net:
                pad.SetNet(nets[net])

    # silkscreen: name, licence, link
    def text(s, x, y, layer, size=1.2, bold=False):
        t = pcbnew.PCB_TEXT(board)
        t.SetText(s); t.SetPosition(V(x, y)); t.SetLayer(layer)
        t.SetTextSize(pcbnew.VECTOR2I(mm(size), mm(size))); t.SetTextThickness(mm(size * (0.2 if bold else 0.15)))
        if layer == pcbnew.B_SilkS:
            t.SetMirrored(True)
        board.Add(t)
    text("FANG rev A", 0, 22.5, pcbnew.B_SilkS, 2.0, True)
    text("Fuel Analysis of Nascent Growth", 0, 25.5, pcbnew.B_SilkS, 1.0)
    text("github.com/shaunakbuche/fang  CERN-OHL-S-2.0", 0, 27.5, pcbnew.B_SilkS, 0.8)
    text("WINDOW", 3.0, -8.4, pcbnew.F_Fab, 0.8)

    # silkscreen keeps references for ICs, connectors, switches, LEDs and diodes; passives, test pads and
    # holes carry theirs on the assembly (Fab) layer so the silkscreen never prints over pads
    for ref, fp in fps.items():
        r = fp.Reference()
        r.SetTextSize(pcbnew.VECTOR2I(mm(0.8), mm(0.8))); r.SetTextThickness(mm(0.12))
        if ref[0] in "RC" or ref.startswith(("TP", "H")):
            r.SetLayer(pcbnew.F_Fab if placed[ref][1] == "F" else pcbnew.B_Fab)
        for pad in fp.Pads():
            if (ref == "U10" and pad.GetNumber() == "41") or (ref == "J1" and pad.GetNumber() == "S1"):
                pad.SetZoneConnection(pcbnew.ZONE_CONNECTION_FULL)   # exposed pad + thermal vias: solid to ground

    # tracks and vias stay 0.45 mm inside the board edge (Freerouting reads these keep-outs from the DSN)
    ls = pcbnew.LSET(); ls.AddLayer(pcbnew.F_Cu); ls.AddLayer(pcbnew.B_Cu)
    N = 72
    for k in range(N):
        a0, a1 = 2 * math.pi * k / N, 2 * math.pi * (k + 1.02) / N
        ko = pcbnew.ZONE(board)
        ko.SetIsRuleArea(True); ko.SetDoNotAllowTracks(True); ko.SetDoNotAllowVias(True)
        ko.SetDoNotAllowCopperPour(False); ko.SetDoNotAllowPads(False); ko.SetDoNotAllowFootprints(False)
        ko.SetLayerSet(ls)
        ol = ko.Outline(); ol.NewOutline()
        for (r, a) in [(RAD - 0.45, a0), (RAD + 0.6, a0), (RAD + 0.6, a1), (RAD - 0.45, a1)]:
            ol.Append(mm(CX + r * math.cos(a)), mm(CY + r * math.sin(a)))
        ko.SetZoneName(f"edge_keepout_{k}")
        board.Add(ko)

    board.Save(BOARD)
    ok = pcbnew.ExportSpecctraDSN(board, DSN)
    pos = {r: dict(x=round(fps[r].GetPosition().x / 1e6 - CX, 2), y=round(fps[r].GetPosition().y / 1e6 - CY, 2),
                   rot=fps[r].GetOrientationDegrees(), side=placed[r][1]) for r in fps}
    json.dump(pos, open(os.path.join(ROOT, "outputs", "placement.json"), "w"), indent=1)
    print(f"placed {len(fps)} footprints; DSN export {'ok' if ok else 'FAILED'}")


# ---------------------------------------------------------------------------
# Import Freerouting session, pour ground, write final board
# ---------------------------------------------------------------------------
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


def kids(node, key):
    return [c for c in node if isinstance(c, list) and c and c[0] == key]


def dsn_transform():
    """Work out DSN->board mapping from the DSN's own resolution and a placed component."""
    d = sexp(open(DSN).read())
    res = kids(kids(d, "resolution")[0] if kids(d, "resolution") else kids(kids(d, "pcb")[0], "resolution")[0], "x") \
        if False else None
    return d


def fix_silk(board):
    """Move each silkscreen reference (and the board text) to a spot clear of copper pads and other silk."""
    def box(item, m=0.0):
        b = item.GetBoundingBox()
        return (b.GetLeft() - mm(m), b.GetTop() - mm(m), b.GetRight() + mm(m), b.GetBottom() + mm(m))

    def hit(a, b):
        return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])

    pads = {"F": [], "B": []}
    silk = {"F": [], "B": []}
    for fp in board.GetFootprints():
        for p in fp.Pads():
            for side, layer in (("F", pcbnew.F_Cu), ("B", pcbnew.B_Cu)):
                if p.IsOnLayer(layer):
                    pads[side].append(box(p, 0.2))
        for g in fp.GraphicalItems():
            if g.GetLayer() in (pcbnew.F_SilkS, pcbnew.B_SilkS) and g.GetClass() != "PCB_TEXT" and g.GetClass() != "FP_TEXT":
                silk["F" if g.GetLayer() == pcbnew.F_SilkS else "B"].append(box(g, 0.15))
    edge_r = mm(RAD - 0.8)

    def inside(b):
        return all(math.hypot(x - mm(CX), y - mm(CY)) < edge_r for x in (b[0], b[2]) for y in (b[1], b[3]))

    moved, fab = 0, 0
    for fp in board.GetFootprints():
        r = fp.Reference()
        if r.GetLayer() not in (pcbnew.F_SilkS, pcbnew.B_SilkS):
            continue
        side = "F" if r.GetLayer() == pcbnew.F_SilkS else "B"
        cb = fp.GetBoundingBox(False, False)
        cx, cy = (cb.GetLeft() + cb.GetRight()) // 2, (cb.GetTop() + cb.GetBottom()) // 2
        w, h = cb.GetWidth(), cb.GetHeight()
        cands = [(cx, cy)]
        for d in (0.7, 1.2, 1.8):
            cands += [(cx, cb.GetTop() - mm(d)), (cx, cb.GetBottom() + mm(d)),
                      (cb.GetLeft() - mm(d + 1.2), cy), (cb.GetRight() + mm(d + 1.2), cy)]
        done = False
        for (x, y) in cands:
            for ang in (0, 90):
                r.SetTextAngleDegrees(ang)
                r.SetPosition(pcbnew.VECTOR2I(int(x), int(y)))
                tb = box(r, 0.1)
                if inside(tb) and not any(hit(tb, p) for p in pads[side]) and not any(hit(tb, s) for s in silk[side]):
                    silk[side].append(tb); done = True; moved += 1
                    break
            if done:
                break
        if not done:
            r.SetLayer(pcbnew.F_Fab if side == "F" else pcbnew.B_Fab); fab += 1
    # board-level texts on the bottom silkscreen: slide the block until it is clear
    texts = [d for d in board.GetDrawings() if d.GetClass() == "PCB_TEXT" and d.GetLayer() == pcbnew.B_SilkS]
    if texts:
        base = [(t, t.GetPosition()) for t in texts]
        for dy in [0, -2, -4, -6, -8, -10, -12, -14, -16, -18, -20, -24, -28, -32, -36, -40]:
            for dx in [0, -6, 6, -10, 10]:
                for t, p0 in base:
                    t.SetPosition(pcbnew.VECTOR2I(p0.x + mm(dx), p0.y + mm(dy)))
                if all(inside(box(t)) and not any(hit(box(t, 0.1), p) for p in pads["B"]) for t, _ in base):
                    break
            else:
                continue
            break
    print(f"silkscreen: {moved} references placed clear of pads, {fab} moved to the Fab layer")


def finish():
    board = pcbnew.LoadBoard(BOARD)
    nets = {n: board.FindNet(n) for n in design["nets"]}
    ses = sexp(open(SES).read())
    routes = kids(ses, "routes")[0]
    res = kids(routes, "resolution")[0]
    unit, per = res[1], float(res[2])
    scale = {"um": 1e3, "mm": 1e6, "mil": 25400.0, "inch": 25.4e6}[unit] / per   # nm per SES unit
    # DSN coordinates from KiCad are board coordinates with y negated
    pos = json.load(open(os.path.join(ROOT, "outputs", "placement.json")))
    for c in kids(kids(ses, "placement")[0], "component") if kids(ses, "placement") else []:
        pass
    ntr, nvia = 0, 0
    lib = kids(routes, "library_out")
    via_sizes = {}
    if lib:
        for ps in kids(lib[0], "padstack"):
            name = ps[1]
            m = re.search(r"(\d+):(\d+)_um", name)
            if m:
                via_sizes[name] = (int(m.group(1)) * 1000, int(m.group(2)) * 1000)
    for netnode in kids(kids(routes, "network_out")[0], "net"):
        name = netnode[1]
        ni = nets.get(name) or board.FindNet(name)
        for w in kids(netnode, "wire"):
            for path in kids(w, "path"):
                layer = pcbnew.F_Cu if path[1] == "F.Cu" else pcbnew.B_Cu
                width = int(float(path[2]) * scale)
                pts = [(float(path[i]) * scale, -float(path[i + 1]) * scale) for i in range(3, len(path) - 1, 2)]
                for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
                    t = pcbnew.PCB_TRACK(board)
                    t.SetStart(pcbnew.VECTOR2I(int(x1), int(y1))); t.SetEnd(pcbnew.VECTOR2I(int(x2), int(y2)))
                    t.SetWidth(width); t.SetLayer(layer); t.SetNet(ni)
                    board.Add(t); ntr += 1
        for v in kids(netnode, "via"):
            d, drill = via_sizes.get(v[1], (600000, 300000))
            via = pcbnew.PCB_VIA(board)
            via.SetPosition(pcbnew.VECTOR2I(int(float(v[2]) * scale), int(-float(v[3]) * scale)))
            via.SetWidth(d); via.SetDrill(drill); via.SetNet(ni)
            via.SetLayerPair(pcbnew.F_Cu, pcbnew.B_Cu)
            board.Add(via); nvia += 1

    # Freerouting necks GND down to 0.125 mm near fine-pitch pads; widen to the 0.127 mm (5 mil) minimum
    for t in board.GetTracks():
        if t.GetClass() == "PCB_TRACK" and t.GetWidth() < mm(0.127):
            t.SetWidth(mm(0.127))
    fix_silk(board)

    # ground pours on both layers
    for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
        z = pcbnew.ZONE(board)
        z.SetLayer(layer); z.SetNet(nets["GND"])
        z.SetLocalClearance(mm(0.25)); z.SetMinThickness(mm(0.2))
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_THERMAL)
        z.SetThermalReliefGap(mm(0.3)); z.SetThermalReliefSpokeWidth(mm(0.35))
        z.SetIsFilled(False)
        ol = z.Outline(); ol.NewOutline()
        for k in range(96):
            a = 2 * math.pi * k / 96
            ol.Append(mm(CX + (RAD - 0.4) * math.cos(a)), mm(CY + (RAD - 0.4) * math.sin(a)))
        z.SetZoneName(f"GND_{pcbnew.LayerName(layer)}")
        board.Add(z)
    filler = pcbnew.ZONE_FILLER(board)
    filler.Fill(board.Zones())
    board.Save(BOARD)
    print(f"imported {ntr} track segments and {nvia} vias; ground poured")


if __name__ == "__main__":
    {"place": place, "finish": finish}[sys.argv[1]]()
