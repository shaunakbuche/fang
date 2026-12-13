"""Write FANG's custom KiCad footprints (hardware/lib/fang.pretty).

LED_UVC_3535      ams OSRAM SU CULCN1.VC 280 nm UV-C LED, 3.5 x 3.5 mm ceramic
GUVA-S12SD        Genicom GaN UV photodiode, 3.5 x 2.8 mm SMD
Pogo_Pads_2P_P6mm two gold (ENIG) contact pads for the spring pins that touch the 316L electrodes

Land patterns for the two optoelectronic parts follow the generic package outline
and MUST be checked against the current manufacturer datasheet before fabrication.
"""
import os
import uuid

OUT = os.path.join(os.path.dirname(__file__), "..", "lib", "fang.pretty")
os.makedirs(OUT, exist_ok=True)
MODEL = "${KIPRJMOD}/../lib/fang.3dshapes/"


def u():
    return str(uuid.uuid4())


def rect(layer, x0, y0, x1, y1, w=0.12):
    return "\n".join(
        f'  (fp_line (start {a[0]} {a[1]}) (end {b[0]} {b[1]}) (stroke (width {w}) (type solid)) (layer "{layer}") (tstamp {u()}))'
        for a, b in [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))])


def text(kind, val, x, y, layer, hide=False):
    h = " hide" if hide else ""
    return (f'  (fp_text {kind} "{val}" (at {x} {y}) (layer "{layer}"){h}\n'
            f'    (effects (font (size 1 1) (thickness 0.15))) (tstamp {u()}))')


def smd(num, shape, x, y, w, h):
    return (f'  (pad "{num}" smd {shape} (at {x} {y}) (size {w} {h}) (layers "F.Cu" "F.Paste" "F.Mask")'
            + (' (roundrect_rratio 0.15)' if shape == "roundrect" else '') + f' (tstamp {u()}))')


def footprint(name, descr, tags, body, model=None, attr="smd"):
    s = [f'(footprint "{name}" (version 20221018) (generator pcbnew)', '  (layer "F.Cu")',
         f'  (descr "{descr}")', f'  (tags "{tags}")', f'  (attr {attr})', body]
    if model:
        s.append(f'  (model "{MODEL}{model}"\n    (offset (xyz 0 0 0)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))')
    s.append(")")
    with open(os.path.join(OUT, name + ".kicad_mod"), "w") as f:
        f.write("\n".join(s) + "\n")


# --- UV-C LED, 3.5 x 3.5 ceramic: cathode | thermal | anode ----------------
body = "\n".join([
    text("reference", "REF**", 0, -3.0, "F.SilkS"),
    text("value", "LED_UVC_3535", 0, 3.0, "F.Fab"),
    text("user", "${REFERENCE}", 0, 0, "F.Fab"),
    rect("F.Fab", -1.75, -1.75, 1.75, 1.75, 0.1),
    rect("F.CrtYd", -2.25, -2.25, 2.25, 2.25, 0.05),
    f'  (fp_line (start -1.95 -1.95) (end 1.95 -1.95) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (tstamp {u()}))',
    f'  (fp_line (start -1.95 1.95) (end 1.95 1.95) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (tstamp {u()}))',
    f'  (fp_circle (center -2.3 -1.4) (end -2.15 -1.4) (stroke (width 0.3) (type solid)) (fill solid) (layer "F.SilkS") (tstamp {u()}))',
    smd("1", "roundrect", -1.4, 0, 0.7, 2.8),
    smd("3", "roundrect", 0, 0, 1.2, 2.8),
    smd("2", "roundrect", 1.4, 0, 0.7, 2.8),
])
footprint("LED_UVC_3535", "UV-C LED 3.5x3.5mm ceramic, e.g. ams OSRAM SU CULCN1.VC; pad 1 cathode, pad 2 anode, pad 3 thermal (isolated). VERIFY land pattern against datasheet",
          "UVC LED 280nm 3535", body, "LED_UVC_3535.step")

# --- GaN UV photodiode, 3.5 x 2.8 -----------------------------------------
body = "\n".join([
    text("reference", "REF**", 0, -2.6, "F.SilkS"),
    text("value", "GUVA-S12SD", 0, 2.6, "F.Fab"),
    text("user", "${REFERENCE}", 0, 0, "F.Fab"),
    rect("F.Fab", -1.75, -1.4, 1.75, 1.4, 0.1),
    rect("F.CrtYd", -2.4, -1.9, 2.4, 1.9, 0.05),
    f'  (fp_line (start -0.6 -1.6) (end 0.6 -1.6) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (tstamp {u()}))',
    f'  (fp_line (start -0.6 1.6) (end 0.6 1.6) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (tstamp {u()}))',
    f'  (fp_circle (center -2.6 -1.2) (end -2.45 -1.2) (stroke (width 0.3) (type solid)) (fill solid) (layer "F.SilkS") (tstamp {u()}))',
    smd("1", "roundrect", -1.5, 0, 1.0, 2.2),
    smd("2", "roundrect", 1.5, 0, 1.0, 2.2),
])
footprint("GUVA-S12SD", "GaN UV photodiode 3.5x2.8mm SMD (Genicom GUVA-S12SD); pad 1 cathode, pad 2 anode. VERIFY against datasheet",
          "UV photodiode GaN", body, "GUVA-S12SD.step")

# --- Electrode contact pads -------------------------------------------------
body = "\n".join([
    text("reference", "REF**", 0, -2.6, "F.SilkS"),
    text("value", "Pogo_Pads_2P_P6mm", 0, 2.6, "F.Fab"),
    text("user", "E1", -3, 2.2, "F.SilkS"),
    text("user", "E2", 3, 2.2, "F.SilkS"),
    rect("F.CrtYd", -4.75, -1.75, 4.75, 1.75, 0.05),
    f'  (pad "1" smd circle (at -3 0) (size 2.5 2.5) (layers "F.Cu" "F.Mask") (tstamp {u()}))',
    f'  (pad "2" smd circle (at 3 0) (size 2.5 2.5) (layers "F.Cu" "F.Mask") (tstamp {u()}))',
])
footprint("Pogo_Pads_2P_P6mm", "Two 2.5 mm ENIG contact pads, 6 mm pitch, for spring pins to the impedance electrodes (no paste)",
          "pogo pad electrode", body)
print("footprints written to", os.path.abspath(OUT))
