// Kilo: a spring-driven little plane. She only ever flies in safe zones:
//   stage  - circling the cup inside the airplane-window panel (hero + story)
//   lane   - the reserved flight lane at the right edge (wide screens)
//   hangar - parked in the empty slot in the header (narrow screens)
//   land   - touched down on the runway in the footer (wide screens)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class Kilo {
  constructor({ el, shadow, bubble, hangar, landing, stageFrame, getCup, reduced }) {
    Object.assign(this, { el, shadow, bubble, hangar, landing, stageFrame, getCup, reduced });
    this.x = -120; this.y = innerHeight * 0.35; this.vx = 0; this.vy = 0;
    this.h = 0; this.hv = 0; this.bank = 0; this.scale = 1; this.t = 0; this.orbit = 0;
    this.mode = 'stage'; this.loop = 0; this.say = { t: 0 }; this.lastScroll = 0; this.scrollV = 0;
    this.quips = ["Hi, I'm Kilo!", 'Is my fuel clean?', 'Green means go.', 'Purple means test again.'];
    el.addEventListener('click', () => this.speak(this.quips[Math.floor(Math.random() * this.quips.length)], 2400, true));
  }

  // auto lines are skipped while parked in the header (narrow screens), where a bubble would sit on the page text
  setHidden(v) {
    if (v === this.hidden) return;
    this.hidden = v;
    this.el.classList.toggle('kilo-off', v); this.shadow.classList.toggle('kilo-off', v);
    if (v) { this.say.t = 0; this.bubble.style.opacity = '0'; }
  }
  speak(text, ms = 2400, user = false) {
    if (this.hidden || (this.mode === 'hangar' && !user)) return;
    this.bubble.textContent = text; this.say = { t: ms / 1000, text }; this.measureBubble();
  }
  measureBubble() {
    this.bubble.classList.toggle('narrow', this.mode === 'lane');
    this.bw = this.bubble.offsetWidth; this.bh = this.bubble.offsetHeight; this.bubbleMode = this.mode;
  }
  doLoop() { if (this.loop <= 0) this.loop = 1.25; }

  rectVisible(r, pad = 0) { return r.bottom > pad && r.top < innerHeight - pad; }

  target(dt, story, R) {
    const { nav, fr, land } = R;
    const lane = this.lane || 0;
    const narrow = innerWidth < 900;
    const stageOk = fr.bottom > nav.bottom + (narrow ? 140 : 220) && fr.top < innerHeight - 200;
    if (stageOk) {
      this.mode = 'stage';
      const c = this.getCup(fr), ok = c && Number.isFinite(c.x) && Number.isFinite(c.y);   // the 3D cup can report NaN before its first frame
      const cx = ok ? c.x : fr.left + fr.width / 2, cy = ok ? c.y : fr.top + fr.height / 2;
      const top = Math.max(fr.top, nav.bottom + 12), bottom = Math.min(fr.bottom, innerHeight);
      const rx = Math.min(fr.width * 0.36, 250), ry = Math.min((bottom - top) * 0.3, 170);
      this.orbit += dt * (story > 2.9 && story < 3.9 ? 1.5 : 0.75);
      let tx = cx + rx * Math.cos(this.orbit), ty = cy - 30 + ry * Math.sin(this.orbit) * 0.75;
      const m = 46;
      return [clamp(tx, fr.left + m, fr.right - m), clamp(ty, top + m, bottom - m), 1];
    }
    if (lane > 0 && this.rectVisible(land, 40) && land.top < innerHeight - 30) {
      this.mode = 'land';
      return [land.right - Math.min(150, land.width * 0.2), land.top + land.height * 0.5, 0.9];
    }
    if (lane > 0) {
      this.mode = 'lane';
      const x = innerWidth - lane / 2;
      const y = innerHeight * (0.46 + 0.16 * Math.sin(this.t * 0.45)) + clamp(this.scrollV * 0.06, -90, 90);
      return [x, clamp(y, nav.bottom + 60, innerHeight - 60), 0.92];
    }
    this.mode = 'hangar';
    return [nav.left + nav.width / 2, nav.top + nav.height / 2, 0.58];
  }

  update(dt, scroll, story, R) {
    dt = Math.min(dt, 1 / 30);
    this.t += dt;
    this.scrollV += ((scroll - this.lastScroll) / Math.max(dt, 1e-3) - this.scrollV) * 0.1;
    this.lastScroll = scroll;
    let [tx, ty, ts] = this.target(dt, story, R);
    if (this.reduced) { this.x = tx; this.y = ty; this.vx = this.vy = 0; }
    // loop-de-loop when a new section comes in (lane only, small radius so she stays in the lane)
    if (this.loop > 0) {
      this.loop -= dt;
      const a = (1 - this.loop / 1.25) * Math.PI * 2;
      if (this.mode === 'lane') { tx += Math.sin(a) * 26; ty += (1 - Math.cos(a)) * -30; }
    }
    // idle life: gentle bob
    const bob = Math.sin(this.t * 2.1) * (this.mode === 'hangar' ? 1.2 : 4);
    ty += bob;
    // critically-damped-ish spring toward the target
    const k = this.mode === 'stage' ? 30 : 22, c = 2 * Math.sqrt(k) * 0.82;
    for (let i = 0; i < 2; i++) {
      const h = dt / 2;
      this.vx += ((tx - this.x) * k - this.vx * c) * h;
      this.vy += ((ty - this.y) * k - this.vy * c) * h;
      this.x += this.vx * h; this.y += this.vy * h;
    }
    if (!Number.isFinite(this.x + this.y + this.vx + this.vy)) { this.x = tx; this.y = ty; this.vx = this.vy = 0; }   // never stay stuck on a bad value
    this.scale += (ts - this.scale) * (1 - Math.exp(-dt * 5));
    // heading
    const sp = Math.hypot(this.vx, this.vy);
    let want;
    // moving: nose along the velocity, always. Parked in the header she faces right; on the footer runway
    // she arrives from the right, so she rolls out and stops facing left, the way she landed.
    if (sp > 45) want = Math.atan2(this.vy, this.vx);
    else if (this.mode === 'hangar') want = Math.sin(this.t * 1.7) * 0.06;
    else if (this.mode === 'land') want = Math.PI + Math.sin(this.t * 1.7) * 0.06;
    else want = this.h + angDiff(this.h, -Math.PI / 2) * 0.02;
    const d = angDiff(this.h, want);
    const prevH = this.h;
    this.hv += (d * 40 - this.hv * 11) * dt;
    this.h += this.hv * dt;
    const turn = (this.h - prevH) / Math.max(dt, 1e-3);
    this.bank += (clamp(-turn * 0.32, -0.75, 0.75) - this.bank) * (1 - Math.exp(-dt * 6));
    const roll = Math.cos(this.bank);
    const s = this.scale * (1 + Math.sin(this.t * 3.1) * 0.02);
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0) rotate(${this.h.toFixed(4)}rad) scale(${s.toFixed(3)}, ${(s * roll).toFixed(3)})`;
    const lift = this.mode === 'land' ? 6 : this.mode === 'hangar' ? 4 : 26;
    this.shadow.style.transform = `translate3d(${(this.x + lift * 0.6 + this.bank * 10).toFixed(1)}px, ${(this.y + lift).toFixed(1)}px, 0) rotate(${this.h.toFixed(4)}rad) scale(${(s * 0.9).toFixed(3)}, ${(s * 0.7).toFixed(3)})`;
    this.shadow.style.opacity = this.mode === 'hangar' ? 0 : 1;
    // speech bubble, kept inside the zone Kilo is flying in
    if (this.say.t > 0) {
      this.say.t -= dt;
      if (this.bubbleMode !== this.mode) this.measureBubble();
      const bw = this.bw, bh = this.bh;
      let bx = this.x - 30, by = this.y - 48 * this.scale - bh;
      if (this.mode === 'lane') bx = innerWidth - bw - 8;
      if (this.mode === 'hangar') by = this.y + 34;
      if (this.mode === 'stage') { const fr = R.fr; bx = clamp(bx, fr.left + 10, fr.right - bw - 10); by = Math.max(by, fr.top + 10, R.nav.bottom + 20); }
      this.bubble.style.opacity = Math.min(1, this.say.t * 4).toFixed(2);
      this.bubble.style.transform = `translate3d(${bx.toFixed(0)}px, ${by.toFixed(0)}px, 0)`;
    } else if (this.bubble.style.opacity !== '0') this.bubble.style.opacity = '0';
  }
}
