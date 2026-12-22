# Opening film, final assembly:  python3 post2.py <tag L|P> <out_w> <out_h>
#   outside view (three.js bake, real map lights)  +  round glow  +  path-traced cockpit plate
#   +  the live displays warped onto its screens  +  warning lights  +  grade, vignette, grain.
# All uint8 OpenCV; wide blurs at quarter size.
import glob, json, os, sys
import cv2
import numpy as np

TAG, OW, OH = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
SRC = sorted(glob.glob(f'/home/claude/bakeframes/{TAG}/f[0-9]*.jpg'))
OUT = f'/home/claude/bakepost/{TAG}'
os.makedirs(OUT, exist_ok=True)
plate = cv2.imread(f'/home/claude/bl/out/plate{TAG}.png', cv2.IMREAD_UNCHANGED)
meta = json.load(open(f'/home/claude/bl/out/plate{TAG}.json'))
H, W = plate.shape[:2]
ONLY = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else None

alpha = plate[:, :, 3]
inv3 = cv2.merge([255 - alpha] * 3)
plate_pm = cv2.multiply(plate[:, :, :3], cv2.merge([alpha] * 3), scale=1 / 255)       # premultiplied cockpit

# ---- displays: one homography per screen, from its square in the atlas to its quad in the frame
DU = {'pfd': 0, 'nd': 1, 'ewd': 2, 'nd2': 1, 'pfd2': 0}
screens = []
for name, quad in meta['screens'].items():
    q = np.float32(quad)
    x0, y0 = np.floor(q.min(0)).astype(int) - 6; x1, y1 = np.ceil(q.max(0)).astype(int) + 6
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if x1 - x0 < 8 or y1 - y0 < 8: continue
    src = np.float32([[0, 0], [466, 0], [466, 466], [0, 466]])
    M = cv2.getPerspectiveTransform(src, q - np.float32([x0, y0]))
    size = (int(x1 - x0), int(y1 - y0))
    m = cv2.warpPerspective(np.full((466, 466), 255, np.uint8), M, size)
    m = cv2.GaussianBlur(m, (0, 0), 1.6)
    screens.append((DU[name], M, size, (x0, y0, x1, y1), cv2.merge([m] * 3), cv2.merge([255 - m] * 3)))

def lamp(key, colour, lit):
    quads = [np.float32(meta['marks'][k]) for k in (key + 'L', key + 'R') if k in meta['marks']]
    layer = np.zeros((H, W, 3), np.uint8)
    tex = cv2.imread('/home/claude/bl/tex/' + lit)                       # the lit legend, drawn on the button
    th, tw = tex.shape[:2]
    for q in quads:
        if q[:, 0].max() < 0 or q[:, 0].min() > W: continue
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [tw, 0], [tw, th], [0, th]]), q)
        layer = cv2.add(layer, cv2.warpPerspective(tex, M, (W, H), flags=cv2.INTER_AREA))
    core = cv2.GaussianBlur(layer, (0, 0), 1.2)
    small = cv2.resize(layer, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    glow = cv2.resize(cv2.GaussianBlur(small, (0, 0), 7), (W, H), interpolation=cv2.INTER_LINEAR)
    return cv2.add(core, cv2.multiply(glow, (1.6, 1.6, 1.6, 0)))
WARN, CAUT = lamp('warn', (40, 40, 255), 'warn_lit.png'), lamp('caut', (30, 150, 255), 'caut_lit.png')

# ---- grade
yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32)
r = np.hypot((xx - OW / 2) / (OW / 2), (yy - OH / 2) / (OH / 2)) / np.sqrt(2)
vig = (255 * (1 - 0.2 * np.clip(r, 0, 1) ** 2.2)).astype(np.uint8); vig3 = cv2.merge([vig] * 3)
x = np.arange(256, dtype=np.float32)
lift = 5.0 * np.exp(-x / 60.0)
lut = np.stack([np.clip(x * 1.02 + lift + 2.0 * np.exp(-x / 90.0), 0, 255), np.clip(x + lift, 0, 255), np.clip(x * 0.99 + lift * 0.8 + 4.0 * (x / 255.0) ** 2, 0, 255)], -1).astype(np.uint8).reshape(1, 256, 3)
rng = np.random.default_rng(7)
N = len(SRC)

for i, f in enumerate(SRC):
    if ONLY and i not in ONLY: continue
    img = cv2.imread(f)
    if img.shape[:2] != (H, W): img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    # the purple of the bake's sky is a touch theatrical: pull the reds down in the shadows
    img = cv2.LUT(img, np.stack([x, x, np.where(x < 110, x * 0.86, x * 0.86 + (x - 110) * 0.14 * 255 / 145)], -1).clip(0, 255).astype(np.uint8).reshape(1, 256, 3))
    img = cv2.LUT(img, (255 * (x / 255) ** 1.12).astype(np.uint8))                     # a darker night
    # round glow around every light: tight, medium and wide
    tight = cv2.GaussianBlur(cv2.subtract(img, (150, 150, 150, 0)), (0, 0), 2.2)
    q = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    br = cv2.subtract(q, (110, 110, 110, 0))
    wide = cv2.addWeighted(cv2.GaussianBlur(br, (0, 0), 3.5), 0.9, cv2.GaussianBlur(br, (0, 0), 14), 0.9, 0)
    wide = cv2.multiply(wide, (0.75, 0.86, 1.0, 0))                                    # warm
    img = cv2.add(cv2.add(img, cv2.multiply(tight, (0.9, 0.9, 0.9, 0))), cv2.resize(wide, (W, H), interpolation=cv2.INTER_LINEAR))
    # cockpit over the world
    img = cv2.add(cv2.multiply(img, inv3, scale=1 / 255), plate_pm)
    # live displays on the screens
    atlas = cv2.imread(f.replace('/f', '/d'))
    for du, M, size, (x0, y0, x1, y1), m3, im3 in screens:
        tile = atlas[23:489, du * 526 + 23:du * 526 + 489]
        w = cv2.GaussianBlur(cv2.warpPerspective(tile, M, size, flags=cv2.INTER_AREA), (0, 0), 0.9)
        roi = img[y0:y1, x0:x1]
        img[y0:y1, x0:x1] = cv2.add(cv2.multiply(roi, im3, scale=1 / 255), cv2.multiply(w, m3, scale=1 / 255))
    p = i / (N - 1)
    if 0.25 < p < 0.6:
        img = cv2.add(img, WARN)
        img = cv2.add(img, CAUT)
    elif 0.6 <= p < 0.9:
        img = cv2.add(img, CAUT)
    # screen and lamp glare: a soft veil from the brightest parts of the cockpit
    q = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    veil = cv2.GaussianBlur(cv2.subtract(q, (190, 190, 190, 0)), (0, 0), 5)
    img = cv2.add(img, cv2.resize(veil, (W, H), interpolation=cv2.INTER_LINEAR))
    if (W, H) != (OW, OH): img = cv2.resize(img, (OW, OH), interpolation=cv2.INTER_AREA)
    img = cv2.LUT(img, lut)
    img = cv2.multiply(img, vig3, scale=1 / 255)
    n = rng.integers(0, 256, (OH // 2, OW // 2), dtype=np.uint8)
    n = cv2.resize(cv2.GaussianBlur(n, (3, 3), 0), (OW, OH), interpolation=cv2.INTER_LINEAR)
    img = cv2.addWeighted(img, 1.0, cv2.merge([n, n, n]), 0.04, -5.1)
    cv2.imwrite(f'{OUT}/p{i:04d}.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 93])
print('post done', TAG, N)
