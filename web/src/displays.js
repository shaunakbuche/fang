// Airbus-style cockpit displays for the opening, drawn live on one canvas:
// PFD (attitude, speed and altitude tapes, heading, mode row), ND (arc compass with the flown track)
// and E/WD (engine N1 dials and ECAM alerts). Values are illustrative, driven by the scroll position.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const GREEN = '#3BE37A', WHITE = '#F2F2EE', AMBER = '#FFA024', RED = '#FF3B30', CYAN = '#3FD6F0', YELLOW = '#FFE14A', GREY = '#3D4048';
const lerpK = (keys, p) => { if (p <= keys[0][0]) return keys[0][1]; for (let k = 1; k < keys.length; k++) if (p <= keys[k][0]) { const [a, b] = [keys[k - 1], keys[k]]; return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]); } return keys[keys.length - 1][1]; };
export const SPEED = [[0, 0], [.1, 138], [.13, 150], [.26, 162], [.45, 166], [.55, 182], [.75, 172], [.82, 146], [.89, 136], [.95, 80], [1, 40]];

export class Displays {
  constructor(canvas, track) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.track = track; }
  resize(w, h, n) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = w; this.h = h; this.n = n; this.dpr = dpr;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    this.S = Math.min(h, (w - (n - 1) * 14) / n); this.gap = n > 1 ? (w - n * this.S) / (n - 1) : 0;
  }
  du(i, fn) {   // one display unit with its bezel
    const { ctx, S } = this, x = i * (S + this.gap), y = (this.h - S) / 2;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#16181D'; ctx.beginPath(); ctx.roundRect(0, 0, S, S, S * .05); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(S * .045, S * .045, S * .91, S * .91, S * .02); ctx.fill();
    ctx.beginPath(); ctx.rect(S * .045, S * .045, S * .91, S * .91); ctx.clip();
    fn(S * .045, S * .045, S * .91);
    // faint glass reflection
    const g = ctx.createLinearGradient(0, 0, S, S); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(.35, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    ctx.restore();
  }
  render(p, t, s) {
    const { ctx, dpr, n } = this; if (!(this.S > 0)) return;   // hidden panel (reduced motion): nothing to draw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, this.w, this.h);
    const v = { p, t, pitch: s.pitch, roll: s.roll, alt: Math.max(0, s.alt * 3.281), hd: ((257 + s.hd / D2R) % 360 + 360) % 360, spd: lerpK(SPEED, p), pos: s.C, head: s.hd };
    const order = n >= 3 ? ['pfd', 'nd', 'ewd'] : ['pfd', 'ewd'];
    order.forEach((k, i) => this.du(i, (x, y, w) => this[k](x, y, w, v)));
    if (n >= 5) {   // the first officer's ND and PFD show the same picture: copy them across
      const S = this.S, st = S + this.gap, y = (this.h - S) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const [from, to] of [[1, 3], [0, 4]]) ctx.drawImage(this.c, from * st * dpr, y * dpr, S * dpr, S * dpr, to * st * dpr, y * dpr, S * dpr, S * dpr);
    }
  }
  text(str, x, y, size, col, align = 'center', weight = 600) { const c = this.ctx; c.font = `${weight} ${size}px "Atkinson Hyperlegible Next", system-ui, sans-serif`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(str, x, y); }
  pfd(x0, y0, W, v) {
    const c = this.ctx, fs = Math.max(8, W * .062);
    // mode row (FMA)
    const fma = v.p < .15 ? ['MAN TOGA', 'SRS', 'RWY'] : v.p < .25 ? ['THR CLB', 'SRS', 'NAV'] : v.p < .5 ? ['MAN TOGA', 'SRS', 'HDG'] : v.p < .78 ? ['SPEED', 'ALT', 'HDG'] : v.p < .9 ? ['SPEED', 'G/S', 'LOC'] : ['', '', ''];
    c.strokeStyle = '#555'; c.lineWidth = 1;
    for (let k = 1; k < 3; k++) { c.beginPath(); c.moveTo(x0 + W * k / 3, y0 + 2); c.lineTo(x0 + W * k / 3, y0 + W * .1); c.stroke(); }
    fma.forEach((m, k) => this.text(m, x0 + W * (k + .5) / 3, y0 + W * .055, fs * .9, k === 0 && m.startsWith('MAN') ? WHITE : GREEN));
    // attitude
    const ax = x0 + W * .2, ay = y0 + W * .14, aw = W * .6, ah = W * .62, cx = ax + aw / 2, cy = ay + ah / 2, ppd = W * .012;
    c.save(); c.beginPath(); c.roundRect(ax, ay, aw, ah, W * .04); c.clip();
    c.translate(cx, cy); c.rotate(-v.roll); c.translate(0, v.pitch / D2R * ppd);
    c.fillStyle = '#2B7BD3'; c.fillRect(-W, -W * 2, W * 2, W * 2);
    c.fillStyle = '#8B5A2B'; c.fillRect(-W, 0, W * 2, W * 2);
    c.strokeStyle = WHITE; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-W, 0); c.lineTo(W, 0); c.stroke();
    c.lineWidth = 1;
    for (let d = -20; d <= 20; d += 2.5) {
      if (!d) continue; const yy = -d * ppd, len = d % 10 === 0 ? aw * .32 : d % 5 === 0 ? aw * .18 : aw * .08;
      c.beginPath(); c.moveTo(-len / 2, yy); c.lineTo(len / 2, yy); c.stroke();
      if (d % 10 === 0) { this.text(String(Math.abs(d)), -len / 2 - fs * .9, yy, fs * .8, WHITE); this.text(String(Math.abs(d)), len / 2 + fs * .9, yy, fs * .8, WHITE); }
    }
    c.restore();
    // roll scale and pointer
    c.save(); c.translate(cx, cy); c.strokeStyle = WHITE; c.lineWidth = 1.2; const R = ah * .46;
    c.beginPath(); c.arc(0, 0, R, (-90 - 45) * D2R, (-90 + 45) * D2R); c.stroke();
    for (const a of [-45, -30, -20, -10, 10, 20, 30, 45]) { const r = a * D2R - Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(r) * R, Math.sin(r) * R); c.lineTo(Math.cos(r) * (R + (Math.abs(a) % 30 === 0 ? 7 : 4)), Math.sin(r) * (R + (Math.abs(a) % 30 === 0 ? 7 : 4))); c.stroke(); }
    c.fillStyle = YELLOW; c.beginPath(); c.moveTo(0, -R); c.lineTo(-5, -R - 7); c.lineTo(5, -R - 7); c.closePath(); c.fill();
    c.rotate(-v.roll); c.fillStyle = Math.abs(v.roll) > 33 * D2R ? AMBER : YELLOW; c.beginPath(); c.moveTo(0, -R + 1); c.lineTo(-5, -R + 9); c.lineTo(5, -R + 9); c.closePath(); c.fill();
    c.restore();
    // aircraft symbol
    c.save(); c.translate(cx, cy); c.fillStyle = YELLOW; c.strokeStyle = '#000'; c.lineWidth = 1.2;
    for (const sgn of [-1, 1]) { c.beginPath(); c.rect(sgn > 0 ? aw * .12 : -aw * .34, -2.5, aw * .22, 5); c.rect(sgn > 0 ? aw * .12 : -aw * .14, -2.5, 5, 10); c.fill(); c.stroke(); }
    c.fillRect(-3, -3, 6, 6); c.strokeRect(-3, -3, 6, 6); c.restore();
    // speed tape
    const sx = x0 + W * .02, sw = W * .15, kt = ah / 90;
    c.save(); c.beginPath(); c.rect(sx, ay, sw, ah); c.clip(); c.fillStyle = GREY; c.fillRect(sx, ay, sw, ah);
    c.strokeStyle = WHITE; c.lineWidth = 1;
    for (let k = Math.floor((v.spd - 50) / 10) * 10; k <= v.spd + 50; k += 10) {
      if (k < 30) continue; const yy = cy - (k - v.spd) * kt;
      c.beginPath(); c.moveTo(sx + sw - 6, yy); c.lineTo(sx + sw, yy); c.stroke();
      if (k % 20 === 0) this.text(String(k), sx + sw * .45, yy, fs, WHITE);
    }
    c.restore();
    c.fillStyle = YELLOW; c.fillRect(sx, cy - 1, sw + 6, 2.4);
    // altitude tape
    const tx = x0 + W * .83, tw = W * .15, fp = ah / 1100;
    c.save(); c.beginPath(); c.rect(tx, ay, tw, ah); c.clip(); c.fillStyle = GREY; c.fillRect(tx, ay, tw, ah);
    const gy = cy + v.alt * fp; if (gy < ay + ah) { c.fillStyle = '#7A2E1D'; c.fillRect(tx, gy, tw, ah); }
    c.strokeStyle = WHITE;
    for (let k = Math.floor((v.alt - 600) / 100) * 100; k <= v.alt + 600; k += 100) {
      const yy = cy - (k - v.alt) * fp; c.beginPath(); c.moveTo(tx, yy); c.lineTo(tx + 6, yy); c.stroke();
      if (k % 500 === 0 && k >= 0) this.text(String(k / 100).padStart(3, '0'), tx + tw * .55, yy, fs * .9, WHITE);
    }
    c.restore();
    c.fillStyle = '#000'; c.strokeStyle = YELLOW; c.lineWidth = 1.5; c.beginPath(); c.rect(tx - 2, cy - fs * .85, tw + 2, fs * 1.7); c.fill(); c.stroke();
    this.text(String(Math.round(v.alt / 10) * 10), tx + tw * .5, cy, fs * 1.05, GREEN, 'center', 700);
    // heading tape
    const hy = y0 + W * .83, hh = W * .12, dpx = aw / 30;
    c.save(); c.beginPath(); c.rect(ax, hy, aw, hh); c.clip(); c.fillStyle = GREY; c.fillRect(ax, hy, aw, hh);
    c.strokeStyle = WHITE;
    for (let k = Math.floor(v.hd / 5) * 5 - 20; k <= v.hd + 20; k += 5) {
      const xx = cx + (k - v.hd) * dpx; c.beginPath(); c.moveTo(xx, hy); c.lineTo(xx, hy + (k % 10 === 0 ? 7 : 4)); c.stroke();
      if (k % 10 === 0) this.text(String(((k % 360) + 360) % 360 / 10 | 0), xx, hy + hh * .62, fs * .95, WHITE);
    }
    c.restore();
    c.fillStyle = YELLOW; c.fillRect(cx - 1, hy - 3, 2.4, hh * .55);
    // speed readout under the tape
    this.text(`${Math.round(v.spd)} KT`, sx + sw / 2, hy + hh * .5, fs * .85, CYAN);
  }
  nd(x0, y0, W, v) {
    const c = this.ctx, fs = Math.max(8, W * .06), ox = x0 + W / 2, oy = y0 + W * .84, R = W * .7, mPerPx = 9260 / R;
    // flown track (green) and runway (white), rotated to the aircraft's heading
    c.save(); c.beginPath(); c.arc(ox, oy, R, Math.PI, 0); c.lineTo(x0 + W, y0 + W); c.lineTo(x0, y0 + W); c.closePath(); c.clip();
    c.translate(ox, oy); c.rotate(-v.head);
    const [px, , pz] = v.pos, P = (wx, wz) => [(wx - px) / mPerPx, (wz - pz) / mPerPx];
    c.strokeStyle = WHITE; c.lineWidth = 3; c.beginPath(); let [a1, b1] = P(0, 0), [a2, b2] = P(0, -3300); c.moveTo(a1, b1); c.lineTo(a2, b2); c.stroke();
    c.strokeStyle = GREEN; c.lineWidth = 1.4; c.beginPath();
    this.track.forEach(([wx, wz], i) => { const [a, b] = P(wx, wz); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke();
    c.restore();
    // compass arc
    c.strokeStyle = WHITE; c.lineWidth = 1.3; c.beginPath(); c.arc(ox, oy, R, (-90 - 50) * D2R, (-90 + 50) * D2R); c.stroke();
    c.setLineDash([3, 4]); c.beginPath(); c.arc(ox, oy, R / 2, (-90 - 50) * D2R, (-90 + 50) * D2R); c.stroke(); c.setLineDash([]);
    for (let k = Math.ceil((v.hd - 50) / 5) * 5; k <= v.hd + 50; k += 5) {
      const a = (k - v.hd - 90) * D2R, l = k % 10 === 0 ? 8 : 4;
      c.beginPath(); c.moveTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); c.lineTo(ox + Math.cos(a) * (R - l), oy + Math.sin(a) * (R - l)); c.stroke();
      if (k % 30 === 0) this.text(String(((k % 360) + 360) % 360 / 10 | 0), ox + Math.cos(a) * (R - fs * 1.6), oy + Math.sin(a) * (R - fs * 1.6), fs, WHITE);
    }
    c.fillStyle = YELLOW; c.fillRect(ox - 1.2, oy - R - 10, 2.4, 12);
    // aircraft
    c.strokeStyle = YELLOW; c.lineWidth = 2.2; c.beginPath(); c.moveTo(ox, oy - 12); c.lineTo(ox, oy + 6); c.moveTo(ox - 10, oy - 4); c.lineTo(ox + 10, oy - 4); c.moveTo(ox - 4, oy + 5); c.lineTo(ox + 4, oy + 5); c.stroke();
    this.text(`GS ${Math.max(0, Math.round(v.spd - 6))}`, x0 + 4, y0 + fs, fs * .9, WHITE, 'left');
    this.text('5', ox - R / 2 - 4, oy - fs * .7, fs * .8, CYAN, 'right');
  }
  ewd(x0, y0, W, v) {
    const c = this.ctx, fs = Math.max(8, W * .062), p = v.p, t = v.t;
    const n1 = e => {
      const spool = clamp(p / .05, 0, 1) * 72 + 20;
      if (p < .25) return Math.min(spool, p < .15 ? 92 : 86);
      const sh = Math.sin(t * (e ? 23 : 31)) * 14 + Math.sin(t * 7.3) * 6;
      if (p < .45) return e === 0 ? 62 + sh : (p < .31 ? 84 + sh * .4 : 34 + sh * .5);
      if (p < .9) return e === 0 ? 55 : 30;
      return 20;
    };
    [0, 1].forEach(e => {
      const cx = x0 + W * (e ? .72 : .28), cy = y0 + W * .3, R = W * .17, val = clamp(n1(e), 0, 104), bad = p > (e ? .31 : .25);
      c.strokeStyle = WHITE; c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, R, 180 * D2R, 360 * D2R + 20 * D2R); c.stroke();
      c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, 360 * D2R + 8 * D2R, 360 * D2R + 20 * D2R); c.stroke();
      const a = (180 + val / 104 * 200) * D2R;
      c.strokeStyle = bad ? AMBER : GREEN; c.lineWidth = 2.4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * R * 1.05, cy + Math.sin(a) * R * 1.05); c.stroke();
      c.strokeStyle = WHITE; c.lineWidth = 1; c.strokeRect(cx - W * .02, cy + R * .2, W * .17, fs * 1.3);
      this.text(val.toFixed(1), cx + W * .065, cy + R * .2 + fs * .65, fs, bad ? AMBER : GREEN, 'center', 700);
      // EGT
      const ey = y0 + W * .58, er = W * .1, egt = clamp(p < .25 ? 420 + p * 1200 : p < .45 ? 760 + Math.sin(t * 9 + e) * 60 : 520, 0, 900);
      c.strokeStyle = WHITE; c.lineWidth = 1.3; c.beginPath(); c.arc(cx, ey, er, 180 * D2R, 360 * D2R); c.stroke();
      const b = (180 + egt / 900 * 180) * D2R; c.strokeStyle = bad ? AMBER : GREEN; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, ey); c.lineTo(cx + Math.cos(b) * er, ey + Math.sin(b) * er); c.stroke();
      this.text(String(Math.round(egt)), cx, ey + fs * .9, fs * .85, bad ? AMBER : GREEN);
    });
    this.text('N1', x0 + W / 2, y0 + W * .27, fs * .85, CYAN); this.text('%', x0 + W / 2, y0 + W * .34, fs * .75, CYAN);
    this.text('EGT', x0 + W / 2, y0 + W * .55, fs * .85, CYAN); this.text('°C', x0 + W / 2, y0 + W * .62, fs * .75, CYAN);
    c.strokeStyle = '#666'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + W * .04, y0 + W * .72); c.lineTo(x0 + W * .96, y0 + W * .72); c.stroke();
    // ECAM alerts
    const lines = [];
    if (p > .25 && p < .95) lines.push(['ENG 1 STALL', AMBER]);
    if (p > .31 && p < .95) lines.push(['ENG 2 STALL', AMBER]);
    if (p < .1) lines.push(['T.O INHIBIT', '#FF00FF']);
    if (p > .9) lines.push(['LDG INHIBIT', '#FF00FF']);
    lines.forEach(([s, col], k) => this.text(s, x0 + W * .06, y0 + W * (.79 + k * .08), fs * .95, col, 'left', 700));
    if (p > .25 && p < .6 && Math.floor(t * 2) % 2 === 0) { c.strokeStyle = AMBER; c.lineWidth = 1; c.strokeRect(x0 + W * .04, y0 + W * .745, W * .5, W * .09); }
  }
}
