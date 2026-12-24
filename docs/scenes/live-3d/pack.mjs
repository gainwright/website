// Turn the baked parts into small files for the page: geometry, surfaces, light and pictures.
// usage: node pack.mjs <out/name> <public folder>
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire(process.env.TOOLS + '/'); const imp = async n => import(require.resolve(n));
const { NodeIO } = await imp('@gltf-transform/core'); const { ALL_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'); const F = await imp('@gltf-transform/functions'); const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer'); const sharp = require('sharp');
const HERE = path.dirname(new URL(import.meta.url).pathname), [src, dst] = process.argv.slice(2); fs.mkdirSync(dst + '/tex', { recursive: true }); fs.mkdirSync(dst + '/half', { recursive: true }); fs.mkdirSync(dst + '/geo', { recursive: true });
await MeshoptEncoder.ready; const quiet = { debug() {}, info() {}, warn() {}, error: console.error }; const io = new NodeIO().setLogger(quiet).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const MATS = JSON.parse(fs.readFileSync(src + '/mats.json')); const MORE = JSON.parse(fs.readFileSync(src + '/more.json')); const used = new Set(), parts = {}; const light = JSON.parse(fs.readFileSync(src + '/light.json')); let bytes = 0;
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const d = await io.read(path.join(src, f)); d.setLogger(quiet); const n = f.slice(0, -4);
  for (const m of d.getRoot().listMaterials()) { m.setName(m.getName().replace(/\.\d{3}$/, '')); used.add(m.getName()); }
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (p.getMaterial()?.getName() === 'wall_clock_glass') p.dispose();
  const flat = /glass|rooflights/.test(n); for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/TEXCOORD_[2-9]|TANGENT|COLOR_[1-9]/.test(s) || (/COLOR/.test(s) && !light[n]?.vertex) || (flat && !/POSITION|NORMAL/.test(s))) p.setAttribute(s, null);
  // Plain paint needs no picture coordinates, and leaves are mostly that.
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const q = MATS[p.getMaterial()?.getName()]; if (light[n]?.vertex && q && !q.map && !q.nor) p.setAttribute('TEXCOORD_0', null); }
  // Rounding a long street to 16 bits opens millimetre cracks where a house meets its neighbour, and they twinkle. Those parts name themselves in more.json.
  const exact = MORE.exact?.includes(n);
  await d.transform(F.dedup({ propertyTypes: ["Accessor", "Mesh"] }), F.join({ keepNamed: true }), F.weld(), F.prune({ keepAttributes: true }), F.reorder({ encoder: MeshoptEncoder }), F.quantize({ pattern: exact ? /^(?!POSITION)/ : /.*/, quantizePosition: 16, quantizeNormal: 8, quantizeTexcoord: 16, quantizeColor: 8, cleanup: false }), ...(exact ? [] : [F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 8, quantizeTexcoord: 16 })]));
  if (exact) d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const out = `${dst}/geo/${n}.glb`; await io.write(out, d); const s = fs.statSync(out).size; bytes += s; let tris = 0; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3; parts[n] = { ...light[n], tris }; console.log(n, (s / 1024 | 0) + ' KB', tris + ' tris');
}
for (const n of MORE.also ?? []) used.add(n);
const mats = {}; const done = {};
async function tex(file, size, q, key, half = true, op = x => x) {
  const name = key || path.basename(file).replace(/\.(jpg|png)$/, ''); if (done[name]) return name; done[name] = 1; const o = { quality: q, effort: 5, alphaQuality: 90 }; const w = Array.isArray(size) ? size : [size, size];
  await op(sharp(file)).resize(w[0], w[1], { fit: 'fill' }).webp(o).toFile(`${dst}/tex/${name}.webp`); await op(sharp(file)).resize(w[0] >> 1, w[1] >> 1, { fit: 'fill' }).webp(o).toFile(`${dst}/half/${name}.webp`); return name;
}
for (const n of used) {
  const m = MATS[n]; if (!m) { console.log('no material', n); continue; } const o = mats[n] = { color: m.color, rough: m.rough, metal: m.metal, alpha: m.alpha, emit: m.emit, opacity: m.opacity };
  for (const k in o) if (o[k] === undefined) delete o[k];
  if (m.map) o.map = await tex(m.map, m.size || 1024, 82); if (m.nor) o.nor = await tex(m.nor, m.nsize || 1024, 84); if (m.arm) { o.arm = await tex(m.arm, m.nsize ? m.nsize / 2 : 512, 80); o.armK = m.armK; }
}
// Light on a plain wall is one long fade. WebP turns that into squares; AVIF keeps it smooth.
await Promise.all(fs.readdirSync(src).filter(f => /_(light|lamp)\.png$/.test(f)).map(async f => { const s = (await sharp(path.join(src, f)).metadata()).width; for (const [d, w] of [['tex', s], ['half', s >> 1]]) await sharp(path.join(src, f)).resize(w, w).removeAlpha().avif({ quality: 90, chromaSubsampling: '4:4:4', effort: 3 }).toFile(`${dst}/${d}/${f.replace('.png', '.avif')}`); }));
for (const [f, w, h, q] of JSON.parse(fs.readFileSync(src + '/extra.json'))) await tex(f, [w, h], q);
const places = fs.existsSync(src + '/places.json') ? JSON.parse(fs.readFileSync(src + '/places.json')) : {}; fs.writeFileSync(dst + '/scene.json', JSON.stringify({ parts, mats, ...places, ...MORE }));
const du = d => fs.readdirSync(d).reduce((a, f) => a + fs.statSync(d + '/' + f).size, 0); console.log('geometry', (bytes / 1e6).toFixed(1), 'MB, pictures', (du(dst + '/tex') / 1e6).toFixed(1), 'MB, phone pictures', (du(dst + '/half') / 1e6).toFixed(1), 'MB');
