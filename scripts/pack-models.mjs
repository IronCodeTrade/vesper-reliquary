// Re-compress baked (vertex-coloured) GLBs with meshopt. Input: /tmp/decoded/<name>-col.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
for (const n of ['player','reliquary','wisp','tree','crystal','seed']) {
  const doc = await io.read(`/tmp/decoded/${n}-col.glb`);
  await doc.transform(
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, pattern: /^(POSITION|NORMAL|TEXCOORD_\d|COLOR_\d|JOINTS_\d|WEIGHTS_\d)$/ }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await io.write(`public/models/${n}.glb`, doc);
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  console.log(n, 'tris', tris, 'raw', fs.statSync(`models-raw/${n}.glb`).size, 'final', fs.statSync(`public/models/${n}.glb`).size, 'attrs', Object.keys(doc.getRoot().listMeshes()[0].listPrimitives()[0].listAttributes().reduce((o,a,i)=>o,{})));
  console.log('  ', doc.getRoot().listMeshes()[0].listPrimitives()[0].listSemantics().join(','));
}
