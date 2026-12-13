// Comic look: 3-step toon shading and inverted-hull ink outlines.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK = new THREE.Color('#0E1A40');
let grad;
export function gradientMap() {
  if (grad) return grad;
  grad = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;
  return grad;
}

export function toon(color, opacity = 1) {
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: gradientMap(), transparent: true, opacity });
  m.depthWrite = opacity >= 1;
  m.userData.base = opacity;
  return m;
}

// Inverted hull: a back-face copy pushed out along smooth normals, drawn in ink.
const hullCache = new WeakMap();
export function outline(mesh, width = 0.5) {
  let g = hullCache.get(mesh.geometry);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', mesh.geometry.attributes.position.clone());
    if (mesh.geometry.index) g.setIndex(mesh.geometry.index.clone());
    g = mergeVertices(g, 1e-3);
    g.computeVertexNormals();
    hullCache.set(mesh.geometry, g);
  }
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, transparent: true, opacity: 1 });
  m.userData.base = 1;
  m.onBeforeCompile = s => {
    s.uniforms.uW = { value: width };
    s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uW;');
  };
  m.customProgramCacheKey = () => 'hull' + width;
  const hull = new THREE.Mesh(g, m);
  hull.name = mesh.name + '_ink';
  hull.raycast = () => {};
  mesh.add(hull);
  return hull;
}

// Fade a mesh (and its outline) without depth-sorting artefacts at full opacity.
export function setOpacity(mesh, k) {
  const m = mesh.material, base = m.userData.base ?? 1;
  m.opacity = base * k;
  m.depthWrite = m.opacity >= 0.99;
  mesh.visible = m.opacity > 0.01;
  const hull = mesh.children.find(c => c.name.endsWith('_ink'));
  if (hull) { hull.material.opacity = k < 1 ? k * 0.6 : 1; hull.material.depthWrite = k >= 0.99; hull.visible = k > 0.02; }
}

// Glass parts: crisp ink edges instead of a hull (a hull would show through the glass as a solid block).
export function inkEdges(mesh, angle = 35) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.85 }));
  l.name = mesh.name + '_ink';
  l.raycast = () => {};
  mesh.add(l);
  return l;
}
