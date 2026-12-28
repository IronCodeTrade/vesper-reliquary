import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, normals, quantize, meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'fs';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// target triangle counts chosen for on-screen size and instance count
const targets = { tree: 45000, crystal: 30000, seed: 14000, reliquary: 40000, player: 35000, wisp: 22000 };
fs.mkdirSync('public/models', { recursive: true });
for (const [name, target] of Object.entries(targets)) {
  const doc = await io.read(`models-raw/${name}.glb`);
  let before = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) before += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  await doc.transform(dedup(), prune(), weld({ tolerance: 0.0001 }));
  let welded = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) welded += (p.getIndices()?.getCount() ?? 0) / 3;
  const ratio = Math.min(1, target / welded);
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.004, lockBorder: false }));
  let after = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) after += (p.getIndices()?.getCount() ?? 0) / 3;
  await doc.transform(weld({ tolerance: 0.00001 }), normals({ overwrite: true }), quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(`public/models/${name}.glb`, doc);
  const size = fs.statSync(`public/models/${name}.glb`).size;
  console.log(name, 'tris', before, '-> welded', welded, '->', after, 'bytes', fs.statSync(`models-raw/${name}.glb`).size, '->', size);
}
