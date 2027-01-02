// node serrer.mjs <brut.glb> <sortie.glb> : clés inutiles retirées, sommets rangés, nombres courts, compression meshopt.
// Paquets : @gltf-transform/{core,extensions,functions} et meshoptimizer, cherchés dans VITRINE_PAQUETS (hors dépôt).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const ici = createRequire(path.join(path.resolve(process.env.VITRINE_PAQUETS || '.'), 'x.js'));
const prendre = async (n) => import(pathToFileURL(ici.resolve(n)).href);
const { NodeIO } = await prendre('@gltf-transform/core');
const { ALL_EXTENSIONS } = await prendre('@gltf-transform/extensions');
const { resample, reorder, quantize, prune, dedup } = await prendre('@gltf-transform/functions');
const { EXTMeshoptCompression } = await prendre('@gltf-transform/extensions');
const { MeshoptEncoder, MeshoptDecoder } = await prendre('meshoptimizer');
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [, , entree, sortie] = process.argv;
const doc = await io.read(entree);
await doc.transform(
  dedup({ propertyTypes: ['Accessor'] }),
  resample({ tolerance: 2e-4 }),
  prune({ keepExtras: true, keepLeaves: true, keepAttributes: true }),
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12, quantizeColor: 8, quantizeWeight: 8, quantizeGeneric: 12, pattern: /^(?!_PEIGNE)/ }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(sortie, doc);
console.log(path.basename(sortie), fs.statSync(entree).size, '->', fs.statSync(sortie).size, 'octets');
