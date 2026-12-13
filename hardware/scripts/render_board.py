"""Photoreal-ish top/bottom renders of the FANG board from KiCad's own layer exports.
Composites per-layer black-and-white SVG exports (copper, mask, silk, edge) into one image:
matte black solder mask, copper visible under the mask, ENIG gold on exposed pads, white silkscreen.
usage: python3 render_board.py <layer_png_dir> <out_dir>
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
STYLE = sys.argv[3] if len(sys.argv) > 3 else "black"
MASK, CU = {"black": ([0.075, 0.085, 0.08], [0.13, 0.16, 0.145]), "green": ([0.06, 0.42, 0.25], [0.12, 0.55, 0.33])}[STYLE]
SUFFIX = "" if STYLE == "black" else "-" + STYLE


def load(name):
    return np.asarray(Image.open(os.path.join(src, name + ".png")).convert("L"), dtype=np.float32) / 255.0


edge = load("Edge.Cuts")
ys, xs = np.where(edge < 0.5)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, ((x1 - x0) + (y1 - y0)) / 4
S = int(2 * r) + 8
ox, oy = int(cx - S / 2), int(cy - S / 2)

for side in ("F", "B"):
    cu = 1 - load(f"{side}.Cu")[oy:oy + S, ox:ox + S]
    mask_open = 1 - load(f"{side}.Mask")[oy:oy + S, ox:ox + S]
    silk = 1 - load(f"{side}.SilkS")[oy:oy + S, ox:ox + S]
    e = 1 - load("Edge.Cuts")[oy:oy + S, ox:ox + S]
    # remove the edge circle stroke that every layer export carries
    for a in (cu, mask_open, silk):
        a -= e; np.clip(a, 0, 1, out=a)
    yy, xx = np.mgrid[0:S, 0:S]
    inside = ((xx - S / 2) ** 2 + (yy - S / 2) ** 2) <= (r - 1) ** 2
    img = np.zeros((S, S, 4), np.float32)
    mask_col = np.array(MASK)
    cu_under = np.array(CU)
    gold = np.array([0.80, 0.64, 0.33])
    silk_col = np.array([0.90, 0.93, 0.90])
    rgb = np.ones((S, S, 3)) * mask_col
    rgb = rgb * (1 - cu[..., None]) + cu_under * cu[..., None]
    pads = np.clip(cu * mask_open, 0, 1)
    # subtle bevel on pads
    pb = np.asarray(Image.fromarray((pads * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    rgb = rgb * (1 - pads[..., None]) + (gold[None, None, :] * (0.85 + 0.15 * pb)[..., None]) * pads[..., None]
    silk_vis = np.clip(silk * (1 - mask_open), 0, 1)
    rgb = rgb * (1 - silk_vis[..., None]) + silk_col * silk_vis[..., None]
    img[..., :3] = rgb
    img[..., 3] = inside.astype(np.float32)
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA")
    name = "top" if side == "F" else "bottom"
    if side == "B":
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save(os.path.join(out, f"fang-pcb-{name}{SUFFIX}.png"))
    im.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, f"fang-pcb-{name}{SUFFIX}-1k.png"))
    print("wrote", name, im.size)
