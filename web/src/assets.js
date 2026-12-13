// Shared 3D asset loading: one GLTFLoader with the meshopt decoder, promises cached per URL.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
export const BASE = import.meta.env.BASE_URL;
export function loadGLTF(path) {
  if (!cache.has(path)) cache.set(path, loader.loadAsync(BASE + path));
  return cache.get(path);
}
const texCache = new Map();
export function loadTexture(path) {
  if (!texCache.has(path)) {
    texCache.set(path, new THREE.TextureLoader().loadAsync(BASE + path).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));
  }
  return texCache.get(path);
}
let placement;
export function loadPlacement() { return (placement ||= fetch(BASE + 'models/placement.json').then(r => r.json())); }
