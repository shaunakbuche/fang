// Offline bake rig: renders the Gatwick flight at a given scroll progress into fixed-size canvases, for the
// pre-rendered footage the site scrubs. It is not shipped: bake.html is deleted after baking.
//   #c  the view out of the windows, from the captain's seat (the cockpit is path-traced separately and laid over it)
//   #d  the three display units (PFD, ND, engine display) for the same instant
import './style.css';
import * as THREE from 'three';
import { FlightView } from './flight3d.js';
import { Cockpit, track } from './cockpit.js';
import { Displays } from './displays.js';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 1920), H = +(q.get('h') || 1080), FOV = +(q.get('fov') || 54), PX = +(q.get('px') || 0.31), PY = +(q.get('py') || 0.31);
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const tex = u => new Promise((ok, no) => new THREE.TextureLoader().load(u, ok, undefined, no));
const world = await fetch('./world.json').then(r => r.json());
world.maps = await Promise.all([tex('./ground_albedo.jpg'), tex('./ground_emis.jpg')]);
const flight = new FlightView(canvas, world);
const cockpit = new Cockpit(null);
flight.resize(W, H);
flight.renderer.setPixelRatio(1); flight.renderer.setSize(W, H, false); flight.composer.setPixelRatio(1); flight.composer.setSize(W, H);
flight.camera.fov = FOV;
flight.camera.setViewOffset(W, H, W * (0.5 - PX), H * (0.5 - PY), W, H);     // straight ahead sits at (PX, PY) of the frame
flight.camera.updateProjectionMatrix();
flight.uniforms.uScale.value = H / (2 * Math.tan(FOV * Math.PI / 360));
flight.bloom.strength = +(q.get('bloom') || 0);      // glow is added afterwards, round, in post.py
flight.clouds.material.uniforms.uAlpha.value = +(q.get('clouds') || 0.3);
flight.hemi.intensity = +(q.get('hemi') || 0.24); flight.moon.intensity = +(q.get('moon') || 0.2);
flight.landK = +(q.get('land') || 0.4);                 // the paint under the nose burns out otherwise
const night = new THREE.Color(q.get('haze') || '#1B1C2C'); flight.scene.fog.color.copy(night); flight.sky.material.uniforms.uHaze.value = night;
flight.uniforms.uBoost.value = +(q.get('boost') || 1.7); flight.uniforms.uMinPx.value = +(q.get('minpx') || 4.5);

const dcv = document.getElementById('d');
const displays = new Displays(dcv, track());
await document.fonts.load('600 20px "Atkinson Hyperlegible Next"');
Object.defineProperty(window, 'devicePixelRatio', { value: 1 });
displays.resize(3 * 512 + 28, 512, 3);

let last = 0;
window.renderFrame = (p, t) => {
  const dt = Math.max(0, Math.min(0.05, t - last)); last = t;
  const s = cockpit.state(p, dt);
  flight.render(s, p, t);
  displays.render(p, t, s);
  return { pitch: s.pitch, roll: s.roll, alt: s.alt, hd: s.hd };
};
window.bakeReady = true;
