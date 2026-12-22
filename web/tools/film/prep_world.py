# OpenStreetMap -> the night world around Gatwick for the opening film.
# Map data (c) OpenStreetMap contributors, ODbL. Output is in the scene's frame: metres, runway 26L from
# z = 0 (its eastern threshold) to z = -3300, +x to the north of the runway, -z along the take-off run.
import json, glob, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

random.seed(26); rs = np.random.default_rng(26)
q3 = json.load(open('q3.json'))['elements']
rws = [e for e in q3 if e['type'] == 'way' and e['id'] in (2799094, 515172852, 515172850)]     # 08R/26L is mapped in three pieces
ends = [p for e in rws for p in (e['geometry'][0], e['geometry'][-1])]
east, west = max(ends, key=lambda p: p['lon']), min(ends, key=lambda p: p['lon'])
rw = rws[0]; print('runway pieces', len(rws), [len(e['geometry']) for e in rws])
LAT0, LON0 = east['lat'], east['lon']
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110540
en = lambda p: ((p['lon'] - LON0) * KX, (p['lat'] - LAT0) * KY)
we, wn = en(west); L = math.hypot(we, wn); wx, wy = we / L, wn / L
nx, ny = wy, -wx
if ny < 0: nx, ny = -nx, -ny
def sc(p):
    e, n = en(p); return (e * nx + n * ny, -(e * wx + n * wy))      # (x north of the runway, z)
print('runway length', round(L), 'heading west vector', round(wx, 3), round(wy, 3), 'refs', rw['tags'].get('ref'))

ways = {}
for f in sorted(glob.glob('t_*.json')):
    for e in json.load(open(f))['elements']:
        if e['type'] == 'way' and 'geometry' in e: ways[e['id']] = e
print('ways', len(ways))

# ---- built-up mask and ground maps: 40 km square centred on the field, 4096 px
GEXT, N = 40000.0, 4096
CX, CZ = 200.0, -1650.0
px = lambda x, z: (((x - CX) / GEXT + 0.5) * N, ((z - CZ) / GEXT + 0.5) * N)     # image u along x, v along z
def poly(e): return [px(*sc(p)) for p in e['geometry']]
built = Image.new('L', (N, N), 0); dB = ImageDraw.Draw(built)
kind = Image.new('L', (N, N), 0); dK = ImageDraw.Draw(kind)          # 1 residential, 2 work, 3 wood, 4 water
areas = {'residential': [], 'work': []}
for e in ways.values():
    t = e.get('tags', {}); lu = t.get('landuse'); nat = t.get('natural')
    if len(e['geometry']) < 4: continue
    if lu in ('residential', 'industrial', 'commercial', 'retail'):
        P = poly(e); dB.polygon(P, fill=255); dK.polygon(P, fill=1 if lu == 'residential' else 2)
        areas['residential' if lu == 'residential' else 'work'].append([sc(p) for p in e['geometry']])
    elif lu == 'forest' or nat == 'wood': dK.polygon(poly(e), fill=3)
    elif nat == 'water': dK.polygon(poly(e), fill=4)
builtA = np.asarray(built)
def in_built(x, z):
    u, v = px(x, z); u, v = int(u), int(v)
    return 0 <= u < N and 0 <= v < N and builtA[v, u] > 0

LIGHTS = {k: [] for k in ('sod', 'led', 'warm', 'cool', 'green', 'blue', 'amber', 'mast')}
emis = Image.new('RGB', (N, N), (0, 0, 0)); dE = ImageDraw.Draw(emis)
cars = []
def near_runway(x, z): return abs(x) < 70 and -3500 < z < 1000
def along(pts, step, start=None):
    d = step * random.random() if start is None else start
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        seg = math.hypot(x1 - x0, z1 - z0)
        if seg < 1e-6: continue
        ux, uz = (x1 - x0) / seg, (z1 - z0) / seg
        while d < seg:
            yield x0 + ux * d, z0 + uz * d, ux, uz
            d += step
        d -= seg
nl = 0
for e in ways.values():
    t = e.get('tags', {}); hw = t.get('highway')
    if not hw: continue
    pts = [sc(p) for p in e['geometry']]; lit = t.get('lit')
    major = hw in ('motorway', 'motorway_link', 'trunk', 'trunk_link')
    mid = hw in ('primary', 'primary_link', 'secondary', 'tertiary')
    mx, mz = pts[len(pts) // 2]
    inb = in_built(mx, mz) or in_built(*pts[0]) or in_built(*pts[-1])
    airport = abs(mx - 600) < 2500 and -5500 < mz < 2500
    want = lit == 'yes' or (lit != 'no' and (inb or (major and airport)) and (not major or lit is None and (inb or airport)))
    if hw in ('unclassified',) and not inb: want = lit == 'yes'
    if major or mid:
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            seg = math.hypot(x1 - x0, z1 - z0)
            if seg > 60 and abs(x0) < 22000 and abs(z0) < 22000: cars.append([round(x0), round(z0), round((x1 - x0) / seg, 3), round((z1 - z0) / seg, 3), round(seg), 2 if major else 1])
    if not want: continue
    col = 'sod' if random.random() < (0.5 if major else 0.42) else 'led'
    step = 42 if major else 36 if mid else 31
    side = 9 if major else 5 if mid else 3.5
    k = 0
    for x, z, ux, uz in along(pts, step):
        if near_runway(x, z): continue
        s = side if (major or k % 2 == 0) else -side
        LIGHTS[col] += [round(x - uz * s + random.uniform(-1, 1)), round(z + ux * s + random.uniform(-1, 1))]; nl += 1
        if major: LIGHTS[col] += [round(x + uz * s), round(z - ux * s)]
        k += 1
    w = 3 if major else 2 if mid else 1
    c = (255, 150, 70) if col == 'sod' else (215, 215, 235)
    dE.line([px(*p) for p in pts], fill=tuple(int(v * (0.55 if w > 1 else 0.38)) for v in c), width=w)
print('street lights', nl, 'car segments', len(cars))

def scatter(polys, per_m2, key, jitter=None):
    n = 0
    for P in polys:
        xs = [p[0] for p in P]; zs = [p[1] for p in P]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        m = int((x1 - x0) * (z1 - z0) * per_m2)
        if m <= 0: continue
        # rejection against the rasterised mask is good enough at this scale
        for _ in range(m):
            x, z = random.uniform(x0, x1), random.uniform(z0, z1)
            if in_built(x, z) and not near_runway(x, z):
                LIGHTS[key if not callable(key) else key()] += [round(x), round(z)]; n += 1
    return n
print('house lights', scatter(areas['residential'], 1 / 9000, 'warm'))
print('work lights', scatter(areas['work'], 1 / 2600, lambda: random.choice(['cool', 'led', 'led', 'sod', 'warm'])))
for P in areas['work']: dE.polygon([px(*p) for p in P], fill=(18, 16, 14))

# ---- the airport itself (q3): taxiway centrelines, aprons, stands, car parks, buildings
aprons, boxes, npark = [], [], 0
for e in q3:
    t = e.get('tags', {}); aw = t.get('aeroway')
    if e['type'] == 'node':
        if aw in ('parking_position', 'gate'):
            x, z = sc(e); LIGHTS['cool'] += [round(x), round(z)]
        continue
    if 'geometry' not in e: continue
    pts = [sc(p) for p in e['geometry']]
    if aw in ('taxiway', 'taxilane'):
        for x, z, ux, uz in along(pts, 22):
            if not near_runway(x, z): LIGHTS['green'] += [round(x, 1), round(z, 1)]
    elif aw == 'apron' and len(pts) > 3:
        aprons.append(pts); dE.polygon([px(*p) for p in pts], fill=(74, 66, 54))
        for x, z, ux, uz in along(pts + pts[:1], 75): LIGHTS['mast'] += [round(x), round(z)]
    elif aw == 'holding_position':
        for x, z, ux, uz in along(pts, 3): LIGHTS['amber'] += [round(x, 1), round(z, 1)]
    elif t.get('amenity') == 'parking' and len(pts) > 3:
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        if (max(xs) - min(xs)) * (max(zs) - min(zs)) < 2500: continue
        P = [px(*p) for p in pts]; dE.polygon(P, fill=(30, 29, 27))
        m = Image.new('L', (N, N), 0)   # cheap point-in-polygon through a tiny local mask
        u0, v0, u1, v1 = int(min(p[0] for p in P)), int(min(p[1] for p in P)), int(max(p[0] for p in P)) + 1, int(max(p[1] for p in P)) + 1
        loc = Image.new('L', (max(1, u1 - u0), max(1, v1 - v0)), 0); ImageDraw.Draw(loc).polygon([(p[0] - u0, p[1] - v0) for p in P], fill=255); la = np.asarray(loc)
        x = min(xs)
        while x < max(xs):
            z = min(zs)
            while z < max(zs):
                u, v = px(x, z); iu, iv = int(u) - u0, int(v) - v0
                if 0 <= iu < la.shape[1] and 0 <= iv < la.shape[0] and la[iv, iu]:
                    LIGHTS['led'] += [round(x), round(z)]; npark += 1
                z += 34
            x += 34
    elif 'building' in t and len(pts) > 3:
        xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        w, d = max(xs) - min(xs), max(zs) - min(zs)
        cxm, czm = (max(xs) + min(xs)) / 2, (max(zs) + min(zs)) / 2
        if w * d > 1800 and abs(cxm - 700) < 1900 and -4300 < czm < 1300 and not near_runway(cxm, czm):
            boxes.append([round(cxm), round(czm), round(w * 0.8), round(d * 0.8), 26 if aw == 'terminal' else random.choice([9, 12, 16])])
print('aprons', len(aprons), 'boxes', len(boxes), 'car park lights', npark, {k: len(v) // 2 for k, v in LIGHTS.items()})

# ---- ground maps
ka = np.asarray(kind)
noise = lambda s, amp: np.asarray(Image.fromarray(rs.integers(0, 256, (N // s, N // s), dtype=np.uint8)).resize((N, N), Image.BICUBIC), dtype=np.float32) / 255 * amp
field = 20 + noise(48, 16) + noise(12, 8) + noise(3, 5)                       # patchwork of fields, in grey
alb = np.stack([field * 0.92, field * 1.0, field * 0.82], -1)
alb[ka == 1] = alb[ka == 1] * 0.55 + np.array([22, 22, 24]); alb[ka == 2] = alb[ka == 2] * 0.4 + np.array([30, 30, 32])
alb[ka == 3] *= 0.45; alb[ka == 4] = np.array([6, 9, 14])
albI = Image.fromarray(np.clip(alb, 0, 255).astype(np.uint8)); dA = ImageDraw.Draw(albI)
for e in ways.values():      # roads show faintly even where unlit
    hw = e.get('tags', {}).get('highway')
    if hw: dA.line([px(*sc(p)) for p in e['geometry']], fill=(44, 44, 46), width=2 if hw in ('motorway', 'trunk', 'primary') else 1)
for P in aprons: dA.polygon([px(*p) for p in P], fill=(52, 52, 54))
albI.filter(ImageFilter.GaussianBlur(0.6)).save('/home/claude/bakeout/ground_albedo.jpg', quality=88)
e1 = emis.filter(ImageFilter.GaussianBlur(1.6)); e2 = emis.filter(ImageFilter.GaussianBlur(14))
em = np.clip(np.asarray(e1, dtype=np.float32) * 1.0 + np.asarray(e2, dtype=np.float32) * 0.45, 0, 255).astype(np.uint8)
Image.fromarray(em).save('/home/claude/bakeout/ground_emis.jpg', quality=88)
random.shuffle(cars)
# coarse "towns" for the glow on the ground beyond the detailed map and under the clouds: 1.5 km cells of lights
cell = {}
for k in ('sod', 'led', 'warm', 'cool'):
    v = LIGHTS[k]
    for i in range(0, len(v), 2): c = (round(v[i] / 1500), round(v[i + 1] / 1500)); cell[c] = cell.get(c, 0) + 1
towns = [{'x': c[0] * 1500, 'z': c[1] * 1500, 'r': 1300, 'd': round(min(1.0, n / 420), 2)} for c, n in cell.items() if n > 60]
print('glow cells', len(towns))
json.dump({'ext': GEXT, 'cx': CX, 'cz': CZ, 'lights': LIGHTS, 'cars': cars[:9000], 'boxes': boxes, 'towns': towns, 'runway_len': round(L)}, open('/home/claude/bakeout/world.json', 'w'), separators=(',', ':'))
Image.fromarray(em).resize((512, 512)).save('/tmp/emis_preview.jpg', quality=80)
print('done')
