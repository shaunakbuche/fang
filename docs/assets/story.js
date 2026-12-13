// FANG scroll story: the real CAD cup and the real KiCad board, driven by scroll.
// Chapters: 0 hero · 1 Kilo · 2 drain · 3 settle · 4 read · 5 answer · 6 inside (exploded) · 7 board
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const stage = document.getElementById('stage');
const labelsEl = document.getElementById('labels');
const loadingEl = document.getElementById('stage-loading');
const hud = { ch: byId('hud-ch'), name: byId('hud-name'), uv: byId('hud-uv'), uvs: byId('hud-uvs'), z: byId('hud-z'), t: byId('hud-t') };
function byId(i) { return document.getElementById(i); }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const mobile = matchMedia('(max-width: 980px)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  loadingEl.textContent = '3D unavailable on this device: see the renders in Hardware ↓';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight(0xe8f4ee, 0x1c2622, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(160, 240, 140); scene.add(key);
const rim = new THREE.DirectionalLight(0x7dffb3, 0.55); rim.position.set(-220, 90, -160); scene.add(rim);

const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 4000);

// model (Z-up, mm) -> world (Y-up)
const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);
const m2w = (x, y, z) => new THREE.Vector3(x, z, -y);

const parts = {}; let info = {}; let pcb = null; const fx = {};
const MAT = {};

// ------------------------------------------------------------ load
const loader = new GLTFLoader();
Promise.all([
  fetch('assets/models/parts.json').then(r => r.json()),
  loader.loadAsync('assets/models/fang_cup.glb'),
  loader.loadAsync('assets/models/fang-pcb.glb'),
  fetch('assets/models/placement.json').then(r => r.json()),
]).then(([pj, cup, board, placement]) => {
  info = pj;
  cup.scene.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name.replace(/_\d+$/, '');
    const pi = info[name]; if (!pi) return;
    o.geometry = toCreasedNormals(o.geometry, Math.PI / 6);   // trimesh export has no normals
    o.material = makeMaterial(name, pi);
    o.userData.base = o.position.clone();
    o.userData.explode = pi.explode_z;
    parts[name] = o;
  });
  root.add(cup.scene);
  if (parts.fang_pcb_placeholder) parts.fang_pcb_placeholder.visible = false;
  // the real board: OCP glTF is in metres, Z-up, centred at KiCad (100, -100)
  const holder = new THREE.Group();
  board.scene.scale.setScalar(1000);
  board.scene.position.set(-100, 100, 0);
  board.scene.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.envMapIntensity = 0.8; } });
  holder.add(board.scene);
  holder.position.set(0, 0, -8.1);
  holder.userData.explode = -6;
  root.add(holder);
  pcb = holder;
  // board texture on top of the bare FR-4 so the copper and silkscreen show
  new THREE.TextureLoader().load('assets/img/fang-pcb-top-1k.png', tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const top = new THREE.Mesh(new THREE.CircleGeometry(35, 96), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, metalness: 0.15 }));
    top.position.set(0, 0, 1.62); top.rotation.z = 0; holder.add(top);
    fx.pcbTop = top;
  });
  buildEffects();
  buildLabels(placement);
  loadingEl.remove();
  window.dispatchEvent(new Event('fang:ready'));
}).catch(err => { console.error(err); loadingEl.textContent = '3D model failed to load: see the renders in Hardware ↓'; });

function makeMaterial(name, pi) {
  const m = pi.material;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pi.color), roughness: 0.5, metalness: 0, side: THREE.DoubleSide, transparent: true });
  if (m.includes('acetal')) { mat.roughness = 0.55; mat.envMapIntensity = 0.3; }
  if (m.includes('stainless') || m.includes('brass')) { mat.metalness = 1; mat.roughness = 0.3; }
  if (m.includes('polycarbonate')) { mat.opacity = 0.16; mat.roughness = 0.04; mat.depthWrite = false; mat.color.set('#dff2ee'); }
  if (m.includes('silica')) { mat.opacity = 0.45; mat.roughness = 0.02; mat.depthWrite = false; }
  if (m.includes('acrylic')) { mat.opacity = 0.7; mat.emissive = new THREE.Color('#000'); }
  if (m.includes('filter')) { mat.metalness = 0.6; mat.roughness = 0.12; }
  if (m.includes('FKM') || m.includes('pouch')) mat.envMapIntensity = 0.4;
  mat.userData.baseOpacity = mat.opacity;
  MAT[name] = mat;
  return mat;
}

// ------------------------------------------------------------ effects: fuel, water, microbes, UV, photons
const SUMP = m2w(3, 0, 4); // window top centre
function dotTexture(inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, inner); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function buildEffects() {
  // fuel column
  const fuelMat = new THREE.MeshStandardMaterial({ color: '#e7b85c', transparent: true, opacity: 0.22, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide });
  fx.fuel = new THREE.Mesh(new THREE.CylinderGeometry(35.2, 35.2, 1, 64, 1, false), fuelMat);
  fx.fuel.renderOrder = 2; scene.add(fx.fuel);
  // water droplets + microbes
  const N = mobile ? 90 : 150, M = mobile ? 110 : 180;
  fx.drops = makeSwarm(N, new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#7cc7ff', roughness: 0.08, transparent: true, opacity: 0.9, emissive: '#0b2a44' }), 0.6, 1.5, 9.5);
  fx.bugs = makeSwarm(M, new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: '#9dffcf', emissive: '#7dffb3', emissiveIntensity: 0 }), 0.8, 1.3, 8.0);
  fx.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 4.5, map: dotTexture(), color: '#8dffc1', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  fx.glow.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 3), 3));
  scene.add(fx.glow);
  // water pooled in the sump
  fx.pool = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 10.6, 2, 48), new THREE.MeshStandardMaterial({ color: '#5fb6ff', transparent: true, opacity: 0.5, roughness: 0.05, depthWrite: false }));
  fx.pool.position.set(SUMP.x, SUMP.y + 1, SUMP.z); fx.pool.renderOrder = 3; scene.add(fx.pool);
  // UV beam from the LED up through the window
  const led = m2w(3, 3.6, -6.2);
  fx.beam = new THREE.Mesh(new THREE.ConeGeometry(10, 15, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#a98bff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  fx.beam.rotation.x = Math.PI; fx.beam.position.set(led.x, led.y + 7.5, led.z); scene.add(fx.beam);
  fx.uvLight = new THREE.PointLight('#9b7bff', 0, 60, 1.6); fx.uvLight.position.copy(SUMP).add(new THREE.Vector3(0, 2, 0)); scene.add(fx.uvLight);
  // photons: sump -> 350 nm and 380 nm photodiodes
  fx.photons = [];
  for (const [pd, col] of [[m2w(3, -4.6, -5), '#b69cff'], [m2w(9.4, 4.4, -5), '#7cc7ff']]) {
    const n = 40, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 3, map: dotTexture(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.userData = { pd, n, seeds: Array.from({ length: n }, () => [Math.random(), rnd(-6, 6), rnd(-6, 6)]) };
    scene.add(p); fx.photons.push(p);
  }
  // impedance sparks at the electrode tips
  fx.sparks = new THREE.Points(new THREE.BufferGeometry().setFromPoints([m2w(0, 13.6, 8.2), m2w(6, 13.6, 8.2)]),
    new THREE.PointsMaterial({ size: 9, map: dotTexture(), color: '#ffb547', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(fx.sparks);
  // status light
  const a = Math.atan2(17.5, 24.5);
  fx.statusPos = m2w(40.6 * Math.cos(a), 40.6 * Math.sin(a), -5.2);
  fx.status = new THREE.PointLight('#45ff9a', 0, 90, 1.4); fx.status.position.copy(fx.statusPos); scene.add(fx.status);
  fx.statusDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: '#45ff9a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  fx.statusDot.scale.setScalar(16); fx.statusDot.position.copy(fx.statusPos); scene.add(fx.statusDot);
}
function makeSwarm(n, geo, mat, s0, s1, sumpR) {
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data = [];
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * 30, th = Math.random() * Math.PI * 2;
    const rs = Math.sqrt(Math.random()) * sumpR, ts = Math.random() * Math.PI * 2;
    data.push({
      start: new THREE.Vector3(r * Math.cos(th), rnd(16, 70), r * Math.sin(th)),
      end: new THREE.Vector3(SUMP.x + rs * Math.cos(ts), SUMP.y + rnd(0.4, 1.8), SUMP.z + rs * Math.sin(ts)),
      delay: Math.random() * 0.45, size: rnd(s0, s1), wob: Math.random() * 6.28,
    });
  }
  mesh.userData.data = data; mesh.frustumCulled = false; scene.add(mesh); return mesh;
}

// ------------------------------------------------------------ labels (exploded view + board hotspots)
const labels = [];
function addLabel(text, getWorld, chapters) {
  const el = document.createElement('div'); el.className = 'tag'; el.innerHTML = `<i></i><em>${text}</em>`; labelsEl.appendChild(el);
  labels.push({ el, getWorld, chapters });
}
function partCenter(name, dx = 0, dy = 0, dz = 0) {
  return () => {
    const o = parts[name]; if (!o) return null;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const c = o.geometry.boundingBox.getCenter(new THREE.Vector3()); const s = o.geometry.boundingBox.getSize(new THREE.Vector3());
    c.x += s.x / 2 + dx; c.y += dy; c.z += dz;
    return o.localToWorld(c);
  };
}
function buildLabels(pl) {
  const ex = [6.6, 7.4];
  addLabel('Clear PC chamber · 271 mL', partCenter('sample_chamber', 0, 0, 10), ex);
  addLabel('Drain probe', partCenter('drain_probe'), ex);
  addLabel('Sensor floor: cone + sump', partCenter('sensor_floor'), ex);
  addLabel('Fused-silica window', partCenter('fused_silica_window', 4), ex);
  addLabel('316L electrodes', partCenter('electrodes_316L', 8), ex);
  addLabel('350 + 380 nm filters', partCenter('bandpass_filter_350nm', 14), ex);
  addLabel('Electronics bay · USB-C', partCenter('electronics_bay'), ex);
  addLabel('500 mAh cell', partCenter('battery_500mAh'), ex);
  addLabel('Base cap', partCenter('base_cap'), ex);
  addLabel('FANG board', () => pcb ? pcb.localToWorld(new THREE.Vector3(35, 0, 1)) : null, ex);
  // board hotspots from the real placement (KiCad y-down -> model y-up)
  const hs = [['D3', 'UV-C LED 280 nm'], ['D4', '350 nm photodiode'], ['D7', '380 nm photodiode'], ['D5', 'GaN reference'],
              ['U10', 'ESP32-S3 + antenna'], ['U8', '24-bit ADC'], ['U9', 'AD5933 impedance'], ['U7', 'TIA 100 MΩ'], ['L1', '9 V boost'], ['J1', 'USB-C']];
  for (const [ref, txt] of hs) {
    const p = pl[ref]; if (!p) continue;
    addLabel(txt, () => pcb ? pcb.localToWorld(new THREE.Vector3(p.x, -p.y, 3)) : null, [7.35, 8.2]);
  }
}

// ------------------------------------------------------------ scroll -> story time T
const chapters = [...document.querySelectorAll('.chapter')];
const hero = document.querySelector('.hero');
function storyTime() {
  // T = chapter index + progress through it. Hero is chapter 0.
  const vh = innerHeight;
  const hr = hero.getBoundingClientRect();
  if (hr.bottom > vh * 0.5) return clamp(1 - (hr.bottom - vh * 0.5) / (hr.height), 0, 1) * 0.999;
  let T = 1;
  for (let i = 0; i < chapters.length; i++) {
    const r = chapters[i].getBoundingClientRect();
    const p = clamp((vh * 0.5 - r.top) / r.height);
    if (r.top < vh * 0.5) T = 1 + i + p;
  }
  return Math.min(T, chapters.length + 0.999);
}

// camera keyframes [position, target] per integer T (world mm)
const K = [
  [[150, 105, 175], [0, 30, 0]],     // 0 hero
  [[175, 65, -60], [0, 34, 0]],      // 1 Kilo
  [[95, 145, 125], [0, 38, 0]],      // 2 drain
  [[78, 58, 96], [3, 12, 0]],        // 3 settle
  [[46, 6, 56], [4, 0, 0]],          // 4 read
  [[128, 48, -118], [12, 6, -10]],   // 5 answer
  [[270, 95, 240], [0, 22, 0]],      // 6 inside
  [[24, 160, 92], [0, 62, 0]],       // 7 board
  [[24, 160, 92], [0, 62, 0]],
];
const cpos = new THREE.Vector3(), ctgt = new THREE.Vector3();
const DIST = [1.95, 1.75, 1.75, 1.95, 1.5, 1.5, 1.55, 1.45, 1.45];   // pull-back per chapter (frames the whole cup)
function cameraAt(T) {
  T = Math.max(0, T); const i = Math.floor(T), f = smooth((T - i - 0.45) / 0.55);   // hold while the card is read, then move
  const a = K[Math.min(i, K.length - 1)], b = K[Math.min(i + 1, K.length - 1)];
  ctgt.set(lerp(a[1][0], b[1][0], f), lerp(a[1][1], b[1][1], f), lerp(a[1][2], b[1][2], f));
  cpos.set(lerp(a[0][0], b[0][0], f), lerp(a[0][1], b[0][1], f), lerp(a[0][2], b[0][2], f));
  const d = lerp(DIST[Math.min(i, 8)], DIST[Math.min(i + 1, 8)], f) * (mobile ? 1.7 : 1);
  cpos.sub(ctgt).multiplyScalar(d).add(ctgt);
}
function setOffset() {
  const w = innerWidth, h = innerHeight;
  if (!mobile) camera.setViewOffset(w, h, -w * 0.17, 0, w, h); else camera.setViewOffset(w, h, 0, h * 0.16, w, h);
}

// ------------------------------------------------------------ frame
const names = ['FANG', 'KILO', 'DRAIN', 'SETTLE', 'READ', 'ANSWER', 'INSIDE', 'BOARD'];
let Tsm = 0, t0 = performance.now(), last = performance.now();
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const lightsEls = [...document.querySelectorAll('.lights span')];
function frame(now) {
  requestAnimationFrame(frame);
  const storyEl = document.getElementById('board');
  const past = storyEl.getBoundingClientRect().bottom < 0;
  document.body.classList.toggle('past-story', past);
  document.body.classList.toggle('in-story', !past && storyTime() >= 1);
  if (past) { labels.forEach(l => (l.el.style.opacity = 0)); return; }
  const time = (now - t0) / 1000;
  const T = storyTime();
  const dt = clamp((now - last) / 1000, 0, 0.25); last = now;
  Tsm += (T - Tsm) * (1 - Math.exp(-dt * 5));
  const t = Tsm;
  cameraAt(t);
  // idle sway in the hero
  const sway = (1 - smooth(t)) * 0.18;
  root.rotation.z = Math.sin(time * 0.25) * sway + (t < 1 ? -0.35 * (1 - t) : 0);
  camera.position.copy(cpos); camera.lookAt(ctgt);
  { const w = innerWidth, h = innerHeight;
    if (!mobile) camera.setViewOffset(w, h, -w * lerp(0.29, 0.17, smooth(t)), 0, w, h);
    else camera.setViewOffset(w, h, 0, h * lerp(-0.24, 0.2, smooth(t)), w, h); }

  if (fx.fuel) updateEffects(t, time);
  updateParts(t);
  updateHud(t, time);
  updateLabels(t);
  renderer.render(scene, camera);
}

function updateEffects(t, time) {
  // 2: fuel pours in; 3: settles; fuel stays while reading, drains away for the exploded view
  const pour = smooth((t - 1.75) / 0.9);
  const leave = smooth((t - 5.55) / 0.5);
  const level = 58 * pour * (1 - leave);
  fx.fuel.visible = level > 0.3;
  fx.fuel.scale.y = Math.max(level, 0.01);
  fx.fuel.position.set(0, 10 + level / 2, 0);
  const settle = clamp((t - 2.8) / 1.0);
  const tmp = new THREE.Vector3();
  for (const [mesh, isBug] of [[fx.drops, false], [fx.bugs, true]]) {
    const d = mesh.userData.data;
    const pos = isBug ? fx.glow.geometry.attributes.position : null;
    for (let i = 0; i < d.length; i++) {
      const q = d[i];
      const k = smooth((settle - q.delay) / 0.55);
      tmp.lerpVectors(q.start, q.end, k);
      tmp.y = Math.min(tmp.y, 10 + level - 1.5);
      if (k < 1) { tmp.x += Math.sin(time * 1.3 + q.wob) * 0.6 * (1 - k); tmp.z += Math.cos(time * 1.1 + q.wob) * 0.6 * (1 - k); }
      const visible = (level > (q.start.y - 10) * 0.9 || k > 0) && leave < 0.98;
      let s = visible ? q.size * (isBug ? 1 : (1 - 0.65 * k)) : 0.0001;
      tmpM.compose(tmp, tmpQ, tmpS.setScalar(s)); mesh.setMatrixAt(i, tmpM);
      if (pos) pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (pos) pos.needsUpdate = true;
  }
  fx.pool.scale.set(1, Math.max(0.01, smooth((t - 3.3) / 0.6) * (1 - leave)), 1);
  fx.pool.position.y = SUMP.y + fx.pool.scale.y;
  fx.pool.visible = fx.pool.scale.y > 0.02;
  // 4: read: UV chopped at 1 kHz (shown as a fast flicker), bugs glow, photons fly, electrodes spark
  const read = smooth((t - 3.75) / 0.35) * (1 - smooth((t - 4.85) / 0.3));
  const flick = 0.75 + 0.25 * Math.sin(time * 40);
  fx.beam.material.opacity = 0.28 * read * flick;
  fx.uvLight.intensity = 900 * read * flick;
  fx.bugs.material.emissiveIntensity = 2.4 * read;
  fx.glow.material.opacity = 0.85 * read * (0.8 + 0.2 * Math.sin(time * 9));
  for (const p of fx.photons) {
    const pos = p.geometry.attributes.position, u = p.userData;
    for (let i = 0; i < u.n; i++) {
      const [s0, ox, oz] = u.seeds[i]; const f = (s0 + time * 0.9) % 1;
      pos.setXYZ(i, lerp(SUMP.x + ox, u.pd.x, f), lerp(SUMP.y + 1.5, u.pd.y, f), lerp(SUMP.z + oz, u.pd.z, f));
    }
    pos.needsUpdate = true; p.material.opacity = 0.9 * read;
  }
  fx.sparks.material.opacity = read * (0.5 + 0.5 * Math.sin(time * 14)) ;
  // 5: answer: green -> amber -> red as you scroll
  const ans = clamp((t - 5) / 0.85);
  const on = smooth((t - 4.85) / 0.25) * (1 - smooth((t - 5.9) / 0.2));
  const col = ans < 0.34 ? '#45ff9a' : ans < 0.67 ? '#ffb547' : '#ff4d4d';
  fx.status.color.set(col); fx.status.intensity = 1600 * on;
  fx.statusDot.material.color.set(col); fx.statusDot.material.opacity = on;
  if (MAT.light_pipe) { MAT.light_pipe.emissive.set(col); MAT.light_pipe.emissiveIntensity = 2.5 * on; }
  const idx = on > 0.5 ? (ans < 0.34 ? 0 : ans < 0.67 ? 1 : 2) : -1;
  lightsEls.forEach((el, i) => el.classList.toggle('on', i === idx));
}

function updateParts(t) {
  // x-ray during READ so the board, LED and photodiodes show through
  const xr = smooth((t - 3.55) / 0.45) * (1 - smooth((t - 4.9) / 0.35));
  const xray = { electronics_bay: 0.1, base_cap: 0.1, sensor_floor: 0.28, optical_bench: 0.35, test_button_cap: 0.3, battery_500mAh: 0.25 };
  const ex = smooth((t - 5.9) / 0.8) * 1.35;
  const boardOnly = smooth((t - 6.75) / 0.5);
  for (const [name, o] of Object.entries(parts)) {
    const m = o.material, base = m.userData.baseOpacity;
    let op = base;
    if (xray[name] !== undefined) op = lerp(base, xray[name], xr);
    op *= 1 - boardOnly;
    m.opacity = op; m.depthWrite = op > 0.95 && base > 0.95;
    o.visible = op > 0.01;
    o.position.z = o.userData.base.z + o.userData.explode * ex;
  }
  if (pcb) {
    const rise = smooth((t - 6.8) / 0.8);
    pcb.position.z = -8.1 - 6 * ex * (1 - rise) + 70 * rise;
    pcb.rotation.z = -0.5 * rise;
    const op = 1;
    pcb.traverse(o => { if (o.isMesh && o.material) { o.material.opacity = op; } });
  }
}

function updateHud(t, time) {
  const ci = Math.min(7, Math.floor(t + 0.15));
  hud.ch.textContent = String(ci).padStart(2, '0'); hud.name.textContent = names[ci];
  const uv = t > 3.8 && t < 4.95;
  hud.uv.classList.toggle('on', uv); hud.uvs.textContent = uv ? 'PULSED 1 kHz' : 'OFF';
  hud.z.textContent = t < 3.4 ? '—' : t < 3.7 ? '2.8 GΩ' : '34.7 kΩ · WATER';
  const secs = Math.round(clamp((t - 2) / 3) * 60);
  hud.t.textContent = '00:' + String(secs).padStart(2, '0');
}

function updateLabels(t) {
  const w = innerWidth, h = innerHeight;
  for (const l of labels) {
    const vis = t > l.chapters[0] && t < l.chapters[1];
    if (!vis) { l.el.style.opacity = 0; continue; }
    const p = l.getWorld(); if (!p) continue;
    p.project(camera);
    if (p.z > 1) { l.el.style.opacity = 0; continue; }
    const x = (p.x * 0.5 + 0.5) * w, y = (-p.y * 0.5 + 0.5) * h;
    l.el.style.transform = `translate(${x}px, ${y}px) translate(-3px, -50%)`;
    l.el.style.opacity = 1;
  }
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; setOffset(); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
requestAnimationFrame(frame);

// ------------------------------------------------------------ hardware tab: interactive 3D board viewer
let viewer = null;
function startViewer() {
  if (viewer) return;
  const box = document.getElementById('viewer3d');
  const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r2.setPixelRatio(Math.min(devicePixelRatio, 2)); r2.outputColorSpace = THREE.SRGBColorSpace; r2.toneMapping = THREE.ACESFilmicToneMapping;
  box.appendChild(r2.domElement);
  const sc = new THREE.Scene(); sc.environment = scene.environment; sc.environmentIntensity = 0.7;
  sc.add(new THREE.HemisphereLight(0xffffff, 0x223, 0.8)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(60, 120, 80); sc.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 2000); cam.position.set(60, 110, 120);
  const ctl = new OrbitControls(cam, r2.domElement); ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 0.8; ctl.target.set(0, 0, 0);
  const g = new THREE.Group(); g.rotation.x = -Math.PI / 2; sc.add(g);
  loader.loadAsync('assets/models/fang-pcb.glb').then(b => {
    b.scene.scale.setScalar(1000); b.scene.position.set(-100, 100, 0); g.add(b.scene);
    new THREE.TextureLoader().load('assets/img/fang-pcb-top-1k.png', tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const top = new THREE.Mesh(new THREE.CircleGeometry(35, 96), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, metalness: 0.15 }));
      top.position.z = 1.62; g.add(top);
    });
    document.getElementById('viewer-loading').remove();
  });
  const fit = () => { const w = box.clientWidth, h = box.clientHeight; r2.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  addEventListener('resize', fit); fit();
  const tick = () => { requestAnimationFrame(tick); if (box.offsetParent === null) return; ctl.update(); r2.render(sc, cam); };
  tick();
  viewer = true;
}
const vio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) startViewer(); }), { rootMargin: '200px' });
vio.observe(document.getElementById('viewer3d'));
window.addEventListener('fang:tab', e => { if (e.detail === 't-3d') startViewer(); });
