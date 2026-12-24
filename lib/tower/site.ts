import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Marks } from "./building";
import { END, FLOODS, GROUNDS, NOISE, SKY } from "./glsl";
import { HOMES, STOREY, levelY } from "./homes";
import { arc, slab, type Pt } from "./plan";
import type { Frame } from "./rise";
import type { Shared } from "./world";

/** What is only there while the tower goes up: the crane, the netting, the concrete frame, the cabins and the cloud. */

type V = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);
/** A straight bar from one point to another. */
function bar(a: V, b: V, thick: number) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const d = q.clone().sub(p);
  const g = new THREE.BoxGeometry(thick, d.length(), thick);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const m = p.add(q).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}
const block = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A round post, drum or wheel. Upright unless told otherwise. */
const drum = (r: number, h: number, x: number, y: number, z: number, lie?: "x" | "z", n = 12, top = r) => {
  const g = new THREE.CylinderGeometry(top, r, h, n);
  if (lie === "x") g.rotateZ(Math.PI / 2);
  if (lie === "z") g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
};
/** What a thing is made of, for the shader: paint, ribbed sheet, concrete, timber, earth, or something that glows. */
const [PAINT, RIBS, CONCRETE, TIMBER, EARTH, GLOW] = [0, 1, 2, 3, 4, 5];
function painted(parts: THREE.BufferGeometry[], color: V, kind = PAINT) {
  const g = mergeGeometries(parts)!;
  const n = g.attributes.position.count;
  g.deleteAttribute("uv");
  g.setAttribute("tone", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [...color, kind]).flat(), 4));
  return g;
}
const YELLOW: V = [0.86, 0.40, 0.035];
const DARK: V = [0.045, 0.045, 0.05];
const STEEL: V = [0.34, 0.35, 0.37];
const RUST: V = [0.30, 0.13, 0.06];
const CAST: V = [0.46, 0.44, 0.405];
const PLY: V = [0.50, 0.33, 0.175];

/** A mound of earth: a cone that has been tipped out, not turned. */
function heap(r: number, h: number, x: number, z: number, seed: number) {
  const [round, up] = [28, 9];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= up; i++)
    for (let j = 0; j < round; j++) {
      const a = (j / round) * Math.PI * 2;
      const t = i / up;
      const lump = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 7 + seed * 2 + t * 5) + 0.05 * Math.sin(a * 13 + t * 17);
      pos.push(x + Math.cos(a) * r * t * lump, h * (1 - t) ** 1.25 * (1 + 0.12 * Math.sin(a * 5 + t * 9 + seed)), z + Math.sin(a) * r * t * lump);
      if (i < up) idx.push(i * round + j, (i + 1) * round + ((j + 1) % round), (i + 1) * round + j, i * round + j, i * round + ((j + 1) % round), (i + 1) * round + ((j + 1) % round));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
/** Turns some parts round and sets them down. */
const put = (parts: THREE.BufferGeometry[], x: number, z: number, turn = 0) => parts.map((g) => g.rotateY(turn).translate(x, 0, z));
/** Somebody in a bright jacket and a hard hat. */
const crew = (at: V[]) => [
  painted(at.map(([x, y, z]) => block(0.42, 0.85, 0.3, x, y + 0.43, z)), [0.05, 0.06, 0.1]),
  painted(at.map(([x, y, z]) => block(0.62, 0.72, 0.38, x, y + 1.2, z)), [1.0, 0.33, 0.03]),
  painted(at.map(([x, y, z]) => new THREE.SphereGeometry(0.2, 8, 6).translate(x, y + 1.72, z)), [0.95, 0.9, 0.8]),
];
function digger() {
  return [
    painted([-1.15, 1.15].map((z) => block(4, 0.9, 0.62, 0, 0.45, z)), DARK),
    painted([block(3, 1.15, 2.5, -0.35, 1.65, 0), block(1.1, 0.7, 2.3, -1.6, 2.45, 0), bar([1, 1.6, 0.5], [4, 4.9, 0.5], 0.42), bar([4, 4.9, 0.5], [6.5, 2.6, 0.5], 0.34)], YELLOW),
    painted([block(1.2, 1.35, 1.1, 0.5, 2.85, -0.6)], [0.06, 0.09, 0.13]),
    painted([block(1.3, 0.12, 1.2, 0.5, 3.58, -0.6)], YELLOW),
    painted([block(0.9, 0.95, 1.2, 6.5, 2.0, 0.5), bar([1.4, 2.0, 0.5], [2.9, 3.4, 0.5], 0.16)], STEEL),
  ];
}
function mixer() {
  const wheels = [-3, -1.8, 2.7].flatMap((x) => [-1.05, 1.05].map((z) => drum(0.52, 0.4, x, 0.52, z, "z")));
  const pot = [drum(1.25, 2.4, 0, 0, 0, "x", 18), drum(1.25, 1.5, -1.95, 0, 0, "x", 18, 0.62), drum(0.7, 0.8, 1.6, 0, 0, "x", 18, 1.25)].map((g) => g.rotateZ(-0.2).translate(-1.1, 2.55, 0));
  return [painted(wheels, DARK), painted([block(8, 0.3, 1, -0.3, 1.05, 0)], DARK), painted(pot, [0.72, 0.72, 0.70], RIBS), painted([block(1.9, 2.1, 2.3, 3, 1.95, 0)], [0.70, 0.13, 0.04]), painted([block(0.08, 0.85, 2, 3.95, 2.4, 0), block(1, 0.75, 2.34, 3.2, 2.42, 0)], [0.06, 0.09, 0.13])];
}

/**
 * Four puffs of cloud, drawn once: how bright in red, how thick in green. Worked out afresh for every puff on every frame,
 * they would be the heaviest thing on the page, and a phone would stutter on the way down.
 */
function puffs4(renderer: THREE.WebGLRenderer) {
  const to = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const g = new THREE.PlaneGeometry(2, 2);
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    vertexShader: "varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
    fragmentShader: `varying vec2 vQ; ${NOISE}
      float puff( vec2 p ){ return 0.50 * noise( p ) + 0.27 * noise( p * 2.1 + 3.7 ) + 0.15 * noise( p * 4.3 + 8.1 ) + 0.08 * noise( p * 8.7 ); }
      float thick( vec2 q, float k ){ return 1.0 - length( q * vec2( 1.0, q.y < 0.0 ? 1.25 : 1.0 ) ) - 1.25 * ( puff( q * 2.6 + k * 23.0 + 5.0 ) - 0.27 ); }
      void main(){
        vec2 tile = step( 0.0, vQ ); float k = tile.x + 2.0 * tile.y; vec2 q = ( vQ - tile + 0.5 ) * 2.0;
        float d = thick( q, k );
        // Bright on top and towards where the sun went, blue underneath.
        float top = clamp( 0.16 + 2.3 * ( d - thick( q + vec2( -0.08, 0.12 ), k ) ) + 0.42 * q.y, 0.0, 1.0 );
        gl_FragColor = vec4( top * top * ( 3.0 - 2.0 * top ), smoothstep( 0.0, 0.26, d ) * smoothstep( 1.0, 0.9, max( abs( q.x ), abs( q.y ) ) ), 0.0, 1.0 );
      }`,
  });
  const scene = new THREE.Scene().add(new THREE.Mesh(g, m));
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(to);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(was);
  g.dispose();
  m.dispose();
  return to;
}

export const CRANE: V = [25, 5.4, 19];
const BAY = 4;

export class Site {
  readonly group = new THREE.Group();
  private tall = { value: 0 };
  private head = new THREE.Group();
  private load = new THREE.Group();
  private rope: THREE.Mesh;
  private trolley: THREE.Mesh;
  private net: THREE.Mesh;
  /** The work on the newest floor, which goes up with it. */
  private deck: THREE.Mesh;
  private yard: THREE.Mesh;
  private frame: THREE.InstancedMesh;
  private cloud: THREE.Mesh;

  private puffs: THREE.WebGLRenderTarget;

  constructor(u: Shared, k: Marks, renderer: THREE.WebGLRenderer) {
    const pics = { sky: u.sky, skyTop: u.skyTop, mud: u.mud, gravel: u.gravel, concrete: u.concrete, rise: k.rise, site: k.site };
    const paint = new THREE.ShaderMaterial({
      uniforms: { ...pics, tall: this.tall },
      vertexShader: "attribute vec4 tone; varying vec4 vT; varying vec3 vN; varying vec3 vM; varying vec3 vP; varying vec3 vL; void main(){ vT = tone; vL = position; vM = normal; vN = mat3( modelMatrix ) * normal; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec4 vT; varying vec3 vN; varying vec3 vM; varying vec3 vP; varying vec3 vL; uniform float tall; ${SKY}${GROUNDS}
        void main(){
          if ( vP.y > tall + 9.0 ) discard; vec3 n = normalize( vN ), m = normalize( vM ); float kind = floor( vT.a + 0.5 ); vec3 c = vT.rgb;
          if ( kind > 4.5 ) { gl_FragColor = vec4( haze( c, vP, 9000.0 ), 1.0 ); ${END} return; }
          // Laid on from the side it faces, and fixed to the thing, so it goes round with the crane.
          vec2 q = abs( m.y ) > 0.6 ? vL.xz : vec2( dot( vL.xz, vec2( m.z, -m.x ) ), vL.y ); float con = grey( concrete, q / 5.0 );
          if ( kind < 0.5 ) c *= 0.80 + 0.40 * con;
          else if ( kind < 1.5 ) { float fw = fwidth( q.x ); c *= ( 0.86 + 0.28 * con ) * ( 1.0 + mix( 0.24 * sin( q.x * 20.9 ), 0.0, clamp( fw * 5.0, 0.0, 1.0 ) ) ); }
          else if ( kind < 2.5 ) c *= 0.45 + 1.1 * con;
          else if ( kind < 3.5 ) { float fw = fwidth( q.y ); c *= ( 0.55 + 0.9 * grey( concrete, q * vec2( 0.05, 0.6 ) ) ) * ( 1.0 - 0.5 * smoothstep( 0.42, 0.48, abs( fract( q.y / 0.3 ) - 0.5 ) ) * clamp( 1.0 - fw * 4.0, 0.0, 1.0 ) ); }
          else c *= 0.30 + 1.4 * rough2( mud, vL.xz / 7.0 );
          gl_FragColor = vec4( haze( c * siteLight( vP, n ), vP, 9000.0 ), 1.0 ); ${END}
        }`,
    });
    const thing = (parts: THREE.BufferGeometry[]) => new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, paint);

    // ---- the crane: a square lattice mast, and a jib that turns on top of it
    const mast: THREE.BufferGeometry[] = [];
    const s = 1.1;
    const post: [number, number][] = [[-s, -s], [s, -s], [s, s], [-s, s]];
    const high = levelY(HOMES + 1) + 24;
    for (const [x, z] of post) mast.push(bar([x, 0, z], [x, high, z], 0.34));
    for (let y = 0, i = 0; y < high; y += BAY, i++)
      post.forEach(([x, z], j) => {
        const [a, b] = post[(j + 1) % 4];
        mast.push(bar([x, y, z], [a, y, b], 0.2), i % 2 ? bar([x, y, z], [a, y + BAY, b], 0.2) : bar([a, y, b], [x, y + BAY, z], 0.2));
      });
    // A collar where each length of mast is bolted to the next, and the ladder up the middle.
    for (let y = BAY * 1.5; y < high; y += BAY * 1.5) for (const [x, z] of post) mast.push(block(0.5, 0.42, 0.5, x, y, z));
    const ladder: THREE.BufferGeometry[] = [-0.24, 0.24].map((x) => bar([x, 0, -0.7], [x, high, -0.7], 0.08));
    for (let y = 1; y < high; y += 0.8) ladder.push(bar([-0.24, y, -0.7], [0.24, y, -0.7], 0.07));
    for (let y = BAY * 3; y < high; y += BAY * 3) ladder.push(block(1.9, 0.08, 1.9, 0, y, 0));
    const pole = thing([painted(mast, YELLOW), painted(ladder, STEEL), painted([block(7, 1.1, 7, 0, 0.55, 0), block(2.2, 1.3, 2.2, -2, 1.7, -2), block(2.2, 1.3, 2.2, 2, 1.7, -2), block(2.2, 1.3, 2.2, -2, 1.7, 2), block(2.2, 1.3, 2.2, 2, 1.7, 2)], CAST, CONCRETE)]);
    pole.position.set(...CRANE);
    const jib: THREE.BufferGeometry[] = [];
    const L = 43;
    const back = -14;
    for (const z of [-0.9, 0.9]) jib.push(bar([back, 0, z], [L, 0, z], 0.3));
    jib.push(bar([2, 1.9, 0], [L - 1, 1.9, 0], 0.3), bar([L - 1, 1.9, 0], [L, 0, 0.9], 0.2), bar([L - 1, 1.9, 0], [L, 0, -0.9], 0.2));
    for (let x = 2, i = 0; x < L - 2; x += 3, i++)
      for (const z of [-0.9, 0.9]) jib.push(bar([x, 0, z], [x + 1.5, 1.9, 0], 0.17), bar([x + 1.5, 1.9, 0], [x + 3, 0, z], 0.17));
    for (let x = back; x < L; x += 3) jib.push(bar([x, 0, -0.9], [x, 0, 0.9], 0.17));
    for (let x = 2; x < L - 3; x += 3) jib.push(bar([x, 0, -0.9], [x + 3, 0, 0.9], 0.11));
    // The mast head, and the ties that hold both arms up.
    for (const z of [-0.8, 0.8]) {
      jib.push(bar([-0.9, 0, z], [0, 7.5, 0], 0.3), bar([0.9, 0, z], [0, 7.5, 0], 0.3));
      for (const y of [1.6, 3.2, 4.8]) jib.push(bar([-0.9 * (1 - y / 7.5), y, z * (1 - y / 7.5)], [0.9 * (1 - y / 7.5), y, z * (1 - y / 7.5)], 0.15));
    }
    // The railing round the back, where the winch and the weights are.
    for (const z of [-1.3, 1.3]) {
      jib.push(bar([back, 1.15, z], [-1.5, 1.15, z], 0.08), bar([back, 0.6, z], [-1.5, 0.6, z], 0.06));
      for (let x = back; x < -1; x += 1.75) jib.push(bar([x, 0, z], [x, 1.15, z], 0.08));
    }
    const ties = [bar([0, 7.4, 0], [29, 2, 0], 0.15), bar([0, 7.4, 0], [14, 2, 0], 0.15), bar([0, 7.4, 0], [back + 1, 0.2, -0.9], 0.15), bar([0, 7.4, 0], [back + 1, 0.2, 0.9], 0.15)];
    const lamps = [8, 17, 26, 35].map((x) => block(0.7, 0.16, 0.5, x, -0.24, 0));
    const arm = thing([
      painted(jib, YELLOW),
      painted([...ties, block(12, 0.1, 2.5, -7.6, 0.2, 0), drum(1.35, 0.9, 0, -0.55, 0, undefined, 20)], STEEL),
      painted([0, 1, 2, 3].map((i) => block(0.86, 3.2, 2, back + 1 + i * 0.95, -1.1, 0)), CAST, CONCRETE),
      painted([block(2, 1.3, 1.5, -6.4, 0.9, 0), drum(0.55, 1.7, -4.2, 0.85, 0, "z", 14)], [0.10, 0.16, 0.26]),
      // The driver's cab: white, with glass on three sides and a light on inside.
      painted([block(2.3, 0.2, 1.8, 1.4, -0.35, 2), block(2.3, 0.5, 1.8, 1.4, -2.35, 2), block(0.12, 1.6, 1.8, 0.3, -1.35, 2), ...[1.12, 2.88].map((z) => block(0.12, 1.6, 0.12, 2.48, -1.35, z))], [0.82, 0.82, 0.80]),
      painted([block(1.9, 1.5, 1.6, 1.42, -1.35, 2)], [1.5, 1.0, 0.52], GLOW),
      painted(lamps, [6, 4.6, 3], GLOW),
      // A red light at each end, for aeroplanes.
      painted([new THREE.SphereGeometry(0.42, 10, 8).translate(L, 0.6, 0), new THREE.SphereGeometry(0.42, 10, 8).translate(0, 7.9, 0)], [3.4, 0.12, 0.06], GLOW),
    ]);
    this.rope = thing([painted([-0.18, 0.18].map((z) => block(0.09, 1, 0.09, 0, -0.5, z)), DARK)]);
    // The trolley it hangs from, the hook block, and a bundle of steel on chains.
    this.trolley = thing([painted([block(2, 0.35, 1.9, 0, -0.3, 0)], [0.10, 0.16, 0.26])]);
    this.load.add(
      thing([
        painted([block(0.7, 1, 0.7, 0, 0.1, 0)], YELLOW),
        painted([-2.6, 2.6].map((x) => bar([x, -2.5, 0], [0, -0.3, 0], 0.09)), DARK),
        painted(Array.from({ length: 14 }, (_, i) => block(8, 0.13, 0.13, (i % 3) * 0.12, -2.95 + Math.floor(i / 5) * 0.16, ((i % 5) - 2) * 0.19)), RUST),
        painted([-2.6, 2.6].map((x) => block(0.14, 0.6, 1.1, x, -2.75, 0)), DARK),
      ]),
    );
    this.head.add(arm, this.trolley, this.rope, this.load);

    // ---- the frame: columns and a lift core, hidden by the glass when it catches up
    const cols: THREE.BufferGeometry[] = [];
    const H = STOREY - 0.7;
    for (const x of [-7.4, -1.8, 3.8, 9.4, 14.2]) for (const y of [-7.6, 7.6]) cols.push(block(0.8, H, 0.8, x, H / 2, y));
    for (const y of [-3, 3]) cols.push(block(0.8, H, 0.8, -7.6, H / 2, y), block(0.8, H, 0.8, 14.4, H / 2, y));
    for (const x of [-15.2]) for (const y of [-7, 0, 7]) cols.push(block(0.35, H, 0.35, x, H / 2, y));
    cols.push(block(7, H, 7, 3.6, H / 2, -1));
    // Steel props under each new floor, until it can hold itself up.
    const props: THREE.BufferGeometry[] = [];
    for (let x = -13.5; x < 15; x += 2.9) for (const y of [-9.6, -5, 5, 9.6]) if (Math.abs(x) < 11.5 || Math.abs(y) < 7) props.push(block(0.13, H, 0.13, x, H / 2, y), block(0.4, 0.12, 0.4, x, H - 0.06, y));
    const steel = cols.reduce((n, q) => n + q.attributes.position.count, 0);
    const g = mergeGeometries([...cols, ...props])!;
    g.setAttribute("prop", new THREE.Float32BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, i) => (i < steel ? 0 : 1)), 1));
    const levels = Array.from({ length: HOMES }, (_, i) => i + 1);
    g.setAttribute("level", new THREE.InstancedBufferAttribute(new Float32Array(levels), 1));
    this.frame = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: pics,
        vertexShader: "attribute float level, prop; uniform float rise; varying vec3 vN; varying vec3 vP; varying float vF; varying float vS; void main(){ float up = clamp( rise - level - 0.45, 0.0, 1.0 ); vN = normal; vF = level; vS = prop; vec3 q = position; q.y *= up; vec4 p = instanceMatrix * vec4( q, 1.0 ); vP = p.xyz; gl_Position = up <= 0.0 || rise - level > ( prop > 0.5 ? 3.6 : 6.0 ) ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * p; }",
        fragmentShader: `varying vec3 vN; varying vec3 vP; varying float vF; varying float vS; ${SKY}${GROUNDS}
          void main(){ vec3 n = normalize( vN ); vec2 q = abs( n.y ) > 0.5 ? vP.xz : vec2( vP.x + vP.z, vP.y ); float con = rough2( concrete, q / 4.0 );
            vec3 c = mix( vec3( 0.46, 0.44, 0.405 ) * ( 0.42 + 1.15 * con ) * ( 1.0 - 0.3 * smoothstep( 0.47, 0.49, abs( fract( vP.y / 1.22 ) - 0.5 ) ) ), vec3( 0.62, 0.20, 0.05 ), vS );
            // The floor above keeps most of the sky off, and the work lights make up for it.
            vec3 l = siteLight( vP, n ) * 0.62 + vec3( 1.0, 0.70, 0.40 ) * 1.1 * exp( -max( rise - vF - 1.0, 0.0 ) * 0.55 );
            gl_FragColor = vec4( haze( c * l, vP, 9000.0 ), 1.0 ); ${END} }`,
      }),
      levels.length,
    );
    const o = new THREE.Matrix4();
    levels.forEach((l, i) => this.frame.setMatrixAt(i, o.makeTranslation(0, levelY(l) - 0.03, 0)));
    this.frame.frustumCulled = false;

    // ---- netting round the floors being worked on
    const edge = slab(6).map(([x, y]) => [x * 1.02, y * 1.03]);
    const pos: number[] = [];
    const run: number[] = [];
    let far = 0;
    edge.forEach((a, i) => {
      const b = edge[(i + 1) % edge.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const q = (p: number[], y: number, r: number) => (pos.push(p[0], y, -p[1]), run.push(r, y));
      for (const [p, y, r] of [[a, -4.6, far], [b, -4.6, far + len], [b, 1.5, far + len], [a, -4.6, far], [b, 1.5, far + len], [a, 1.5, far]] as [number[], number, number][]) q(p, y, r);
      far += len;
    });
    const n = new THREE.BufferGeometry();
    n.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    n.setAttribute("run", new THREE.Float32BufferAttribute(run, 2));
    this.net = new THREE.Mesh(
      n,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: pics,
        vertexShader: "attribute vec2 run; varying vec2 vR; varying vec3 vP; void main(){ vR = run; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
        fragmentShader: `varying vec2 vR; varying vec3 vP; ${SKY}${NOISE}${GROUNDS}
          void main(){
            // Sheets of debris netting, each tied to the poles and slack in between, so it takes the light in folds.
            vec2 g = vec2( vR.x / 2.4, ( vR.y + 4.6 ) / 2.03 ); vec2 id = floor( g ), f = fract( g ); vec2 fw = max( fwidth( vR ), 0.001 );
            vec3 n = normalize( cross( dFdx( vP ), dFdy( vP ) ) + vec3( 0.0, 0.0001, 0.0 ) ); if ( dot( n, vP - cameraPosition ) > 0.0 ) n = -n;
            float fold = noise( vec2( vR.x * 2.1, vR.y * 0.35 + id.x * 5.0 ) ) - 0.5; float sag = 4.0 * f.x * ( 1.0 - f.x );
            vec3 c = mix( vec3( 0.80, 0.25, 0.030 ), vec3( 0.62, 0.17, 0.022 ), hash( id + 2.0 ) ) * ( 0.92 + 0.6 * fold * sag );
            float hem = max( smoothstep( 0.10 + fw.x, 0.10, min( f.x, 1.0 - f.x ) * 2.4 ), smoothstep( 0.09 + fw.y, 0.09, min( f.y, 1.0 - f.y ) * 2.03 ) ); c *= 1.0 - 0.38 * hem;
            // Lit from in front, and glowing a little from the lamps behind it.
            vec3 l = siteLight( vP, n ) * 0.8 + vec3( 1.0, 0.68, 0.38 ) * 0.42 * smoothstep( 1.6, -3.0, vR.y );
            float weave = mix( step( 0.32, fract( vR.x * 6.0 ) ) * step( 0.32, fract( vR.y * 6.0 ) ), 0.46, clamp( max( fw.x, fw.y ) * 14.0, 0.0, 1.0 ) );
            gl_FragColor = vec4( haze( c * l, vP, 9000.0 ), min( 0.62 + 0.26 * hem + 0.18 * ( 1.0 - weave ), 1.0 ) ); ${END}
          }`,
      }),
    );
    this.net.renderOrder = 5;
    // The scaffold it hangs on: poles every bay, a pair of rails to each lift, and boards to stand on.
    const poles: THREE.BufferGeometry[] = [];
    const boards: THREE.BufferGeometry[] = [];
    const around = slab(6).map(([x, y]): V => [x * 1.035, 0, -y * 1.05]);
    around.forEach((a, i) => {
      const b = around[(i + 1) % around.length];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.round(len / 2.4));
      for (let q = 0; q < n; q++) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * q) / n, a[2] + ((b[2] - a[2]) * q) / n];
        poles.push(bar([x, -4.9, z], [x, 2.3, z], 0.13));
      }
      for (const y of [-4.55, -2.5, -0.5, 1.5]) poles.push(bar([a[0], y, a[2]], [b[0], y, b[2]], 0.11));
      if (len > 3) poles.push(bar([a[0], -4.6, a[2]], [a[0] + (b[0] - a[0]) * Math.min(1, 6 / len), 1.5, a[2] + (b[2] - a[2]) * Math.min(1, 6 / len)], 0.1));
      boards.push(bar([a[0] * 0.985, -0.55, a[2] * 0.975], [b[0] * 0.985, -0.55, b[2] * 0.975], 0.16), bar([a[0] * 0.985, -2.55, a[2] * 0.975], [b[0] * 0.985, -2.55, b[2] * 0.975], 0.16));
    });
    this.net.add(thing([painted(poles, [0.56, 0.57, 0.58]), painted(boards, PLY, TIMBER)]));

    // ---- the newest floor: shutters, starter bars, stacks of steel, lamps and the people doing it
    const bars: THREE.BufferGeometry[] = [];
    const shutters: THREE.BufferGeometry[] = [];
    [-7.4, -1.8, 3.8, 9.4, 14.2].forEach((x, i) => {
      for (const y of [-7.6, 7.6]) {
        if ((i + (y > 0 ? 1 : 0)) % 2) shutters.push(block(1.15, 2.7, 1.15, x, 1.35, y));
        else for (const [dx, dy] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3], [0, 0.3], [0, -0.3]]) bars.push(block(0.07, 1.7, 0.07, x + dx, 0.85, y + dy));
      }
    });
    for (let q = -3.2; q <= 3.3; q += 0.4) bars.push(block(0.07, 4.6, 0.07, 3.6 + q, 2.3, 2.3), block(0.07, 4.6, 0.07, 3.6 + q, 2.3, -4.3), block(0.07, 4.6, 0.07, 6.9, 2.3, -1 + q), block(0.07, 4.6, 0.07, 0.3, 2.3, -1 + q));
    // Mesh laid out ready for the next pour.
    for (let q = 0; q <= 6; q += 0.6) bars.push(block(6, 0.07, 0.07, -10.5, 0.12, -3 + q), block(0.07, 0.07, 6, -13.5 + q, 0.16, 0));
    const walls: THREE.BufferGeometry[] = [];
    const walers: THREE.BufferGeometry[] = [];
    for (const [w, d, x, z] of [[7.4, 0.24, 3.6, 2.62], [7.4, 0.24, 3.6, -4.62], [0.24, 7.4, 7.22, -1], [0.24, 7.4, -0.02, -1]]) {
      walls.push(block(w, 3.4, d, x, 1.7, z));
      for (const y of [0.5, 1.6, 2.7]) walers.push(block(w + 0.25, 0.2, d + 0.3, x, y, z));
    }
    const masts: V[] = [[-9, 0, 8.6], [11.5, 0, 8.6], [11.5, 0, -8.6], [-9, 0, -8.6]];
    this.deck = thing([
      painted(bars, RUST),
      painted(shutters, [0.10, 0.22, 0.42]),
      painted(walls, PLY, TIMBER),
      painted(walers, YELLOW),
      painted([0, 1, 2].flatMap((i) => [block(6.4, 0.2, 0.5, 10.2, 0.1 + i * 0.2, 1 + i * 0.1)]), RUST, TIMBER),
      painted([block(2.6, 0.9, 1.3, -3.6, 0.45, 4.4), block(2.6, 0.6, 1.3, -3.4, 0.3, 6.1)], PLY, TIMBER),
      painted(masts.map(([x, , z]) => block(0.14, 4.4, 0.14, x, 2.2, z)), STEEL),
      painted(masts.map(([x, , z]) => block(0.9, 0.42, 0.9, x, 4.5, z)), [7, 5.2, 3.2], GLOW),
      ...crew([[-6, 0, 3], [-5, 0, -2.6], [-11.6, 0.1, 3.8], [9, 0, 5], [11, 0, -3], [0, 0, 7], [-2.4, 0, -6.4], [6.2, 0, -7.2]]),
    ]);

    // ---- cabins, machines, stacks and spoil on the quay
    const at: [number, number, number, number][] = [[-27, 0, 20, 0.02], [-27, 2.75, 20, 0.02], [-27, 0, 24.6, 0], [-17.6, 0, 27.4, 0.05]];
    const cabins = (make: () => THREE.BufferGeometry[]) => at.flatMap(([x, y, z, turn]) => put(make(), x, z, turn).map((g) => g.translate(0, y, 0)));
    const sides = [-1.36, 1.36];
    const fence: Pt[] = [...arc(-34, -26, 10.8, 180, 270, 8), ...arc(30, -26, 10.8, 270, 360, 8), ...arc(30, 24, 10.8, 0, 90, 8), ...arc(-34, 24, 10.8, 90, 180, 8)];
    const panels: THREE.BufferGeometry[] = [];
    const feet: THREE.BufferGeometry[] = [];
    fence.forEach((a, i) => {
      const b = fence[(i + 1) % fence.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(len / 3));
      for (let q = 0; q < n; q++) {
        const [p, e] = [q / n, (q + 0.94) / n].map((t): Pt => [a[0] + (b[0] - a[0]) * t, -(a[1] + (b[1] - a[1]) * t)]);
        // Left open where the road comes in off the bridge.
        if (p[0] > 28 && Math.abs(p[1]) < 24) continue;
        const g = block(Math.hypot(e[0] - p[0], e[1] - p[1]), 1.9, 0.09, 0, 1.05, 0).rotateY(-Math.atan2(e[1] - p[1], e[0] - p[0])).translate((p[0] + e[0]) / 2, 0, (p[1] + e[1]) / 2);
        panels.push(g);
        feet.push(block(0.55, 0.3, 0.55, p[0], 0.15, p[1]), block(0.12, 2.1, 0.12, p[0], 1.05, p[1]));
      }
    });
    const pile = (x: number, z: number, wide: number, turn: number) => put([block(7.6, 0.5, wide, 0, 0.45, 0), block(7.2, 0.5, wide * 0.86, 0.1, 1.05, 0), block(6.8, 0.4, wide * 0.7, -0.1, 1.6, 0)], x, z, turn);
    this.yard = thing([
      painted(cabins(() => [block(7, 2.6, 2.7, 0, 1.4, 0)]), [0.70, 0.71, 0.70], RIBS),
      painted(cabins(() => [block(7.2, 0.14, 2.9, 0, 2.72, 0), block(7.1, 0.16, 2.8, 0, 0.1, 0), ...[-3.5, 3.5].flatMap((x) => sides.map((z) => block(0.18, 2.6, 0.18, x, 1.4, z)))]), [0.10, 0.20, 0.36]),
      painted(cabins(() => sides.flatMap((z) => [block(1.55, 1.15, 0.08, -2, 1.65, z), block(1.55, 1.15, 0.08, 2.1, 1.65, z), block(0.98, 2.05, 0.08, 0.1, 1.15, z)])), [0.05, 0.07, 0.1]),
      painted(cabins(() => sides.flatMap((z) => [block(1.3, 0.92, 0.12, -2, 1.65, z), block(1.3, 0.92, 0.12, 2.1, 1.65, z)])), [2.5, 1.55, 0.75], GLOW),
      // The stair up to the top one.
      painted([bar([-22.9, 0, 21.8], [-25.6, 2.85, 21.8], 0.16), bar([-22.9, 0, 22.7], [-25.6, 2.85, 22.7], 0.16), ...Array.from({ length: 9 }, (_, i) => block(0.4, 0.06, 0.95, -23.1 - i * 0.29, 0.25 + i * 0.31, 22.25)), block(5, 0.1, 1, -27.6, 2.85, 22)], STEEL),
      painted([...pile(8, 25.6, 1.6, 0.05), ...pile(8.4, 28.4, 1.6, -0.03), ...pile(-6, 28.4, 1.3, 0.04)], PLY, TIMBER),
      painted([...Array.from({ length: 24 }, (_, i) => block(11, 0.14, 0.14, 7 + (i % 3) * 0.2, 0.2 + Math.floor(i / 8) * 0.2, 31.2 + (i % 8) * 0.22)), ...Array.from({ length: 16 }, (_, i) => block(9, 0.14, 0.14, -7 + (i % 3) * 0.2, 0.2 + Math.floor(i / 8) * 0.2, 31.2 + (i % 8) * 0.22))], RUST),
      painted([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => drum(0.42, 6, -37, 0.42 + [0, 0, 0, 0, 1, 1, 1, 2, 2][i] * 0.74, -12 + [0, 0.86, 1.72, 2.58, 0.43, 1.29, 2.15, 0.86, 1.72][i], "x", 14)), CAST, CONCRETE),
      painted([heap(6.4, 3.5, -34, 3, 1.3), heap(4.8, 2.6, -31.5, 10, 4.1), heap(3.6, 1.8, -38.5, 8.6, 2.2)], [0.36, 0.215, 0.12], EARTH),
      painted([heap(3.4, 1.9, -25, -26, 5.2)], [0.55, 0.45, 0.33], EARTH),
      ...digger().map((g) => g.rotateY(0.75).translate(-26.6, 0, 8.4)),
      ...digger().map((g) => g.rotateY(-2.3).translate(-27, 0, -19)),
      ...mixer().map((g) => g.rotateY(-0.12).translate(-5, 0, 20.2)),
      ...mixer().map((g) => g.rotateY(0.1).translate(12, 0, 15.6)),
      painted(panels, [0.78, 0.79, 0.77]),
      painted(feet, CAST, CONCRETE),
      // Floodlights on their masts.
      painted(FLOODS.flatMap(([x, z]) => [block(0.3, 13.6, 0.3, x, 6.8, z), block(2.6, 0.16, 0.16, x, 13.4, z)]), STEEL),
      painted(FLOODS.map(([x, z]) => block(1.6, 1.6, 1.6, x, 0.8, z)), CAST, CONCRETE),
      painted(FLOODS.flatMap(([x, z]) => [-0.85, 0, 0.85].map((d) => block(0.66, 0.55, 0.5, x + d, 13.8, z))), [9, 7, 4.6], GLOW),
      ...crew([[-21, 0, 17], [-20, 0, 17.8], [-28.6, 0, 13.6], [1, 0, 22.6], [18, 0, 24.5], [-33, 0, -14], [-14, 0, 18.4]]),
    ]);
    this.yard.position.y = 5.4;

    this.puffs = puffs4(renderer);
    // ---- cloud, to come down through: soft puffs that face you, furthest first
    const eye = new THREE.Vector3(-266, 280, -131);
    let seed = 41;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const puffs = Array.from({ length: 110 }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = i < 34 ? 30 + r() * 170 : 160 + r() * 1500;
      const size = i < 34 ? 70 + r() * 60 : 130 + r() * 150;
      // Round the way down, so there is always some to go through.
      const c = i < 34 ? [-150, -70] : [0, 0];
      return { p: new THREE.Vector3(c[0] + Math.cos(a) * d, 150 + r() * 52, c[1] + Math.sin(a) * d), size, k: r() };
    }).sort((p, q) => q.p.distanceTo(eye) - p.p.distanceTo(eye));
    const c = new THREE.InstancedBufferGeometry();
    c.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    c.setIndex([0, 1, 2, 0, 2, 3]);
    c.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((q) => [...q.p.toArray(), q.size])), 4));
    c.setAttribute("kind", new THREE.InstancedBufferAttribute(new Float32Array(puffs.map((q) => q.k)), 1));
    this.cloud = new THREE.Mesh(
      c,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { sky: u.sky, skyTop: u.skyTop, puffs: { value: this.puffs.texture } },
        vertexShader: "attribute vec4 place; attribute float kind; varying vec2 vQ; varying float vZ; varying vec3 vP; void main(){ float k = floor( kind * 8.0 ); vec2 q = position.xy * vec2( k < 4.0 ? 1.0 : -1.0, 1.0 ); vQ = ( q * 0.49 + 0.5 + vec2( mod( k, 2.0 ), mod( floor( k / 2.0 ), 2.0 ) ) ) * 0.5; vec4 p = viewMatrix * vec4( place.xyz, 1.0 ); p.xy += position.xy * place.w * vec2( 1.5, 0.8 ); vZ = -p.z; vP = place.xyz; gl_Position = projectionMatrix * p; }",
        fragmentShader: `varying vec2 vQ; varying float vZ; varying vec3 vP; uniform sampler2D puffs; ${SKY}
          void main(){
            vec4 t = texture2D( puffs, vQ ); float a = t.g * smoothstep( 6.0, 70.0, vZ ); if ( a < 0.004 ) discard;
            gl_FragColor = vec4( haze( mix( vec3( 0.17, 0.25, 0.50 ), vec3( 1.65, 1.12, 0.98 ), t.r ), vP, 2600.0 ), 1.0 ); ${END} gl_FragColor.a = a * 0.98;
          }`,
      }),
    );
    this.cloud.frustumCulled = false;
    this.cloud.renderOrder = 50;
    this.group.add(pole, this.head, this.frame, this.net, this.deck, this.yard, this.cloud);
  }
  /** Things too fine, or too close to the camera, for the water to show. */
  get unseen() {
    return this.cloud;
  }
  set(f: Frame, cam: THREE.PerspectiveCamera) {
    this.tall.value = f.crane;
    const up = f.crane > CRANE[1];
    this.head.visible = up;
    this.head.position.set(CRANE[0], f.crane, CRANE[2]);
    this.head.rotation.y = f.swing;
    const reach = 17 + 9 * Math.sin(f.swing * 2.3);
    const rope = Math.max(3, Math.min(f.crane - CRANE[1] - 4, 7 + 5 * Math.sin(f.swing * 3.1)));
    this.trolley.position.x = reach;
    this.rope.position.set(reach, 0, 0);
    this.rope.scale.y = rope;
    this.load.position.set(reach, -rope, 0);
    this.net.visible = f.rise > 0.6 && f.rise < HOMES + 6;
    // Follows the top floor, then comes down off the roof with the last of the glass.
    this.net.position.y = levelY(Math.min(f.rise, HOMES + 1)) - Math.max(0, f.rise - HOMES - 1) * 0.6;
    this.deck.visible = f.rise > 1 && f.rise < HOMES + 0.95;
    this.deck.position.y = levelY(Math.min(f.rise, HOMES)) - 0.02;
    this.yard.visible = f.site > 0.01;
    this.yard.scale.y = Math.max(0.01, f.site);
    this.cloud.visible = f.rise < 1 && cam.position.y > 70;
  }
  dispose() {
    this.puffs.dispose();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (m.isMesh) (m.geometry.dispose(), m.material.dispose());
    });
  }
}
