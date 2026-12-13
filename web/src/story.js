// Story stage: the comic cup in the airplane window, driven by scroll (hero -> drain -> settle -> read -> answer).
import * as THREE from 'three';
import { buildCup, addLights } from './cup.js';
import { toon, outline, setOpacity, INK } from './toon.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);

// camera keyframes: [target, direction, distance] at T = 0..4 (one per chapter)
const KEYS = [
  [[0, 34, 0], [1.0, 0.5, 1.15], 330],    // hero / Kilo
  [[0, 40, 0], [0.55, 1.25, 0.9], 300],   // drain
  [[3, 12, 0], [0.55, 1.15, 0.8], 225],   // settle: look down into the sump
  [[3, -1, 0], [0.95, 0.3, 1.0], 215],   // read (x-ray)
  [[8, 14, -8], [0.95, 0.38, -0.75], 250] // answer
];
const SUMP = new THREE.Vector3(3, 4, 0);

export class Story {
  constructor({ canvas, frame, sfx, onReady }) {
    this.pick = -1;
    this.canvas = canvas; this.frame = frame; this.sfxEl = sfx;
    this.T = 0; this.Ts = 0; this.time = 0; this.visible = true; this.ready = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    addLights(this.scene, this.renderer);
    this.camera = new THREE.PerspectiveCamera(30, 1, 2, 3000);
    this.cpos = new THREE.Vector3(); this.ctgt = new THREE.Vector3();
    this.sfxState = {};
    this.resize();
    new ResizeObserver(() => { this.needsResize = true; }).observe(frame);
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(frame);
    buildCup().then(cup => {
      this.cup = cup; this.scene.add(cup.root);
      this.buildEffects();
      this.ready = true; onReady && onReady();
    });
  }

  resize() {
    const w = this.frame.clientWidth, h = this.frame.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.w = w; this.h = h; this.needsResize = false;
  }

  buildEffects() {
    const s = this.scene;
    // fuel column
    this.fuel = new THREE.Mesh(new THREE.CylinderGeometry(35, 35, 1, 48, 1, true), toon('#FFD98A', 0.5));
    this.fuel.material.side = THREE.DoubleSide;
    this.fuelTop = new THREE.Mesh(new THREE.CircleGeometry(35, 48), toon('#FFF0B8', 0.75));
    this.fuelTop.rotation.x = -Math.PI / 2;
    this.fuel.renderOrder = this.fuelTop.renderOrder = 2;
    s.add(this.fuel, this.fuelTop);
    // water drops and microbes: instanced, each with an instanced ink hull
    this.drops = this.swarm(70, new THREE.SphereGeometry(1, 12, 9), '#3FA7F5', 1.0, 2.2, 9.5, 0.28);
    this.bugs = this.swarm(90, new THREE.IcosahedronGeometry(1, 0), '#2EC97F', 0.7, 1.15, 8.0, 0.35);
    // water pooled in the sump
    this.pool = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 10.6, 2, 40), toon('#7FD3FF', 0.75));
    this.pool.position.copy(SUMP); s.add(this.pool); outline(this.pool, 0.3);
    // UV beam: violet cone of comic rays
    const led = new THREE.Vector3(3, -6.3, -3.6);
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(11, 16, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#9B7BFF', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.beam.rotation.x = Math.PI; this.beam.position.set(led.x, led.y + 8, led.z); s.add(this.beam);
    // glow sprites on microbes during the UV read
    const tex = dot();
    this.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 7, map: tex, color: '#A6FFD1', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.bugs.count * 3), 3));
    s.add(this.glow);
    // photons to the two colour channels
    this.photons = [[new THREE.Vector3(3, -5.5, 4.6), '#B69CFF'], [new THREE.Vector3(9.4, -5.5, -4.4), '#7CC7FF']].map(([pd, c]) => {
      const n = 26, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, map: tex, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      p.userData = { pd, n, seeds: Array.from({ length: n }, () => [Math.random(), rnd(-6, 6), rnd(-6, 6)]) };
      s.add(p); return p;
    });
    // status light glow (outer end of the light pipe)
    const a = Math.atan2(17.5, 24.5);
    this.statusPos = new THREE.Vector3(40.6 * Math.cos(a), -5.2, -40.6 * Math.sin(a));
    this.status = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#2EC97F', transparent: true, opacity: 0, depthWrite: false }));
    this.status.scale.setScalar(26); this.status.position.copy(this.statusPos); s.add(this.status);
    this.tmpM = new THREE.Matrix4(); this.tmpQ = new THREE.Quaternion(); this.tmpS = new THREE.Vector3(); this.tmpP = new THREE.Vector3();
  }

  swarm(n, geo, color, s0, s1, sumpR, ink) {
    const mesh = new THREE.InstancedMesh(geo, toon(color), n);
    const hullMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const hull = new THREE.InstancedMesh(geo, hullMat, n);
    for (const m of [mesh, hull]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; this.scene.add(m); }
    hull.visible = false;   // studio look: no ink hulls
    const data = [];
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(Math.random()) * 30, th = Math.random() * 6.283;
      const rs = Math.sqrt(Math.random()) * sumpR, ts = Math.random() * 6.283;
      data.push({ start: new THREE.Vector3(r * Math.cos(th), rnd(18, 66), r * Math.sin(th)),
        end: new THREE.Vector3(SUMP.x + rs * Math.cos(ts), SUMP.y + rnd(0.6, 2.2), SUMP.z + rs * Math.sin(ts)),
        delay: Math.random() * 0.45, size: rnd(s0, s1), wob: Math.random() * 6.28 });
    }
    mesh.userData = { data, hull, ink: 1 + ink };
    return mesh;
  }

  // scroll position -> story time T (set by main.js); this damps it for buttery motion
  setT(T) { this.T = T; }

  cupScreen(r) { // where the cup is on screen (for Kilo to circle it); r = frame rect read once per frame
    if (!this.ready) return null;
    this.tmpP.set(0, 34, 0).project(this.camera);
    return { x: r.left + (this.tmpP.x * 0.5 + 0.5) * r.width, y: r.top + (-this.tmpP.y * 0.5 + 0.5) * r.height, rect: r, scale: 300 / this.camera.position.distanceTo(this.ctgt) };
  }

  update(dt) {
    if (!this.ready || !this.visible) return;
    if (this.needsResize) this.resize();
    this.time += dt;
    this.Ts += (this.T - this.Ts) * (1 - Math.exp(-dt * 7));
    const t = this.Ts, time = this.time;
    // camera
    const i = Math.min(3, Math.floor(t)), f = smooth((t - i - 0.35) / 0.65);
    const A = KEYS[i], B = KEYS[Math.min(4, i + 1)];
    this.ctgt.set(lerp(A[0][0], B[0][0], f), lerp(A[0][1], B[0][1], f), lerp(A[0][2], B[0][2], f));
    const dir = new THREE.Vector3(lerp(A[1][0], B[1][0], f), lerp(A[1][1], B[1][1], f), lerp(A[1][2], B[1][2], f)).normalize();
    const fit = Math.max(1, 0.82 / this.camera.aspect) * (this.camera.aspect > 1.3 ? 1.08 : 1);
    const dist = lerp(A[2], B[2], f) * fit;
    const sway = (1 - smooth(t)) * 0.22 * Math.sin(time * 0.35);
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), sway);
    this.cpos.copy(dir).multiplyScalar(dist).add(this.ctgt);
    this.camera.position.copy(this.cpos);
    this.camera.lookAt(this.ctgt);
    this.cup.root.position.y = Math.sin(time * 1.4) * 1.2 * (1 - smooth(t));

    // fuel pours in (drain), stays while reading
    const level = 56 * smooth((t - 0.8) / 0.8);
    this.fuel.visible = this.fuelTop.visible = level > 0.4;
    this.fuel.scale.y = Math.max(level, 0.01); this.fuel.position.y = 10 + level / 2;
    this.fuelTop.position.y = 10 + level + Math.sin(time * 3) * 0.3;
    // drops and microbes swirl, then settle into the sump
    const settle = clamp((t - 1.85) / 0.95);
    for (const [mesh, isBug] of [[this.drops, false], [this.bugs, true]]) {
      const { data, hull, ink } = mesh.userData;
      const pos = isBug ? this.glow.geometry.attributes.position : null;
      for (let k = 0; k < data.length; k++) {
        const q = data[k], e = smooth((settle - q.delay) / 0.55);
        this.tmpP.lerpVectors(q.start, q.end, e);
        this.tmpP.y = Math.min(this.tmpP.y, 10 + level - 2);
        if (e < 1) { const w = 1 - e; this.tmpP.x += Math.sin(time * 1.2 + q.wob) * 1.2 * w; this.tmpP.z += Math.cos(time + q.wob) * 1.2 * w; }
        const show = level > (q.start.y - 10) * 0.95 || e > 0;
        const sz = show ? q.size * (isBug ? 1 : 1 - 0.6 * e) : 0.0001;
        this.tmpQ.setFromAxisAngle(this.tmpS.set(0, 1, 0), time * (isBug ? 1.5 : 0) + q.wob);
        this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS.setScalar(sz)); mesh.setMatrixAt(k, this.tmpM);
        this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS.setScalar(sz * ink)); hull.setMatrixAt(k, this.tmpM);
        if (pos) pos.setXYZ(k, this.tmpP.x, this.tmpP.y, this.tmpP.z);
      }
      mesh.instanceMatrix.needsUpdate = hull.instanceMatrix.needsUpdate = true;
      if (pos) pos.needsUpdate = true;
    }
    const pool = smooth((t - 2.25) / 0.6);
    this.pool.visible = pool > 0.02; this.pool.scale.set(1, Math.max(pool, 0.01), 1); this.pool.position.y = SUMP.y + pool;

    // read: x-ray, UV flicker, glowing microbes, photons
    const xr = smooth((t - 2.75) / 0.35) * (1 - smooth((t - 3.85) / 0.3));
    const P = this.cup.parts;
    for (const [n, k] of [['electronics_bay', 0.12], ['base_cap', 0.12], ['sensor_floor', 0.3], ['optical_bench', 0.4], ['test_button_cap', 0.3], ['battery_500mAh', 0.3]]) {
      if (P[n]) setOpacity(P[n], lerp(1, k, xr));
    }
    const read = smooth((t - 2.95) / 0.3) * (1 - smooth((t - 3.85) / 0.25));
    const flick = 0.7 + 0.3 * Math.sin(time * 45);
    this.beam.material.opacity = 0.42 * read * flick;
    this.bugs.material.emissive.set('#36FF9C'); this.bugs.material.emissiveIntensity = 0.9 * read;
    this.glow.material.opacity = read * (0.75 + 0.25 * Math.sin(time * 10));
    for (const p of this.photons) {
      const pos = p.geometry.attributes.position, u = p.userData;
      for (let k = 0; k < u.n; k++) {
        const [s0, ox, oz] = u.seeds[k], ff = (s0 + time * 0.8) % 1;
        pos.setXYZ(k, lerp(SUMP.x + ox, u.pd.x, ff), lerp(SUMP.y + 2, u.pd.y, ff), lerp(SUMP.z + oz, u.pd.z, ff));
      }
      pos.needsUpdate = true; p.material.opacity = read;
    }
    // answer: the light cycles green -> yellow -> red, unless a light button was tapped (this.pick)
    const ans = clamp((t - 4) / 0.9), forced = this.pick >= 0;
    const idx = forced ? this.pick : ans < 0.34 ? 0 : ans < 0.67 ? 1 : 2;
    const on = forced ? 1 : smooth((t - 3.9) / 0.2);
    const col = ['#2EC97F', '#FFD23F', '#FF4B3E'][idx];
    this.status.material.color.set(col); this.status.material.opacity = on * (0.8 + 0.2 * Math.sin(time * 6));
    if (P.light_pipe) { P.light_pipe.material.emissive.set(col); P.light_pipe.material.emissiveIntensity = on; }
    this.answer = on > 0.5 ? idx : -1;

    this.sfx('blub', 'Water settles', t > 2.3 && t < 2.95, SUMP.clone().add(new THREE.Vector3(-18, 14, 0)), -8);
    this.sfx('zap', 'UV light on', t > 3.05 && t < 3.85, new THREE.Vector3(-26, -8, 10), -10);
    this.sfx('ping', 'Result', t > 4.05, this.statusPos.clone().add(new THREE.Vector3(14, 20, 0)), 8);
    this.renderer.render(this.scene, this.camera);
  }

  // comic sound effects anchored to 3D points
  sfx(key, text, active, world, rot) {
    let s = this.sfxState[key];
    if (!s) { const el = document.createElement('b'); el.textContent = text; this.sfxEl.appendChild(el); s = this.sfxState[key] = { el, k: 0 }; }
    s.k += ((active ? 1 : 0) - s.k) * 0.18;
    if (s.k < 0.01) { if (s.el.style.opacity !== '0') s.el.style.opacity = '0'; return; }
    const p = world.project(this.camera);
    const x = (p.x * 0.5 + 0.5) * this.w, y = (-p.y * 0.5 + 0.5) * this.h;
    const sc = 0.6 + 0.4 * s.k + (active ? 0.04 * Math.sin(this.time * 9) : 0);
    s.el.style.opacity = s.k.toFixed(3);
    s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rot}deg) scale(${sc.toFixed(3)})`;
  }
}

function dot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
