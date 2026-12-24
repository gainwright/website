import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Marks } from "./building";
import { END, NOISE, SKY } from "./glsl";
import { HOMES, STOREY, levelY } from "./homes";
import { slab } from "./plan";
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
function painted(parts: THREE.BufferGeometry[], color: V) {
  const g = mergeGeometries(parts)!;
  g.deleteAttribute("uv");
  g.setAttribute("tone", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => color).flat(), 3));
  return g;
}
const YELLOW: V = [0.62, 0.27, 0.045];
const GREY: V = [0.3, 0.3, 0.3];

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
  private net: THREE.Mesh;
  private yard: THREE.Mesh;
  private frame: THREE.InstancedMesh;
  private cloud: THREE.Mesh;

  private puffs: THREE.WebGLRenderTarget;

  constructor(u: Shared, k: Marks, renderer: THREE.WebGLRenderer) {
    const paint = (glow = 0) =>
      new THREE.ShaderMaterial({
        uniforms: { sky: u.sky, skyTop: u.skyTop, tall: this.tall, glow: { value: glow } },
        vertexShader: "attribute vec3 tone; varying vec3 vT; varying vec3 vN; varying vec3 vP; void main(){ vT = tone; vN = mat3( modelMatrix ) * normal; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
        fragmentShader: `varying vec3 vT; varying vec3 vN; varying vec3 vP; uniform float tall, glow; ${SKY} void main(){ if ( vP.y > tall + 9.0 ) discard; vec3 n = normalize( vN ); vec3 l = vec3( 0.34, 0.46, 0.74 ) * ( 0.75 + 0.35 * n.y ) + vec3( 1.0, 0.58, 0.34 ) * 1.1 * max( dot( n, normalize( vec3( -0.86, 0.15, 0.44 ) ) ), 0.0 ); gl_FragColor = vec4( haze( vT * ( l + glow ), vP, 9000.0 ), 1.0 ); ${END} }`,
      });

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
    mast.push(block(6, 1.2, 6, 0, 0.6, 0));
    const pole = new THREE.Mesh(painted(mast, YELLOW), paint());
    pole.position.set(...CRANE);
    const jib: THREE.BufferGeometry[] = [];
    const L = 43;
    const back = -14;
    for (const z of [-0.9, 0.9]) jib.push(bar([back, 0, z], [L, 0, z], 0.3));
    jib.push(bar([2, 1.9, 0], [L - 1, 1.3, 0], 0.3));
    for (let x = 2, i = 0; x < L - 2; x += 3, i++)
      for (const z of [-0.9, 0.9]) jib.push(bar([x, 0, z], [x + 1.5, 1.8, 0], 0.17), bar([x + 1.5, 1.8, 0], [x + 3, 0, z], 0.17));
    for (let x = back; x < L; x += 3) jib.push(bar([x, 0, -0.9], [x, 0, 0.9], 0.17));
    // The mast head, and the ties that hold both arms up.
    for (const z of [-0.8, 0.8]) jib.push(bar([-0.9, 0, z], [0, 7.5, 0], 0.3), bar([0.9, 0, z], [0, 7.5, 0], 0.3));
    jib.push(bar([0, 7.4, 0], [28, 1.6, 0], 0.16), bar([0, 7.4, 0], [14, 1.8, 0], 0.16), bar([0, 7.4, 0], [back + 1, 0.2, 0], 0.16));
    const arm = new THREE.Mesh(painted(jib, YELLOW), paint());
    const weights = new THREE.Mesh(painted([block(3.4, 3, 1.8, back + 2.2, -1.2, 0), block(3, 2.4, 1.8, back + 6, 1.2, 0)], GREY), paint());
    const cab = new THREE.Mesh(painted([block(2.2, 2.3, 1.8, 1.2, -1.4, 1.9)], [0.95, 0.7, 0.42]), paint(0.9));
    this.rope = new THREE.Mesh(painted([block(0.12, 1, 0.12, 0, -0.5, 0)], [0.1, 0.1, 0.1]), paint());
    this.load.add(new THREE.Mesh(painted([block(6, 0.35, 2.6, 0, -2.6, 0), bar([-2.6, -2.4, 0], [0, 0, 0], 0.12), bar([2.6, -2.4, 0], [0, 0, 0], 0.12)], [0.4, 0.39, 0.37]), paint()));
    // A red light at each end, for aeroplanes.
    const red = new THREE.Mesh(painted([new THREE.SphereGeometry(0.55, 8, 6).translate(L, 1.6, 0), new THREE.SphereGeometry(0.55, 8, 6).translate(0, 8, 0)], [1, 0.03, 0.015]), paint(1.6));
    this.head.add(arm, weights, cab, red, this.rope, this.load);

    // ---- the frame: columns and a lift core, hidden by the glass when it catches up
    const cols: THREE.BufferGeometry[] = [];
    const H = STOREY - 0.7;
    for (const x of [-7.4, -1.8, 3.8, 9.4, 14.2]) for (const y of [-7.6, 7.6]) cols.push(block(0.8, H, 0.8, x, H / 2, y));
    for (const y of [-3, 3]) cols.push(block(0.8, H, 0.8, -7.6, H / 2, y), block(0.8, H, 0.8, 14.4, H / 2, y));
    for (const x of [-15.2]) for (const y of [-7, 0, 7]) cols.push(block(0.35, H, 0.35, x, H / 2, y));
    cols.push(block(7, H, 7, 3.6, H / 2, -1));
    const g = mergeGeometries(cols)!;
    const levels = Array.from({ length: HOMES }, (_, i) => i + 1);
    g.setAttribute("level", new THREE.InstancedBufferAttribute(new Float32Array(levels), 1));
    this.frame = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { sky: u.sky, skyTop: u.skyTop, rise: k.rise },
        vertexShader: "attribute float level; uniform float rise; varying vec3 vN; varying vec3 vP; varying float vF; void main(){ float up = clamp( rise - level - 0.45, 0.0, 1.0 ); vN = normal; vF = level; vec3 q = position; q.y *= up; vec4 p = instanceMatrix * vec4( q, 1.0 ); vP = p.xyz; gl_Position = up <= 0.0 || rise - level > 6.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * p; }",
        fragmentShader: `varying vec3 vN; varying vec3 vP; varying float vF; uniform float rise; ${SKY} void main(){ vec3 n = normalize( vN ); vec3 l = vec3( 0.24, 0.34, 0.56 ) * 0.8 + vec3( 1.0, 0.55, 0.32 ) * 0.4 * max( dot( n, normalize( vec3( -0.86, 0.1, 0.44 ) ) ), 0.0 ) + vec3( 1.0, 0.70, 0.40 ) * 1.5 * exp( -max( rise - vF - 1.0, 0.0 ) * 0.7 ); gl_FragColor = vec4( haze( vec3( 0.34, 0.325, 0.30 ) * l, vP, 9000.0 ), 1.0 ); ${END} }`,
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
        uniforms: { sky: u.sky, skyTop: u.skyTop },
        vertexShader: "attribute vec2 run; varying vec2 vR; varying vec3 vP; void main(){ vR = run; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
        fragmentShader: `varying vec2 vR; varying vec3 vP; ${SKY} void main(){ float fw = max( fwidth( vR.x ), 0.001 ); float m = abs( fract( vR.x / 2.4 ) - 0.5 ) * 2.4; float post = smoothstep( 0.10 + fw, 0.10, m ) * min( 1.0, 0.2 / fw ); post = max( post, step( 1.38, vR.y ) + step( abs( vR.y + 1.5 ), 0.07 ) ); gl_FragColor = vec4( haze( mix( vec3( 0.50, 0.17, 0.03 ), vec3( 0.42, 0.36, 0.28 ), min( post, 1.0 ) ), vP, 9000.0 ), mix( 0.72, 1.0, min( post, 1.0 ) ) ); ${END} }`,
      }),
    );
    this.net.renderOrder = 5;

    // ---- cabins, stacks and spoil on the quay
    const cabin = (x: number, y: number, z: number) => block(7, 2.7, 2.7, x, 1.35 + y, z);
    const yard = [painted([cabin(-27, 0, 20), cabin(-27, 2.8, 20), cabin(-27, 0, 25), cabin(-18, 0, 27)], [0.62, 0.63, 0.64])];
    // Lit windows down the long sides.
    for (const [x, y, z] of [[-27, 0, 20], [-27, 2.8, 20], [-27, 0, 25], [-18, 0, 27]]) yard.push(painted([-2.2, 0, 2.2].map((dx) => block(1.3, 1, 2.8, x + dx, 1.6 + y, z)), [2.6, 1.6, 0.75]));
    yard.push(painted([-1, 0, 1].flatMap((i) => [block(8, 0.9, 1.6, 8 + i * 0.4, 0.45, 24 + i * 2.4), block(7, 0.7, 1.4, 8, 1.3, 24 + i * 2.4)]), [0.42, 0.24, 0.12]));
    yard.push(painted([new THREE.ConeGeometry(6, 3.4, 12).translate(-34, 1.7, 2), new THREE.ConeGeometry(4.4, 2.6, 12).translate(-33, 1.3, 9)].map((c) => c.toNonIndexed()), [0.2, 0.13, 0.08]).toNonIndexed());
    this.yard = new THREE.Mesh(mergeGeometries(yard.map((q) => (q.index ? q.toNonIndexed() : q)))!, paint(0.3));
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
    this.group.add(pole, this.head, this.frame, this.net, this.yard, this.cloud);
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
    this.rope.position.set(reach, 0, 0);
    this.rope.scale.y = rope;
    this.load.position.set(reach, -rope, 0);
    this.net.visible = f.rise > 0.6 && f.rise < HOMES + 6;
    // Follows the top floor, then comes down off the roof with the last of the glass.
    this.net.position.y = levelY(Math.min(f.rise, HOMES + 1)) - Math.max(0, f.rise - HOMES - 1) * 0.6;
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
