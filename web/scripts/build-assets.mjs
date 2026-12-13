// Compress the 3D models for the web: meshopt geometry compression + quantisation.
// Cup keeps one node per part (hotspots need them). Board meshes are merged by material and simplified.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, flatten, join, weld, simplify, quantize, prune, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function pack(src, dst, steps, q = true) {
  const doc = await io.read(src);
  await doc.transform(...steps, ...(q ? [quantize({ quantizePosition: 14, quantizeNormal: 10 })] : []), prune());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(dst, doc);
  const b = getBounds(doc.getRoot().listScenes()[0]);
  console.log(dst, (fs.statSync(src).size / 1024).toFixed(0) + ' kB ->', (fs.statSync(dst).size / 1024).toFixed(0) + ' kB',
    'bounds', b.min.map(v => +v.toFixed(3)), b.max.map(v => +v.toFixed(3)));
}
// cup: no quantisation, so outline widths stay in millimetres in every part's local space
await pack('../mechanical/out/fang_cup_web.glb', 'public/models/cup.glb', [dedup(), join({ keepNamed: true }), weld()], false);
await pack('../hardware/outputs/fang-pcb.glb', 'public/models/board.glb',
  [dedup(), flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.0008 })]);
fs.copyFileSync('../hardware/outputs/placement.json', 'public/models/placement.json');
