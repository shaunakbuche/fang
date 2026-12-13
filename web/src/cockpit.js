// First-person night flight for the opening. A small point-light renderer on a 2D canvas:
// runway, approach, taxiway, apron and town lights, stars and a horizon that pitches and banks.
// Runway 26L runs along z from 0 (threshold) to -3300, x = 0, 45 m wide. Metres throughout.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// The flight: take off, 500 ft, trouble, a left circuit, land on the same runway. p, x, y, z
export const PATH = [
  [0, 0, 4.5, -10], [.1, 0, 4.5, -1450], [.15, 0, 24, -2250], [.26, 0, 152, -4300],
  [.34, -220, 160, -5650], [.42, -1200, 166, -6450], [.5, -2650, 166, -5800], [.56, -3150, 166, -4250],
  [.64, -3150, 166, -800], [.7, -2700, 168, 1950], [.75, -1300, 170, 3400], [.79, -160, 168, 3350],
  [.84, 0, 92, 1720], [.89, 0, 8, 160], [.915, 0, 4.5, -520], [1, 0, 4.5, -1350]];
export const TOUCHDOWN = .9;
export const track = () => { const T = []; for (let p = 0; p <= 1.0001; p += .004) T.push([spline(p, 1), spline(p, 3)]); return T; };

function spline(p, i) {
  const K = PATH; let k = 0;
  while (k < K.length - 2 && p > K[k + 1][0]) k++;
  const a = K[k], b = K[k + 1], h = b[0] - a[0], t = clamp((p - a[0]) / h, 0, 1);
  const slope = j => { const l = K[Math.max(0, j - 1)], r = K[Math.min(K.length - 1, j + 1)]; return (r[i] - l[i]) / (r[0] - l[0]); };
  const m0 = slope(k), m1 = slope(k + 1), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[i] + (t3 - t2) * h * m1;
}
const pos = p => [spline(p, 1), Math.max(4.5, spline(p, 2)), spline(p, 3)];
const headingAt = p => { const a = pos(Math.max(0, p - .002)), b = pos(Math.min(1, p + .002)); return Math.atan2(b[0] - a[0], -(b[2] - a[2])); };

// colours: r, g, b
const COL = [[255, 246, 222], [255, 176, 72], [120, 160, 255], [60, 230, 120], [255, 70, 60], [255, 214, 120], [200, 220, 255]];
const WHITE = 0, SODIUM = 1, BLUE = 2, GREEN = 3, RED = 4, WARM = 5, COOL = 6;

export class Cockpit {
  constructor(canvas) {                 // canvas = null: flight maths only (the WebGL view draws the world)
    this.c = canvas; this.bank = 0; this.lastKey = '';
    if (canvas) { this.ctx = canvas.getContext('2d', { alpha: false }); this.buildWorld(); }
  }
  buildWorld() {
    const P = [], add = (x, y, z, col, I = 1) => P.push(x, y, z, col, I);
    // runway edge and centreline lights, threshold green, far end red
    for (let z = 0; z >= -3300; z -= 60) { add(-23, .4, z, WHITE, 1.1); add(23, .4, z, WHITE, 1.1); }
    for (let z = -15; z >= -3300; z -= 15) add(0, .2, z, z < -2400 ? (Math.round(z / 30) % 2 ? RED : WHITE) : WHITE, .75);
    // touchdown-zone barrettes in the first 900 m, both directions
    for (let z = -60; z >= -900; z -= 30) for (const x of [-15, -12, -9, 9, 12, 15]) { add(x, .2, z, WHITE, .7); add(x, .2, -3300 - z, WHITE, .7); }
    for (let x = -24; x <= 24; x += 3) { add(x, .3, 2, GREEN, 1.2); add(x, .3, -3302, RED, 1.1); }
    // approach lights (landing direction is -z, so they sit at +z), crossbar at 300 m
    this.strobes = [];
    for (let z = 30; z <= 900; z += 30) { for (let x = -6; x <= 6; x += 3) add(x, .8, z, WHITE, 1.1); this.strobes.push(z); }
    for (let x = -30; x <= 30; x += 3) add(x, .8, 300, WHITE, 1.1);
    // PAPI, left of the touchdown zone
    this.papi = [0, 1, 2, 3].map(i => [-40 - i * 9, .6, -320]);
    // taxiway (blue) and apron floods
    for (let z = 60; z >= -3300; z -= 45) add(185, .3, z, BLUE, .7);
    const r = rng(7);
    for (let n = 0; n < 420; n++) add(320 + r() * 650, 2 + r() * 14, -500 - r() * 2300, r() < .7 ? WARM : WHITE, 1 + r());
    // towns: clusters of street and house lights, plus a few straight roads
    const towns = [[2600, 2800, 1700, 900], [-2400, 3600, 1300, 600], [3800, -2600, 1400, 600], [-4200, -3400, 1200, 500], [1200, -7800, 1500, 600], [-6500, 900, 1800, 700]];
    for (let c = 0; c < 110; c++) {
      let cx, cz;
      do { cx = (r() - .5) * 46000; cz = (r() - .5) * 46000; } while (Math.abs(cx) < 1600 && cz > -4500 && cz < 1500);
      towns.push([cx, cz, 300 + r() * 1300, 40 + Math.floor(r() * 150)]);
    }
    this.towns = towns;
    for (const [cx, cz, rad, n] of towns) {
      for (let k = 0; k < n; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * rad; add(cx + Math.cos(a) * d, 2 + r() * 6, cz + Math.sin(a) * d, r() < .62 ? SODIUM : r() < .8 ? WARM : COOL, .6 + r() * .8); }
    }
    this.roads = [];
    for (let k = 0; k < 18; k++) {
      const x0 = (r() - .5) * 30000, z0 = (r() - .5) * 30000, a = r() * 3.14, len = 6000 + r() * 12000;
      this.roads.push([x0, z0, Math.cos(a), Math.sin(a), len]);
      for (let s = 0; s < len; s += 55) { const x = x0 + Math.cos(a) * s, z = z0 + Math.sin(a) * s; if (Math.abs(x) < 1500 && z > -4300 && z < 1300) continue; add(x, 6, z, SODIUM, .6); }
    }
    this.pts = new Float32Array(P);
    // runway paint, seen only in the landing lights: threshold bars, centreline dashes, aiming points, touchdown zone
    const M = [];
    for (const [z0, dir] of [[0, -1], [-3300, 1]]) {
      for (let i = 0; i < 8; i++) for (const sg of [-1, 1]) { const xa = sg * (3 + i * 2.4); M.push([Math.min(xa, xa + sg * 1.8), Math.max(xa, xa + sg * 1.8), z0 + dir * 6, z0 + dir * 36]); }
      for (const sg of [-1, 1]) M.push([Math.min(sg * 8.5, sg * 14.5), Math.max(sg * 8.5, sg * 14.5), z0 + dir * 400, z0 + dir * 455]);
      for (const zz of [150, 300, 550, 700, 850]) for (const sg of [-1, 1]) for (const k of [0, 1, 2]) { const xa = sg * (6 + k * 2.6); M.push([Math.min(xa, xa + sg * 1.6), Math.max(xa, xa + sg * 1.6), z0 + dir * zz, z0 + dir * (zz + 22)]); }
    }
    for (let z = -60; z > -3240; z -= 50) M.push([-.45, .45, z, z - 30]);
    this.marks = M.map(([x1, x2, za, zb]) => [x1, x2, Math.max(za, zb), Math.min(za, zb)]);
    // stars: directions on the upper sky
    const S = []; for (let k = 0; k < 260; k++) { const az = r() * 6.283, el = Math.asin(.03 + r() * .97); S.push(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az), .3 + r() * .7); }
    this.stars = new Float32Array(S);
    this.buckets = COL.map(() => [0, 1, 2, 3].map(() => ({ n: 0, a: new Float32Array(30000) })));
    // one soft glow sprite per colour, drawn scaled instead of building gradients every frame
    this.halo = COL.map(([R, G, Bl]) => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${R},${G},${Bl},.34)`); g.addColorStop(1, `rgba(${R},${G},${Bl},0)`);
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
    });
  }
  resize(w, h) {
    if (!this.c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.25);
    this.W = w; this.H = h; this.dpr = dpr;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    this.F = Math.min((h * .5) / Math.tan(26 * D2R), (w * .5) / Math.tan(40 * D2R));
    // the captain's seat: on wide screens the view looks out of the left windscreen, beside the centre post
    this.cx = w * .31; this.cy = h * .4; this.lastKey = '';
  }
  // camera state at p: position, heading, pitch, roll (radians)
  state(p, dt) {
    const C = pos(p), a = pos(Math.max(0, p - .002)), b = pos(Math.min(1, p + .002));
    const hd = headingAt(p);
    const horiz = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1e-6;
    const path = Math.atan2(b[1] - a[1], horiz);
    const air = C[1] > 5.2;
    let pitch = path + (air ? (path > .02 ? 7 : 2.5) * D2R : 0);
    pitch += smooth(.095, .13, p) * (1 - smooth(.13, .16, p)) * 10 * D2R;             // rotation
    pitch += smooth(.875, .893, p) * (1 - smooth(.9, .92, p)) * 4 * D2R;              // flare
    // bank from turn rate (left turn = left wing down = negative roll)
    let d1 = headingAt(Math.min(1, p + .01)) - headingAt(Math.max(0, p - .01));
    d1 = Math.atan2(Math.sin(d1), Math.cos(d1));
    const want = air ? clamp(d1 / .02 * .022, -.5, .5) : 0;
    const prev = this.bank;
    this.bank += (want - this.bank) * Math.min(1, (dt || 1) * 6);
    this.bankDelta = this.bank - prev;
    const seat = [C[0] - .6 * Math.cos(hd), C[1], C[2] - .6 * Math.sin(hd)];   // captain sits 0.6 m left of the centreline
    return { C: seat, hd, pitch, roll: this.bank, alt: C[1] - 4.5 };
  }
  render(p, t, s, shake = 0) {
    const { ctx, W, H, F, dpr } = this; if (!W) return;
    const [cxp, cyp, czp] = s.C, ps = Math.sin(s.pitch), pc = Math.cos(s.pitch), hs = Math.sin(s.hd), hc = Math.cos(s.hd);
    const fx = hs * pc, fy = ps, fz = -hc * pc;                       // forward
    const r0x = hc, r0z = hs;                                          // right (level)
    const u0x = -hs * ps, u0y = pc, u0z = hc * ps;                     // up (level)
    const rs = Math.sin(s.roll), rc = Math.cos(s.roll);
    const rx = r0x * rc - u0x * rs, ry = -u0y * rs, rz = r0z * rc - u0z * rs;
    const ux = u0x * rc + r0x * rs, uy = u0y * rc, uz = u0z * rc + r0z * rs;
    const cx = this.cx, cy = this.cy;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sky and ground split by the horizon
    const hp = (vx, vz) => { const dz = vx * fx + vz * fz; return [cx + F * (vx * rx + vz * rz) / dz, cy - F * (vx * ux + vz * uz) / dz]; };
    const [x1, y1] = hp(Math.sin(s.hd - .5), -Math.cos(s.hd - .5)), [x2, y2] = hp(Math.sin(s.hd + .5), -Math.cos(s.hd + .5));
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang);
    let g = ctx.createLinearGradient(0, -H * 1.1, 0, 0);
    g.addColorStop(0, '#02040C'); g.addColorStop(.68, '#0B1438'); g.addColorStop(.93, '#262F5E'); g.addColorStop(1, '#40395F');
    ctx.fillStyle = g; ctx.fillRect(-W * 3, -H * 4, W * 8, H * 4);
    g = ctx.createLinearGradient(0, 0, 0, H * .9);
    g.addColorStop(0, '#2C2745'); g.addColorStop(.04, '#151A35'); g.addColorStop(.3, '#080B1A'); g.addColorStop(1, '#03040A');
    ctx.fillStyle = g; ctx.fillRect(-W * 3, 0, W * 8, H * 4);
    ctx.restore();
    // stars
    ctx.fillStyle = '#FFFFFF';
    const st = this.stars;
    for (let i = 0; i < st.length; i += 4) {
      const dz = st[i] * fx + st[i + 1] * fy + st[i + 2] * fz; if (dz < .05) continue;
      const x = cx + F * (st[i] * rx + st[i + 1] * ry + st[i + 2] * rz) / dz, y = cy - F * (st[i] * ux + st[i + 1] * uy + st[i + 2] * uz) / dz;
      ctx.globalAlpha = st[i + 3] * .8; ctx.fillRect(x, y, 1.3, 1.3);
    }
    ctx.globalAlpha = 1;
    // runway surface, clipped at the near plane
    const corners = [[-22.5, 0], [22.5, 0], [22.5, -3300], [-22.5, -3300]].map(([x, z]) => {
      const dx = x - cxp, dy = -cyp, dz = z - czp;
      return [dx * rx + dy * ry + dz * rz, dx * ux + dy * uy + dz * uz, dx * fx + dy * fy + dz * fz];
    });
    const poly = [], NEAR = 1.5;
    for (let i = 0; i < 4; i++) {
      const A = corners[i], B = corners[(i + 1) % 4];
      if (A[2] >= NEAR) poly.push(A);
      if ((A[2] >= NEAR) !== (B[2] >= NEAR)) { const k = (NEAR - A[2]) / (B[2] - A[2]); poly.push([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, NEAR]); }
    }
    if (poly.length > 2) {
      ctx.beginPath(); poly.forEach(([x, y, z], i) => { const X = cx + F * x / z, Y = cy - F * y / z; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.closePath(); ctx.fillStyle = '#12172E'; ctx.fill();
    }
    // landing lights: on the runway heading, low down, they light the surface and its paint ahead
    const camSpace = (x, y, z) => { const dx = x - cxp, dy = y - cyp, dz = z - czp; return [dx * rx + dy * ry + dz * rz, dx * ux + dy * uy + dz * uz, dx * fx + dy * fy + dz * fz]; };
    const quad = (pts, style) => {
      const cam = pts.map(([x, z]) => camSpace(x, 0, z)), out = [];
      for (let i = 0; i < cam.length; i++) { const A = cam[i], Bq = cam[(i + 1) % cam.length]; if (A[2] >= NEAR) out.push(A); if ((A[2] >= NEAR) !== (Bq[2] >= NEAR)) { const k = (NEAR - A[2]) / (Bq[2] - A[2]); out.push([A[0] + (Bq[0] - A[0]) * k, A[1] + (Bq[1] - A[1]) * k, NEAR]); } }
      if (out.length < 3) return; ctx.beginPath(); out.forEach(([x, y, z], i) => { const X = cx + F * x / z, Y = cy - F * y / z; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); ctx.fillStyle = style; ctx.fill();
    };
    const L = Math.cos(s.hd) > .7 ? clamp(1 - (cyp - 4.5) / 70, 0, 1) : 0;
    if (L > 0) {
      const zn = Math.min(0, czp - 3), zf = Math.max(-3300, czp - 760);
      if (zn > zf) {
        // the beam: dim right under the nose, brightest 40 to 80 m ahead, fading out by 700 m
        const ys = d => { const q = camSpace(0, 0, czp - d); return cy - F * q[1] / Math.max(NEAR, q[2]); };
        const y0 = Math.min(H * 2, ys(3)), y1 = ys(760), span = (y1 - y0) || 1, stop = d => clamp((ys(d) - y0) / span, 0, 1);
        const lg = ctx.createLinearGradient(0, y0, 0, y1);
        [[3, .04], [20, .24], [55, .42], [120, .32], [260, .14], [480, .05], [760, 0]].forEach(([d, a]) => lg.addColorStop(stop(d), `rgba(168,166,172,${(a * L).toFixed(3)})`));
        quad([[-22.5, zn], [22.5, zn], [22.5, zf], [-22.5, zf]], lg);
      }
      for (const [x1, x2, za, zb] of this.marks) {
        const d = czp - (za + zb) / 2; if (d < 8 || d > 780) continue;
        const a = L * clamp((d - 8) / 25, 0, 1) * clamp(1 - (d - 140) / 640, 0, 1) * .85; if (a < .02) continue;
        quad([[x1, za], [x2, za], [x2, zb], [x1, zb]], `rgba(236,233,224,${a.toFixed(3)})`);
      }
    }
    // light pollution over towns: flattened soft glows, added on top of the dark ground
    ctx.globalCompositeOperation = 'lighter';
    for (const [tx, tz, rad] of this.towns) {
      const [x, y, z] = camSpace(tx, 0, tz); if (z < 400) continue;
      const X = cx + F * x / z, Y = cy - F * y / z, rr = F * rad * 1.7 / z; if (X < -rr || X > W + rr || rr < 2) continue;
      const sq = clamp((cyp + 60) / z * 9, .16, .7);
      ctx.globalAlpha = clamp(rad / 1600, .35, 1) * .9; ctx.drawImage(this.halo[SODIUM], X - rr, Y - rr * sq, rr * 2, rr * 2 * sq);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // lights, sorted into colour and brightness buckets, one fill per bucket
    const B = this.buckets; for (const col of B) for (const b of col) b.n = 0;
    const P = this.pts, halos = [];
    const put = (x, y, z, col, I) => {
      const dx = x - cxp, dy = y - cyp, dz = z - czp;
      const zc = dx * fx + dy * fy + dz * fz; if (zc < 2) return;
      const X = cx + F * (dx * rx + dy * ry + dz * rz) / zc; if (X < -20 || X > W + 20) return;
      const Y = cy - F * (dx * ux + dy * uy + dz * uz) / zc; if (Y < -20 || Y > H + 20) return;
      const size = clamp(I * 900 / zc, 1.25, 8);
      const lv = zc < 1500 ? 3 : zc < 5000 ? 2 : zc < 11000 ? 1 : 0;
      const b = B[col][lv]; if (b.n < 29997) { b.a[b.n++] = X; b.a[b.n++] = Y; b.a[b.n++] = size; }
      if (size > 3.6 && halos.length < 400) halos.push(X, Y, size, col);
    };
    for (let i = 0; i < P.length; i += 5) put(P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4]);
    // road traffic: headlights one way, tail lights the other
    for (let k = 0; k < this.roads.length; k++) {
      const [x0, z0, ca, sa, len] = this.roads[k];
      for (let j = 0; j < 10; j++) {
        const dir = j % 2 ? 1 : -1, s0 = ((j * .137 + k * .31 + dir * t * 24 / len) % 1 + 1) % 1 * len;
        const x = x0 + ca * s0 + (dir > 0 ? 3 : -3) * sa, z = z0 + sa * s0 - (dir > 0 ? 3 : -3) * ca;
        if (Math.abs(x) < 1500 && z > -4300 && z < 1300) continue;
        put(x, 1, z, dir > 0 ? WHITE : RED, .5);
      }
    }
    // PAPI: white above its angle, red below (on a 3 degree path: two white, two red)
    const TH = [3.5, 3.17, 2.83, 2.5];
    this.papi.forEach(([x, y, z], i) => {
      const el = Math.atan2(cyp - y, Math.hypot(cxp - x, czp - z)) / D2R;
      put(x, y, z, el > TH[i] ? WHITE : RED, 1.6);
    });
    // the approach "rabbit": strobes racing toward the runway twice a second
    const k = Math.floor(((t * 2) % 1) * this.strobes.length);
    put(0, 1.2, this.strobes[this.strobes.length - 1 - k], WHITE, 3.2);
    const AL = [.5, .7, .9, 1];
    for (let c = 0; c < B.length; c++) {
      const [R, G, Bl] = COL[c];
      for (let lv = 0; lv < 4; lv++) {
        const b = B[c][lv]; if (!b.n) continue;
        ctx.fillStyle = `rgba(${R},${G},${Bl},${AL[lv]})`; ctx.beginPath();
        for (let j = 0; j < b.n; j += 3) { const s2 = b.a[j + 2]; ctx.rect(b.a[j] - s2 / 2, b.a[j + 1] - s2 / 2, s2, s2); }
        ctx.fill();
      }
    }
    // soft halos on the nearest lights
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < halos.length; j += 4) { const rr = halos[j + 2] * 2.6; ctx.drawImage(this.halo[halos[j + 3]], halos[j] - rr, halos[j + 1] - rr, rr * 2, rr * 2); }
    ctx.globalCompositeOperation = 'source-over';
    // haze along the horizon: distant lights sink into it
    ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang);
    const hz = ctx.createLinearGradient(0, -H * .07, 0, H * .05);
    hz.addColorStop(0, 'rgba(70,64,104,0)'); hz.addColorStop(.55, 'rgba(78,70,110,.32)'); hz.addColorStop(1, 'rgba(40,40,70,0)');
    ctx.fillStyle = hz; ctx.fillRect(-W * 3, -H * .07, W * 8, H * .12); ctx.restore();
  }
}
