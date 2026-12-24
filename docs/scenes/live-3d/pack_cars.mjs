// The cars for the streets, after pack.mjs: TOOLS=... node pack_cars.mjs ../out/cars <website>/public/scenes/site-jobs
import { createRequire } from 'module';
const require = createRequire(process.env.TOOLS + '/'); const imp = async n => import(require.resolve(n)); const [src, dst] = process.argv.slice(2);
const { NodeIO } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'); const F = await imp('@gltf-transform/functions'); const { MeshoptEncoder } = await imp('meshoptimizer'); const sharp = require('sharp');
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const d = await io.read(`${src}/cars.glb`); await d.transform(F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14 })); await io.write(`${dst}/geo/cars.glb`, d);
for (const [n, q] of [['cars', 84], ['cars_mask', 88]]) for (const [f, w] of [['tex', 2048], ['half', 1024]]) await sharp(`${src}/${n}.png`).resize(w, w).webp({ quality: q, effort: 5 }).toFile(`${dst}/${f}/${n}.webp`);
