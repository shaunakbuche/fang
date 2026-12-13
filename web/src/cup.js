// Builds the comic FANG cup (CAD parts + the real KiCad board) for a scene.
import * as THREE from 'three';
import { loadGLTF, loadTexture } from './assets.js';
import { toon, outline, inkEdges } from './toon.js';

// Explainer colours (the real product is black acetal; colour blocks make the parts readable)
export const PARTS = {
  sample_chamber:        { color: '#CFF1FF', opacity: 0.3, ink: 0.55, explode: 34 },
  sensor_floor:          { color: '#3FA7F5', ink: 0.55, explode: 16 },
  fused_silica_window:   { color: '#F4FDFF', opacity: 0.75, ink: 0.3, explode: 12 },
  window_oring:          { color: '#FF7A45', ink: 0.2, explode: 8 },
  electrodes_316L:       { color: '#D7DEE8', ink: 0.18, explode: 10 },
  chamber_oring:         { color: '#FF7A45', ink: 0.25, explode: 26 },
  optical_bench:         { color: '#7B5CFF', ink: 0.35, explode: -2 },
  bandpass_filter_350nm: { color: '#C7B8FF', ink: 0.25, explode: 4 },
  bandpass_filter_380nm: { color: '#9EDBFF', ink: 0.25, explode: 5 },
  electronics_bay:       { color: '#FFD23F', ink: 0.55, explode: -16 },
  battery_500mAh:        { color: '#FF8FB1', ink: 0.4, explode: -30 },
  test_button_cap:       { color: '#FF4B3E', ink: 0.3, explode: -12 },
  light_pipe:            { color: '#2EC97F', ink: 0.25, explode: -4 },
  base_cap:              { color: '#34457A', ink: 0.55, explode: -44 },
  probe_arm:             { color: '#34457A', ink: 0.45, explode: 40 },
  drain_probe:           { color: '#F4B740', ink: 0.35, explode: 52 },
};
export const EXPLODE_SCALE = 1.3;
export const BOARD_EXPLODE = -6;

export async function buildCup() {
  const [cupG, boardG, tex] = await Promise.all([loadGLTF('models/cup.glb'), loadGLTF('models/board.glb'), loadTexture('img/board-top.webp')]);
  const root = new THREE.Group();
  const parts = {};
  const cup = cupG.scene.clone(true);
  const meshes = [];
  cup.traverse(o => { if (o.isMesh) meshes.push(o); });   // collect first: outline() adds child meshes
  for (const o of meshes) {
    if (!PARTS[o.name] && PARTS[o.parent?.name]) o.name = o.parent.name;   // multi-primitive fallback
    const p = PARTS[o.name];
    if (!p) { o.visible = false; continue; }
    o.material = toon(p.color, p.opacity ?? 1);
    o.userData.baseY = o.position.y;
    o.userData.explode = p.explode;
    if ((p.opacity ?? 1) < 1) inkEdges(o); else outline(o, p.ink);
    parts[o.name] = o;
  }
  root.add(cup);

  // the real board: glTF from KiCad STEP is metres, Z-up, centred at KiCad (100, -100) mm
  const board = new THREE.Group();
  const b = boardG.scene.clone(true);
  b.scale.setScalar(1000);
  b.rotation.x = -Math.PI / 2;
  b.position.set(-100, 0, -100);
  b.traverse(o => {
    if (!o.isMesh) return;
    const c = o.material.color ? o.material.color.clone() : new THREE.Color('#888');
    const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), Math.min(0.75, hsl.l * 1.25 + 0.06));
    o.material = toon(c);
  });
  board.add(b);
  const top = new THREE.Mesh(new THREE.CircleGeometry(35, 96), new THREE.MeshToonMaterial({ map: tex, transparent: true }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 1.63;
  board.add(top);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(35, 0.55, 6, 96), new THREE.MeshBasicMaterial({ color: '#0E1A40' }));
  edge.rotation.x = -Math.PI / 2; edge.position.y = 0.8;
  board.add(edge);
  board.position.y = -8.1;
  board.userData.baseY = -8.1;
  root.add(board);
  return { root, parts, board };
}

export function applyExplode(cup, e) {
  for (const o of Object.values(cup.parts)) o.position.y = o.userData.baseY + o.userData.explode * EXPLODE_SCALE * e;
  cup.board.position.y = cup.board.userData.baseY + BOARD_EXPLODE * EXPLODE_SCALE * e;
}

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb6d9', 1.4));
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(140, 260, 180); scene.add(key);
  const fill = new THREE.DirectionalLight('#fff3c4', 0.8); fill.position.set(-200, 80, -120); scene.add(fill);
}
