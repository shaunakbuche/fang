"""Fit check: the real rev A board inside the cup model.

Run:  python3 fit_check.py     (needs cadquery; reads ../hardware/outputs/fang-pcb.step)
Writes out/fit_check.json and prints it; fit-report.md summarises the result.

What it checks
  1. Every board part (KiCad 3D models, the two photodiode cans at datasheet maximum size, and
     envelope boxes for the five parts KiCad has no model for) against every cup part.
  2. Every cup part against every other cup part.
  3. The clearances that matter: can tops to filters, filter seats to the LED port, the electrode
     tips over the spring-contact pads, the light pipe over the status LED, and the TEST button
     at rest (must clear the switch) and pushed home (must press it).
  4. That no relief pocket in the optical bench opens into a photodiode bore (a stray-light path).
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fang_cup as C  # noqa: E402  (builds the parts, no export)
import cadquery as cq  # noqa: E402

TOL = 1e-3  # mm^3: smaller overlaps are touching faces, not collisions


def vol(a, b):
    ba, bb = a.BoundingBox(), b.BoundingBox()
    if (ba.xmax < bb.xmin or bb.xmax < ba.xmin or ba.ymax < bb.ymin or bb.ymax < ba.ymin
            or ba.zmax < bb.zmin or bb.zmax < ba.zmin):
        return 0.0
    return a.intersect(b).Volume()


def gap_z(lower, upper):
    """Vertical gap between the top of `lower` and the bottom of `upper` where they overlap in plan."""
    return round(upper.BoundingBox().zmin - lower.BoundingBox().zmax, 3)


def where(s):
    b = s.BoundingBox()
    return f"x {b.xmin:.1f}..{b.xmax:.1f}, y {b.ymin:.1f}..{b.ymax:.1f}, z {b.zmin:.1f}..{b.zmax:.1f}"


def main():
    comps = C.board_components()
    cup = {n: p["shape"].val() for n, p in C.parts.items() if n != "fang_pcb_placeholder"}
    board = C.parts["fang_pcb_placeholder"]["shape"].val()      # the real outline: a 70 mm disc, 1.6 mm
    hits = []
    for n, s in cup.items():
        v = vol(board, s)
        if v > TOL:
            hits.append(dict(a="board (FR-4)", b=n, mm3=round(v, 3)))
    for kind, c in comps:
        for n, s in cup.items():
            v = vol(c, s)
            if v > TOL:
                hits.append(dict(a=f"{kind} at {where(c)}", b=n, mm3=round(v, 3)))
    names = list(cup)
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            v = vol(cup[names[i]], cup[names[j]])
            if v > TOL:
                hits.append(dict(a=names[i], b=names[j], mm3=round(v, 3)))

    m = {}
    m["TO-5 can top (max tolerance) to 350 nm filter, mm"] = round(C.FILT350_Z0 - (C.PCB_TOP + C.TO5["h"]), 2)
    m["TO-18 can top (max tolerance) to 380 nm filter, mm"] = round(C.FILT380_Z0 - (C.PCB_TOP + C.TO18["h"]), 2)
    lp = (C.LED_XY[0] - C.LED_PORT / 2, C.LED_XY[0] + C.LED_PORT / 2, C.LED_XY[1] - C.LED_PORT / 2, C.LED_XY[1] + C.LED_PORT / 2)

    def wall(cx, cy, r):
        dx = max(lp[0] - cx, 0, cx - lp[1])
        dy = max(lp[2] - cy, 0, cy - lp[3])
        return round(math.hypot(dx, dy) - r, 2)
    m["wall, LED port to 350 nm filter seat, mm"] = wall(*C.FILT350_XY, C.FILT350_SEAT_R)
    m["wall, LED port to 380 nm filter seat, mm"] = wall(*C.FILT380_XY, C.FILT380_SEAT_R)
    m["350 nm filter overlaps the photodiode window by, mm"] = round(
        C.FILT350_D / 2 - math.dist(C.FILT350_XY, C.PD350_XY) - 5.9 / 2, 2)
    m["380 nm filter overlaps the photodiode window by, mm"] = round(
        C.FILT380_D / 2 - math.dist(C.FILT380_XY, C.PD380_XY) - 3.0 / 2, 2)
    # share of each photodiode window that looks straight up into the optical port (rest is under the gasket shelf)
    for label, xy, r in (("350 nm", C.PD350_XY, 2.95), ("380 nm", C.PD380_XY, 1.5)):
        n = inside = 0
        for i in range(-40, 41):
            for j in range(-40, 41):
                x, y = xy[0] + r * i / 40, xy[1] + r * j / 40
                if math.hypot(x - xy[0], y - xy[1]) <= r:
                    n += 1
                    inside += math.hypot(x - C.SUMP_OFF[0], y - C.SUMP_OFF[1]) <= C.PORT_R
        m[f"{label} photodiode window inside the optical port, %"] = round(100 * inside / n, 1)
    m["electrode lower end to J3 pad (spring contact working height), mm"] = round(C.ELEC_Z0 - C.PCB_TOP, 2)
    # rev B: each electrode foot lies on the sump floor with its tip on the rim of the window
    tip_r = min(math.hypot(x - C.SUMP_OFF[0], C.ELEC_TIP_Y - C.SUMP_OFF[1]) for x, _ in C.ELEC)
    m["electrode foot tip beyond the clear optical aperture, mm"] = round(tip_r - C.PORT_R, 2)
    m["electrode foot overlap onto the window glass, mm"] = round(C.WIN_D / 2 - tip_r, 2)
    m["electrode foot underside above the window and well floor, mm"] = round(C.ELEC_FOOT_Z - C.ELEC_R - C.Z_SUMP, 2)
    m["electrode highest point above the window, mm"] = round(C.ELEC_Z1 - C.Z_SUMP, 2)
    m["electrodes vs J3 pad centres (0, 13.6) and (6, 13.6), mm"] = round(max(
        math.dist(C.ELEC[0], (0.0, 13.6)), math.dist(C.ELEC[1], (6.0, 13.6))), 2)
    m["bench bottom to board top, mm"] = round(C.BENCH_Z0 - C.PCB_TOP, 2)
    m["bench relief pockets cut"] = len(C.RELIEFS)
    m["light pipe bottom to status LED top, mm"] = round(C.LP_Z - C.LP_R - (C.PCB_TOP + C.D6_H), 2)

    # TEST button: at rest it must clear the actuator; pushed 2 mm it must press it ~0.3 mm
    act = [c for k, c in comps if k == "SW2 actuator"][0]
    btn = cup["test_button_cap"]
    m["TEST button at rest: overlap with switch actuator, mm3"] = round(vol(btn, act), 4)
    pushed = btn.translate(cq.Vector(-2.0, 0, 0))
    m["TEST button pushed 2 mm: overlap with switch actuator, mm3 (should be > 0)"] = round(vol(pushed, act), 3)
    body = [c for k, c in comps if k.startswith("SW2 TEST switch body")][0]
    m["TEST button pushed 2 mm: overlap with switch body, mm3 (should be 0)"] = round(vol(pushed, body), 4)

    # stray light: a relief pocket must not open into a photodiode bore or the LED port
    bench = cup["optical_bench"]
    leaks = []
    for xb in C.RELIEFS:
        x0, x1, y0, y1, zt = xb
        r = C.box(x0 - 0.3, x1 + 0.3, y0 - 0.3, y1 + 0.3, C.BENCH_Z0, zt + 0.3).val()
        for label, xy, rad in (("350 nm bore", C.PD350_XY, C.TO5["flange"] / 2 + 0.25),
                               ("380 nm bore", C.PD380_XY, C.TO18["flange"] / 2 + 0.25)):
            bore = C.cyl(rad, 6.0, *xy, C.BENCH_Z0).val()
            if vol(r, bore) > TOL:
                leaks.append(dict(relief=xb, opens_into=label))
    m["relief pockets that open into a photodiode bore"] = len(leaks)

    res = dict(collisions=hits, clearances=m, stray_light_paths=leaks)
    json.dump(res, open(os.path.join(HERE, "out", "fit_check.json"), "w"), indent=1)
    print(json.dumps(res, indent=1))
    return res


if __name__ == "__main__":
    main()
