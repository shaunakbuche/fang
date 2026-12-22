// The view out of the cockpit, in WebGL: a night airport and the towns around it, with bloom on the lights,
// haze with distance, a textured runway lit by the landing lights, moving traffic and a city-lit cloud deck.
// World units are metres. Runway 26L runs from z = 0 (threshold) to z = -3300 at x = 0; -z is west, +x is north.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const C = {
  white: [1, .93, .82], led: [.88, .91, 1], sodium: [1, .68, .36], warm: [1, .82, .58], blue: [.25, .45, 1],
  green: [.2, 1, .45], red: [1, .16, .1], yellow: [1, .82, .3], car: [1, .97, .9], tail: [1, .1, .06],
};
const HAZE = new THREE.Color('#2B2547');

// ---------------------------------------------------------------- shaders
const lightVert = `
  attribute float size; attribute vec3 color; attribute float phase; attribute float flash;
  uniform float uScale; uniform float uTime; uniform float uBoost; uniform float uMinPx; varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(1.0, -mv.z);
    float px = size * uScale / max(d, 150.0);
    float k = 1.0;
    if (flash > 0.5) k = 0.12 + 7.0 * step(fract(uTime * 2.0 - phase), 0.07);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.3 + phase * 40.0);
    float ext = exp(-d * 0.000033);
    vColor = color * k * mix(1.0, twinkle, smoothstep(3000.0, 12000.0, d)) * (0.18 + 0.82 * ext) * clamp(px / 1.6, 0.5, 1.0) * uBoost;
    float far = smoothstep(2500.0, 11000.0, d);
    vColor *= mix(1.0, 0.42, far * step(1.7, uMinPx));          // (film only) far lights pile up at the horizon
    gl_PointSize = clamp(px, mix(uMinPx, 1.6, far), 22.0);
    gl_Position = projectionMatrix * mv;
  }`;
const lightFrag = `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float halo = pow(max(0.0, 1.0 - r), 4.5);
    float core = exp(-r * r * 9.0);            // a round, soft dot at any size
    gl_FragColor = vec4(vColor * (halo * 0.3 + core * 1.8), 1.0);
  }`;
const carVert = `
  attribute vec3 dir; attribute float len; attribute float offs; attribute float speed; attribute vec3 color;
  uniform float uScale; uniform float uTime; varying vec3 vColor;
  void main() {
    vec3 p = position + dir * mod(offs + speed * uTime, len);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(1.0, -mv.z);
    float px = 1.4 * uScale / d;
    vColor = color * (0.2 + 0.8 * exp(-d * 0.00006)) * clamp(px / 1.6, 0.35, 1.0);
    gl_PointSize = clamp(px, 1.4, 20.0);
    gl_Position = projectionMatrix * mv;
  }`;
const skyFrag = `
  varying vec3 vDir; uniform vec3 uHaze; uniform vec2 uCity;
  void main() {
    vec3 nd = normalize(vDir);
    float h = nd.y;
    vec3 zen = vec3(0.008, 0.012, 0.035), mid = vec3(0.03, 0.04, 0.10);
    vec3 col = mix(uHaze * 1.1, mid, smoothstep(0.0, 0.12, h));
    col = mix(col, zen, smoothstep(0.12, 0.7, h));
    float toCity = max(dot(normalize(nd.xz), uCity), 0.0);                       // London sits on one horizon
    col += vec3(0.20, 0.105, 0.05) * exp(-max(h, 0.0) * 21.0) * (0.33 + 1.5 * toCity * toCity);
    gl_FragColor = vec4(col, 1.0);
  }`;
const cloudFrag = `
  varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform sampler2D uGlow; uniform vec3 uCam; uniform float uAlpha;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vW.xz * 0.00042 + vec2(uTime * 0.004, 0.0);
    float d = fbm(p) * 0.75 + fbm(p * 3.1) * 0.25;
    float a = smoothstep(0.55, 0.78, d);
    vec3 glow = texture2D(uGlow, vUv).rgb;
    vec3 col = vec3(0.05, 0.05, 0.09) + glow * vec3(1.0, 0.62, 0.34) * 0.55;
    float dist = length(vW.xz - uCam.xz);
    float fade = exp(-dist * 0.00007);
    gl_FragColor = vec4(mix(vec3(0.17, 0.15, 0.28), col, fade), a * 0.8 * (0.25 + 0.75 * fade) * uAlpha);
  }`;

// ---------------------------------------------------------------- textures
function runwayTexture() {
  const W = 1024, H = 4096, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const r = rng(11), m = H / 3300, X = x => W / 2 + x * W / 45, Z = z => H - z * m;   // z: metres from the threshold
  g.fillStyle = '#26282C'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 16000; k++) { const v = 31 + r() * 22; g.fillStyle = `rgba(${v},${v},${v + 4},.45)`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 3); }
  for (const z0 of [150, 3150]) { const gr = g.createLinearGradient(0, Z(z0 - 450), 0, Z(z0 + 450)); gr.addColorStop(0, 'rgba(10,10,12,0)'); gr.addColorStop(.5, 'rgba(10,10,12,.55)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.fillRect(X(-9), Z(z0 + 450), X(9) - X(-9), Z(z0 - 450) - Z(z0 + 450)); }
  for (const z0 of [330, 2970]) for (let k = 0; k < 420; k++) {                       // tyre rubber, streaked along the roll
    const x = (r() + r() - 1) * 7.5, z = z0 + (r() - .5) * 560, ln = 18 + r() * 80;
    g.fillStyle = `rgba(9,9,11,${.08 + r() * .13})`; g.fillRect(X(x), Z(z + ln), Math.max(2, W / 45 * (.5 + r() * .9)), Math.abs(Z(z) - Z(z + ln)));
  }
  g.fillStyle = '#D8D6CC'; g.globalAlpha = .92;
  const rect = (x1, x2, z1, z2) => g.fillRect(X(Math.min(x1, x2)), Z(Math.max(z1, z2)), Math.abs(X(x2) - X(x1)), Math.abs(Z(z1) - Z(z2)));
  rect(-21.5, -20.6, 0, 3300); rect(20.6, 21.5, 0, 3300);                                   // edge stripes
  for (const [z0, s] of [[0, 1], [3300, -1]]) {
    for (let i = 0; i < 8; i++) for (const sg of [-1, 1]) rect(sg * (3 + i * 2.3), sg * (4.8 + i * 2.3), z0 + s * 6, z0 + s * 36);   // threshold bars
    for (const sg of [-1, 1]) rect(sg * 8.5, sg * 14.5, z0 + s * 400, z0 + s * 455);                                               // aiming point
    for (const zz of [150, 300, 550, 700, 850]) for (const sg of [-1, 1]) for (const k of [0, 1, 2].slice(0, zz < 400 ? 3 : zz < 700 ? 2 : 1)) rect(sg * (6 + k * 2.6), sg * (7.6 + k * 2.6), z0 + s * zz, z0 + s * (zz + 22));
  }
  for (let z = 70; z < 3230; z += 50) rect(-.45, .45, z, z + 30);                              // centreline
  const num = (txt, z0, flip) => {                                                                // runway designators
    g.save(); g.translate(W / 2, Z(z0)); if (flip) g.rotate(Math.PI); g.scale(1, 2.8); g.font = '900 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 0); g.restore();
  };
  num('26L', 70, false); num('08R', 3230, true);
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function glowTexture(towns, roads, size, extent) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  const P = (x, z) => [(x / extent + .5) * size, (z / extent + .5) * size];
  g.globalCompositeOperation = 'lighter';
  for (const t of towns) {
    const [x, y] = P(t.x, t.z), r = t.r / extent * size * 1.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${.5 * t.d})`); gr.addColorStop(.5, `rgba(255,255,255,${.18 * t.d})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round';
  for (const rd of roads) if (rd.lit) { const [a, b] = P(rd.x, rd.z), [c2, d] = P(rd.x + rd.dx * rd.len, rd.z + rd.dz * rd.len); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = Math.max(1, 140 / extent * size); g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}
function windowsTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), r = rng(5);
  g.fillStyle = '#0A0B10'; g.fillRect(0, 0, 256, 64);
  for (let y = 6; y < 60; y += 10) for (let x = 4; x < 252; x += 7) if (r() < .4) { const v = r(); g.fillStyle = v < .7 ? `rgba(255,214,150,${.6 + r() * .4})` : `rgba(200,225,255,${.6 + r() * .4})`; g.fillRect(x, y, 4, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- the world
export class FlightView {
  constructor(canvas, world = null) {       // world: the OpenStreetMap night map of the area (offline film only)
    this.world = world;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(HAZE, 0.000062);
    this.camera = new THREE.PerspectiveCamera(50, 1, 1, 70000); this.camera.rotation.order = 'YXZ';
    this.uniforms = { uScale: { value: 600 }, uTime: { value: 0 }, uBoost: { value: 1 }, uMinPx: { value: 1.6 } };
    this.build();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
    this.composer = new EffectComposer(R, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.42, 0.62);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }
  points(list, extra) {     // list: [x, y, z, colour, size, phase, flash]
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), fl = new Float32Array(n);
    list.forEach(([x, y, z, c, s, p = 0, f = 0], i) => { pos.set([x, y, z], i * 3); col.set(c, i * 3); size[i] = s; ph[i] = p; fl[i] = f; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1)); g.setAttribute('flash', new THREE.BufferAttribute(fl, 1));
    const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: lightVert, fragmentShader: lightFrag, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, ...extra });
    const p = new THREE.Points(g, m); p.frustumCulled = false; this.scene.add(p); return p;
  }
  build() {
    const S = this.scene, r = rng(2020), L = [];
    const W = this.world; let proc = false;
    const inOsm = (x, z) => W && Math.abs(x - W.cx) < W.ext / 2 && Math.abs(z - W.cz) < W.ext / 2;
    const add = (x, y, z, c, s, p, f) => { if (!(proc && inOsm(x, z))) L.push([x, y, z, c, s, p, f]); };
    // sky, stars
    const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uHaze: { value: HAZE }, uCity: { value: new THREE.Vector2(30000, 9000).normalize() } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }', fragmentShader: skyFrag }));
    sky.renderOrder = -10; S.add(sky); this.sky = sky;
    const st = []; for (let k = 0; k < 900; k++) { const az = r() * 6.283, el = Math.asin(.06 + r() * .94); st.push(Math.cos(el) * Math.sin(az) * 50000, Math.sin(el) * 50000, -Math.cos(el) * Math.cos(az) * 50000); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#C9D4FF', size: 1.3, sizeAttenuation: false, fog: false, transparent: true, opacity: .75, depthWrite: false }));
    this.stars.frustumCulled = false; S.add(this.stars);

    proc = true;
    // towns (Crawley to the south, Horley to the north, more around), and roads
    const towns = [{ x: -4200, z: 1500, r: 3200, d: 1 }, { x: 2600, z: 2200, r: 1500, d: .85 }, { x: -1500, z: -9500, r: 1600, d: .8 }, { x: 6500, z: -6000, r: 1800, d: .8 },
      { x: -9000, z: 7000, r: 2200, d: .9 }, { x: 9000, z: 9000, r: 1700, d: .75 }, { x: -12000, z: -6000, r: 2600, d: .9 }, { x: 14000, z: -1000, r: 2000, d: .7 }];
    for (let k = 0; k < 20; k++) { let x, z; do { x = (r() - .5) * 52000; z = (r() - .5) * 52000; } while (Math.hypot(x, z + 1600) < 3500); towns.push({ x, z, r: 250 + r() * 700, d: .5 + r() * .4 }); }
    for (const t of towns) {
      const ang = r() * Math.PI, sp = 90 + r() * 60, ca = Math.cos(ang), sa = Math.sin(ang);
      for (let a = -t.r; a <= t.r; a += sp) for (const swap of [0, 1]) {         // streets: lit in whole blocks, so they read as lines
        for (let b0 = -t.r; b0 <= t.r; b0 += 170) {
          const um = swap ? b0 + 85 : a, vm = swap ? a : b0 + 85, rr = Math.hypot(um, vm) / t.r;
          if (rr > 1 || r() > (1 - rr * rr) * 1.25 * t.d) continue;
          const col = r() < .5 ? C.led : C.sodium;
          for (let b = b0; b < b0 + 170; b += 34) {
            const bend = Math.sin(b * .0016 + t.x * .001 + a * .011) * 30 + (r() - .5) * 7;
            const u = swap ? b : a + bend, v = swap ? a + bend : b;
            const x = t.x + u * ca - v * sa, z = t.z + u * sa + v * ca; if (Math.abs(x) < 800 && z < 900 && z > -4100) continue;
            add(x, 6, z, col, 2.1, r());
          }
        }
      }
      const nb = Math.round(t.r * t.r / 5200 * t.d);                                // windows and porch lights
      for (let k = 0; k < nb; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * t.r, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (Math.abs(x) < 800 && z < 900 && z > -4100) continue; add(x, 3 + r() * 9, z, C.warm, .9 + r() * .6, r()); }
    }
    for (let k = 0; k < 90; k++) { const x = (r() - .5) * 56000, z = (r() - .5) * 56000; if (Math.hypot(x, z + 1600) < 2500) continue; add(x, 4, z, C.warm, 1.4, r()); }   // farms
    const roads = [{ x: -30000, z: 1700, dx: 1, dz: 0, len: 62000, lit: true },        // the M23 corridor, just east of the field
      { x: 6000, z: 4200, dx: -1, dz: 0, len: 30000, lit: true }, { x: 22000, z: -1500, dx: -.6, dz: .8, len: 26000, lit: false },
      { x: -8000, z: -24000, dx: .2, dz: 1, len: 48000, lit: true }, { x: -26000, z: 5000, dx: 1, dz: -.1, len: 50000, lit: false }];
    for (let k = 0; k < 8; k++) { const a = r() * 6.283; roads.push({ x: (r() - .5) * 40000, z: (r() - .5) * 40000, dx: Math.cos(a), dz: Math.sin(a), len: 8000 + r() * 16000, lit: r() < .3 }); }
    // London: 18,000 lights over a stretched oval 30 to 45 km north, cut by the dark ribbon of the Thames
    const LON = { x: 30000, z: 9000, r: 12000 };
    const thames = z => 1400 * Math.sin(z / 5200) + 600 * Math.sin(z / 1700 + 2.0);
    for (let k = 0; k < 15000; k++) {
      const a = r() * 6.283, d0 = Math.pow(r(), .62) * LON.r;
      const x = LON.x + Math.cos(a) * d0, z = LON.z + Math.sin(a) * d0 * 1.45;
      if (Math.abs(x - (LON.x + thames(z - LON.z))) < 420) continue;
      add(x, 5 + r() * 18, z, r() < .66 ? C.sodium : r() < .5 ? C.led : C.warm, 1.5 + r() * 1.1, r());
    }
    for (let i = 0; i < 12; i++) {                                                     // arterial roads radiating out
      const a = i / 12 * 6.283 + r() * .3, ca2 = Math.cos(a), sa2 = Math.sin(a);
      for (let s2 = 800; s2 < LON.r * (1.05 + r() * .55); s2 += 55) {
        const x = LON.x + ca2 * s2, z = LON.z + sa2 * s2 * 1.4;
        if (Math.abs(x - (LON.x + thames(z - LON.z))) < 380) continue;
        add(x, 9, z, C.sodium, 2.3, r());
      }
    }
    for (let k = 0; k < 14; k++) {                                                     // tower-top beacons by the river bend
      const x = LON.x + 1200 + r() * 2600 - 1300, z = LON.z + 2200 + (r() - .5) * 2400;
      add(x, 60 + r() * 190, z, C.red, 1.9, r(), r() < .5 ? 1 : 0);
    }
    towns.push({ x: LON.x, z: LON.z, r: 13500, d: .62 });                             // its glow on the ground and the clouds
    for (const rd of roads) { const n = Math.hypot(rd.dx, rd.dz); rd.dx /= n; rd.dz /= n;
      if (rd.lit) for (let s = 0; s < rd.len; s += 40) for (const sd of [-14, 14]) { const x = rd.x + rd.dx * s - rd.dz * sd, z = rd.z + rd.dz * s + rd.dx * sd; if (Math.abs(x) < 900 && z < 1000 && z > -4200) continue; add(x, 10, z, C.sodium, 2.6, r()); } }
    proc = false;
    if (W) {   // the real map replaces the made-up towns and roads inside its square
      for (let i = towns.length - 1; i >= 0; i--) if (inOsm(towns[i].x, towns[i].z)) towns.splice(i, 1);
      towns.push(...W.towns.map(t => ({ ...t, osm: true }))); roads.length = 0;
    }
    this.roads = roads; this.towns = towns;

    // the airport: runway, approach, taxiways, apron
    for (let z = 0; z >= -3300; z -= 60) for (const x of [-23, 23]) add(x, .5, z, z < -2700 ? C.yellow : C.white, 1.7, r());
    for (let z = -7.5; z >= -3300; z -= 15) add(0, .2, z, z < -3000 ? C.red : z < -2400 ? (Math.round(z / 15) % 2 ? C.red : C.white) : C.white, 1.05, r());
    for (let z = -60; z >= -900; z -= 30) for (const x of [-15, -12, -9, 9, 12, 15]) { add(x, .2, z, C.white, 1.3, r()); add(x, .2, -3300 - z, C.white, 1.3, r()); }
    for (let x = -24; x <= 24; x += 3) { add(x, .4, 1.5, C.green, 1.9, r()); add(x, .4, -3301.5, C.red, 1.8, r()); }
    let k = 0;
    for (let z = 30; z <= 900; z += 30) { for (let x = -6; x <= 6; x += 3) add(x, 1, z, C.white, 1.9, r()); add(0, 1.6, z, C.white, 2.7, 1 - (k++ / 30), 1); }   // approach + the rabbit
    for (let x = -30; x <= 30; x += 3) add(x, 1, 300, C.white, 1.9, r());
    this.papiAt = L.length; for (let i = 0; i < 4; i++) add(-40 - i * 9, .8, -320, C.white, 2.5, 0);
    if (!W) {
    for (let z = 80; z >= -3350; z -= 30) { add(182, .2, z, C.green, 1.0, r()); add(168, .3, z, C.blue, 1.15, r()); add(196, .3, z, C.blue, 1.15, r()); }
    for (const zc of [-250, -900, -1600, -2300, -3100]) for (let x = 30; x <= 175; x += 15) add(x, .2, zc, C.green, 1.2, r());
    for (let n = 0; n < 70; n++) add(320 + r() * 620, 22, -450 - r() * 2150, C.warm, 4.5, r());              // apron masts
    for (let n = 0; n < 500; n++) add(300 + r() * 700, 1 + r() * 6, -400 - r() * 2250, r() < .5 ? C.warm : C.led, 1.5, r());
    }
    if (W) {
      const T = { sod: [C.sodium, 2.2, 7], led: [C.led, 2.2, 7], warm: [C.warm, 1.5, 4], cool: [C.led, 2.7, 9], green: [C.green, 1.05, .2], amber: [C.yellow, 1.2, .3], mast: [C.warm, 4.6, 24] };
      for (const k in T) { const v = W.lights[k] || [], [col, size, y] = T[k]; for (let i = 0; i < v.length; i += 2) L.push([v[i], y, v[i + 1], col, size * (1.25 + r() * .5), r()]); }
    }
    this.lights = this.points(L);

    // ground: dark land with the towns' glow painted in
    const EXT = 92000;
    const glow = glowTexture(W ? towns.filter(t => !t.osm) : towns, roads, 1024, EXT);
    const cloudGlow = W ? glowTexture(towns, roads, 1024, EXT) : glow;
    if (W && W.maps) {     // the mapped square: fields, woods and roads in grey, with the light they catch painted in
      const [alb, emi] = W.maps; alb.colorSpace = emi.colorSpace = THREE.SRGBColorSpace; alb.anisotropy = emi.anisotropy = 8;
      const g2 = new THREE.Mesh(new THREE.PlaneGeometry(W.ext, W.ext), new THREE.MeshStandardMaterial({ map: alb, roughness: 1, emissive: new THREE.Color('#FFFFFF'), emissiveMap: emi, emissiveIntensity: .75 }));
      g2.rotation.x = -Math.PI / 2; g2.position.set(W.cx, .02, W.cz); S.add(g2); this.mapGround = g2;
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(EXT, EXT), new THREE.MeshStandardMaterial({ color: '#0C0E12', roughness: 1, emissive: new THREE.Color('#FFA866'), emissiveMap: glow, emissiveIntensity: .2 }));
    ground.rotation.x = -Math.PI / 2; S.add(ground);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(45, 3300), new THREE.MeshStandardMaterial({ map: runwayTexture(), roughness: .82, metalness: 0 }));
    rw.rotation.x = -Math.PI / 2; rw.position.set(0, .05, -1650); S.add(rw);
    if (!W) {
    const tw = new THREE.MeshStandardMaterial({ color: '#202227', roughness: .9 });
    const twy = new THREE.Mesh(new THREE.PlaneGeometry(23, 3450), tw); twy.rotation.x = -Math.PI / 2; twy.position.set(182, .04, -1640); S.add(twy);
    for (const zc of [-250, -900, -1600, -2300, -3100]) { const c2 = new THREE.Mesh(new THREE.PlaneGeometry(160, 23), tw); c2.rotation.x = -Math.PI / 2; c2.position.set(102, .04, zc); S.add(c2); }
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(720, 2300), new THREE.MeshStandardMaterial({ color: '#2C2E33', roughness: .85, emissive: '#FFE2B0', emissiveIntensity: .1 }));
    apron.rotation.x = -Math.PI / 2; apron.position.set(650, .03, -1525); S.add(apron);
    const win = windowsTexture();
    for (const [x, z, w, d, h] of [[880, -900, 120, 420, 22], [900, -2000, 140, 520, 26], [760, -2800, 90, 200, 14]]) {
      const tex = win.clone(); tex.needsUpdate = true; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(d / 120, 1);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: '#0E1015', roughness: .7, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: .7 }));
      b.position.set(x, h / 2, z); S.add(b);
    }
    } else {
      const win = windowsTexture();
      for (const [x, z, w, d, h] of W.boxes) {
        const tex = win.clone(); tex.needsUpdate = true; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 120)), 1);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: '#0E1015', roughness: .7, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: h > 20 ? .8 : .35 }));
        b.position.set(x, h / 2, z); S.add(b);
      }
    }
    // cloud deck at about 3,500 ft, lit from below by the towns
    const clouds = new THREE.Mesh(new THREE.PlaneGeometry(EXT, EXT), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: this.uniforms.uTime, uGlow: { value: cloudGlow }, uCam: { value: new THREE.Vector3() }, uAlpha: { value: 1 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: cloudFrag }));
    clouds.rotation.x = -Math.PI / 2; clouds.position.y = 1050; S.add(clouds); this.clouds = clouds;
    // moving traffic on every road
    const cars = []; for (const rd of roads) { const n = Math.round(rd.len / 260); for (let i = 0; i < n; i++) { const dir = i % 2 ? 1 : -1, sd = dir * 4; cars.push([rd.x - rd.dz * sd + (dir < 0 ? rd.dx * rd.len : 0), rd.z + rd.dx * sd + (dir < 0 ? rd.dz * rd.len : 0), rd.dx * dir, rd.dz * dir, rd.len, r() * rd.len, 22 + r() * 10, dir > 0 ? C.car : C.tail]); } }
    if (W) for (const [x, z, dx, dz, len, kind] of W.cars) { const n = kind > 1 ? Math.max(1, Math.round(len / 70)) : (r() < .5 ? 1 : 0);
      for (let i = 0; i < n; i++) { const dir = r() < .5 ? 1 : -1, sd = dir * 3.5; cars.push([x - dz * sd + (dir < 0 ? dx * len : 0), z + dx * sd + (dir < 0 ? dz * len : 0), dx * dir, dz * dir, len, r() * len, 20 + r() * 12, dir > 0 ? C.car : C.tail]); } }
    const cg = new THREE.BufferGeometry(), N = cars.length;
    const at = (k, s) => new THREE.BufferAttribute(new Float32Array(N * s), s);
    ['position', 'dir', 'color'].forEach(a => cg.setAttribute(a, at(a, 3))); ['len', 'offs', 'speed'].forEach(a => cg.setAttribute(a, at(a, 1)));
    cars.forEach(([x, z, dx, dz, len, o, sp, col], i) => { cg.attributes.position.setXYZ(i, x, 1.5, z); cg.attributes.dir.setXYZ(i, dx, 0, dz); cg.attributes.color.setXYZ(i, ...col); cg.attributes.len.setX(i, len); cg.attributes.offs.setX(i, o); cg.attributes.speed.setX(i, sp); });
    this.cars = new THREE.Points(cg, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: carVert, fragmentShader: lightFrag, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.cars.frustumCulled = false; S.add(this.cars);
    // light: a faint moon, and the two landing lights that ride with the camera
    this.hemi = new THREE.HemisphereLight('#3A4A7A', '#05060A', .12); S.add(this.hemi);
    const moon = this.moon = new THREE.DirectionalLight('#9FB0FF', .15); moon.position.set(-3000, 6000, 2000); S.add(moon);
    this.land = [-1.6, 1.6].map(off => { const sp = new THREE.SpotLight('#FFF4E0', 0, 900, .3, .65, 2); sp.userData.off = off; S.add(sp, sp.target); return sp; });
  }
  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1, 1600 / Math.max(w, 1));   // the bloom hides the lower resolution
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 3, h / 3);
    this.camera.aspect = w / h; this.camera.fov = w / h < .9 ? 64 : 50;
    this.camera.setViewOffset(w, h, w * (.5 - .31), h * (.5 - .4), w, h);       // captain's seat: look-ahead point at 31% across, 40% down
    this.camera.updateProjectionMatrix();
    this.uniforms.uScale.value = h / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    this.w = w; this.h = h;
  }
  render(s, p, t) {
    const cam = this.camera, [x, y, z] = s.C;
    cam.position.set(x, y, z); cam.rotation.set(s.pitch, -s.hd, -s.roll);
    this.uniforms.uTime.value = t;
    this.clouds.material.uniforms.uCam.value.copy(cam.position);
    // PAPI: white above its angle, red below
    const col = this.lights.geometry.attributes.color, TH = [3.5, 3.17, 2.83, 2.5];
    for (let i = 0; i < 4; i++) { const el = Math.atan2(y - .8, Math.hypot(x + 40 + i * 9, z + 320)) * 180 / Math.PI; col.setXYZ(this.papiAt + i, ...(el > TH[i] ? C.white : C.red)); }
    col.needsUpdate = true;
    // landing lights on low over the runway heading
    const on = Math.cos(s.hd) > .7 ? Math.max(0, Math.min(1, 1 - (y - 4.5) / 120)) : 0;
    const f = new THREE.Vector3(); cam.getWorldDirection(f);
    for (const sp of this.land) {
      sp.intensity = on * 1900 * (this.landK || 1);
      sp.position.set(x + Math.cos(s.hd) * sp.userData.off, y - 1.5, z + Math.sin(s.hd) * sp.userData.off);
      sp.target.position.set(sp.position.x + f.x * 120, sp.position.y + f.y * 120 - 9, sp.position.z + f.z * 120);
    }
    this.composer.render();
  }
}
