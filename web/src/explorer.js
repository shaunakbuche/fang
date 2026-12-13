// Interactive cup: orbit it, pull it apart, x-ray it, and tap numbered hotspots for a short explanation.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { gsap } from 'gsap';
import { buildCup, addLights, applyExplode, PARTS, EXPLODE_SCALE, BOARD_EXPLODE } from './cup.js';
import { setOpacity } from './toon.js';

// anchor = world point on the part (mm, assembled), n = outward normal, need = view that reveals it
export const HOTSPOTS = [
  { part: 'sample_chamber', at: [27, 58, 25], n: [0.7, 0.1, 0.7], title: 'Clear chamber',
    text: 'Fuel drains in here, 271 mL, just like the cup pilots already carry. You can still check for water by eye.' },
  { part: 'drain_probe', at: [55, 80, 0], n: [1, 0.4, 0.2], title: 'Drain probe',
    text: 'Push it into the drain valve under the wing and fuel flows straight into the cup.' },
  { part: 'sensor_floor', at: [-14, 11.5, 15], n: [0, 1, 0.25], title: 'Cone and sump',
    text: 'Water is heavier than jet fuel, so the cone slides every drop, and whatever lives in it, down to the lowest point.' },
  { part: 'fused_silica_window', at: [3, 4.6, 2], n: [0, 1, 0.2], title: 'Quartz window',
    text: 'UV light can’t get through normal glass or plastic. This 20 mm fused-silica window lets it shine into the water.' },
  { part: 'electrodes_316L', at: [3, 8.6, -13.6], n: [0, 1, -0.2], title: 'Water pins',
    text: 'Two stainless pins measure how well the liquid conducts. Water reads thousands of ohms, jet fuel billions. No mix-ups.' },
  { part: 'bandpass_filter_350nm', at: [3, -1, 4.6], n: [0.4, 0.5, 0.8], need: 'exploded', title: 'Two-colour filters',
    text: 'One filter passes 350 nm light, the other 380 nm. Microbes glow in both; jet fuel mostly in the first. Comparing them subtracts the fuel.' },
  { part: 'board', at: [3, -5.8, -3.6], n: [0.3, 1, 0.3], need: 'exploded', title: 'UV light and sensors',
    text: 'A 280 nm UV LED flashes 1,000 times a second. Three light sensors read the glow and keep an eye on the LED itself.' },
  { part: 'board', at: [-21, -5.6, 0], n: [-0.3, 1, 0.3], need: 'exploded', title: 'The brain',
    text: 'An ESP32-S3 with Bluetooth and Wi-Fi, a 24-bit converter and amplifiers that measure a few femtoamps of light.' },
  { part: 'battery_500mAh', at: [-6, -17.5, -4], n: [0.4, -0.2, 0.9], need: 'exploded', title: 'Battery',
    text: '500 mAh: about 240 tests per charge and 260 days on standby. Charges over USB-C.' },
  { part: 'light_pipe', at: [33, -5.2, -23.4], n: [0.82, 0, -0.57], title: 'One light',
    text: 'Green, amber or red. No screen, no menus, easy to read with gloves on in the rain.' },
];

export class Explorer {
  constructor(root) {
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.hsEl = root.querySelector('#hotspots');
    this.card = root.querySelector('#card');
    this.visible = false; this.ready = false; this.active = -1;
    this.state = { explode: 0, xray: 0, focus: 0 };
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    addLights(this.scene);
    this.camera = new THREE.PerspectiveCamera(32, 1, 2, 4000);
    this.camera.position.set(250, 170, 260);
    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 120, maxDistance: 560,
      minPolarAngle: 0.2, maxPolarAngle: 2.2, autoRotate: true, autoRotateSpeed: 0.7, rotateSpeed: 0.7, zoomSpeed: 0.7 });
    this.controls.target.set(0, 22, 0);
    this.canvas.style.touchAction = 'pan-y';
    this.controls.addEventListener('start', () => { this.controls.autoRotate = false; });
    this.resize();
    new ResizeObserver(() => { this.needsResize = true; }).observe(root);
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }, { rootMargin: '150px' }).observe(root);
    this.buildDom();
    buildCup().then(cup => {
      this.cup = cup; this.scene.add(cup.root);
      this.ready = true;
      root.querySelector('#explorerLoading')?.remove();
    });
  }

  buildDom() {
    this.spots = HOTSPOTS.map((h, i) => {
      const b = document.createElement('button');
      b.className = 'hs'; b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}: ${h.title}`);
      b.addEventListener('click', e => { e.stopPropagation(); this.open(i); });
      this.hsEl.appendChild(b);
      return { el: b, h, v: new THREE.Vector3(), n: new THREE.Vector3(...h.n).normalize() };
    });
    const list = document.getElementById('partlist');
    this.listBtns = HOTSPOTS.map((h, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.innerHTML = `<i>${i + 1}</i>${h.title}`; b.addEventListener('click', () => this.open(i, true));
      li.appendChild(b); list.appendChild(li); return b;
    });
    this.card.querySelector('#cardClose').addEventListener('click', () => this.close());
    this.root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => this.setMode(b.dataset.mode)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.active >= 0) this.close(); });
    this.canvas.addEventListener('click', () => { if (this.active >= 0 && !this.dragged) this.close(); });
    this.canvas.addEventListener('pointerdown', () => { this.dragged = false; });
    this.canvas.addEventListener('pointermove', e => { if (e.buttons) this.dragged = true; });
  }

  setMode(mode) {
    this.mode = mode;
    this.root.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('is-on', b.dataset.mode === mode); b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });
    gsap.to(this.state, { explode: mode === 'exploded' ? 1 : 0, xray: mode === 'xray' ? 1 : 0, duration: 0.9, ease: 'back.out(1.4)' });
  }

  anchor(h, out) {
    out.set(...h.at);
    const e = this.state.explode;
    const dy = h.part === 'board' ? BOARD_EXPLODE : (PARTS[h.part]?.explode || 0);
    out.y += dy * EXPLODE_SCALE * e;
    return out;
  }

  open(i, fromList) {
    const h = HOTSPOTS[i];
    if (h.need && this.mode !== h.need && this.mode !== 'xray') this.setMode(h.need);
    this.active = i;
    this.controls.autoRotate = false;
    this.spots.forEach((s, k) => s.el.classList.toggle('is-active', k === i));
    this.listBtns.forEach((b, k) => b.classList.toggle('is-active', k === i));
    this.card.querySelector('#cardTitle').textContent = `${i + 1}. ${h.title}`;
    this.card.querySelector('#cardText').textContent = h.text;
    this.card.hidden = false; this.card.classList.remove('pop'); this.cardW = this.card.offsetWidth; this.cardH = this.card.offsetHeight; this.card.classList.add('pop');
    gsap.to(this.state, { focus: 1, duration: 0.5, ease: 'power2.out' });
    // fly the camera to look at the part from its outward side
    const delay = h.need && this.state.explode < 0.9 ? 0.35 : 0;
    const t = new THREE.Vector3(); this.anchor(h, t);
    if (h.need) t.y += (h.part === 'board' ? BOARD_EXPLODE : PARTS[h.part].explode) * EXPLODE_SCALE * (1 - this.state.explode);
    const n = new THREE.Vector3(...h.n).normalize().add(new THREE.Vector3(0, 0.45, 0)).normalize();
    const dist = window.innerWidth < 900 ? 230 : 190;
    const p = t.clone().addScaledVector(n, dist);
    gsap.to(this.controls.target, { x: t.x * 0.6, y: t.y * 0.75 + 6, z: t.z * 0.6, duration: 1.0, delay, ease: 'power3.inOut' });
    gsap.to(this.camera.position, { x: p.x, y: p.y, z: p.z, duration: 1.0, delay, ease: 'power3.inOut' });
    if (fromList) (this.onScrollTo ? this.onScrollTo(this.root) : this.root.scrollIntoView({ block: 'center' }));
  }

  close() {
    this.active = -1; this.card.hidden = true;
    this.spots.forEach(s => s.el.classList.remove('is-active'));
    this.listBtns.forEach(b => b.classList.remove('is-active'));
    gsap.to(this.state, { focus: 0, duration: 0.4 });
  }

  resize() {
    const w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.w = w; this.h = h; this.wide = window.innerWidth >= 900; this.needsResize = false;
  }

  update(dt = 1 / 60) {
    if (!this.ready || !this.visible) return;
    if (this.needsResize) this.resize();
    const { explode, xray, focus } = this.state;
    applyExplode(this.cup, explode);
    const activePart = this.active >= 0 ? HOTSPOTS[this.active].part : null;
    const XR = { electronics_bay: 0.12, base_cap: 0.12, sensor_floor: 0.3, optical_bench: 0.45, test_button_cap: 0.3, battery_500mAh: 0.35 };
    for (const [name, o] of Object.entries(this.cup.parts)) {
      let k = 1 - xray * (1 - (XR[name] ?? 1));
      if (activePart && name !== activePart && !(activePart === 'board' && name === 'optical_bench')) k *= 1 - 0.7 * focus;
      setOpacity(o, k);
      o.material.emissive.set(name === activePart ? '#FFD23F' : '#000000');
      o.material.emissiveIntensity = name === activePart ? 0.35 * focus : 0;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    // place hotspots: project, then push apart any that crowd each other (smoothed so they don't jitter)
    const camDir = new THREE.Vector3(), P = this._P || (this._P = []);
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i];
      this.anchor(s.h, s.v);
      camDir.subVectors(this.camera.position, s.v).normalize();
      const facing = s.n.dot(camDir) > -0.15;
      const needOk = !s.h.need || explode > 0.6 || xray > 0.6;
      s.v.project(this.camera);
      P[i] = { x: (s.v.x * 0.5 + 0.5) * this.w, y: (-s.v.y * 0.5 + 0.5) * this.h, show: ((facing && needOk) || i === this.active) && s.v.z <= 1 };
    }
    const MIN = 40;
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        if (!P[i].show || !P[j].show) continue;
        let dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, d = Math.hypot(dx, dy);
        if (d >= MIN) continue;
        if (d < 0.01) { dx = 1; dy = 0.3; d = 1.04; }
        const push = (MIN - d) / 2 / d;
        P[i].x -= dx * push; P[i].y -= dy * push; P[j].x += dx * push; P[j].y += dy * push;
      }
    }
    const k = 1 - Math.exp(-dt * 14);
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i], q = P[i];
      if (s.sx === undefined || !s.wasShown) { s.sx = q.x; s.sy = q.y; }
      s.sx += (q.x - s.sx) * k; s.sy += (q.y - s.sy) * k; s.wasShown = q.show;
      s.el.classList.toggle('is-hidden', !q.show);
      s.el.style.transform = `translate3d(${s.sx.toFixed(1)}px, ${s.sy.toFixed(1)}px, 0)`;
      if (i === this.active && this.wide) this.placeCard(s.sx, s.sy);
    }
  }

  placeCard(x, y) {
    const cw = this.cardW, ch = this.cardH;
    let left = x + 40, top = y - ch / 2;
    if (left + cw > this.w - 16) left = x - 40 - cw;
    top = Math.max(70, Math.min(this.h - ch - 16, top));
    left = Math.max(16, left);
    this.card.style.left = left + 'px'; this.card.style.top = top + 'px';
  }
}
