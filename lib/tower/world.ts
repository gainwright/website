import * as THREE from "three";
import { END, NOISE, SKY } from "./glsl";

/** Everything outside the building: the sky, the loch, the hills and the town across the water. Made here, not downloaded. */
export type Shared = { sky: { value: THREE.Texture }; skyTop: { value: number }; time: { value: number } };

const rand = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
/** From 0 at a to 1 at b, whichever is bigger. Three's own only goes upwards. */
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Compass bearing of a point, 0 east, a quarter turn north. */
const bearing = (x: number, z: number) => Math.atan2(-z, x);
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function value(x: number, y: number) {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
}

/** Which way the town is, and how far round it goes. */
const TOWN = 0.62;
const shore = (a: number) => 1500 + 260 * Math.sin(a * 3 + 1) + 160 * Math.sin(a * 7) + 2100 * smooth(apart(a, -2.55), 0.75, 0.15) + 500 * smooth(apart(a, 2.6), 0.9, 0.1);

/** `shore`, for the water, so that it ends where the land starts instead of running on underneath. */
const SHORE = `
float part( float x, float a, float b ){ float t = clamp( ( x - a ) / ( b - a ), 0.0, 1.0 ); return t * t * ( 3.0 - 2.0 * t ); }
float apart( float a, float b ){ return abs( atan( sin( a - b ), cos( a - b ) ) ); }
float shore( float a ){ return 1500.0 + 260.0 * sin( a * 3.0 + 1.0 ) + 160.0 * sin( a * 7.0 ) + 2100.0 * part( apart( a, -2.55 ), 0.75, 0.15 ) + 500.0 * part( apart( a, 2.6 ), 0.9, 0.1 ); }
`;

function dome(u: Shared) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sky: u.sky, skyTop: u.skyTop },
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }",
    // A touch of grain, or a sky this smooth shows its steps.
    fragmentShader: `varying vec3 vD; ${SKY}${NOISE} void main(){ gl_FragColor = vec4( skyAt( normalize( vD ), 0.0 ), 1.0 ); ${END} gl_FragColor.rgb += ( hash( gl_FragCoord.xy ) - 0.5 ) / 160.0; }`,
  });
  const d = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m);
  d.frustumCulled = false;
  d.renderOrder = -10;
  return d;
}

function hills(u: Shared) {
  const [round, out] = [420, 34];
  const pos: number[] = [];
  const idx: number[] = [];
  const height = (x: number, z: number, a: number, k: number) => {
    const ridge = (s: number, o: number) => 1 - Math.abs(2 * value(x / s + o, z / s - o) - 1);
    const town = smooth(apart(a, TOWN), 0.85, 0.45);
    const gap = smooth(apart(a, -2.55), 0.5, 0.12);
    const big = 520 * ridge(1500, 3.1) ** 1.6 + 190 * ridge(560, 9.7) + 60 * ridge(210, 1.3) + 16 * value(x / 60, z / 60);
    return Math.max(-6, big * smooth(k, 0, 0.55) * (1 - 0.86 * town * smooth(k, 0.9, 0.3)) * (1 - 0.8 * gap) * (0.55 + 0.45 * value(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 4)) + 14 * smooth(k, 0, 0.02) - 6);
  };
  for (let i = 0; i <= round; i++)
    for (let j = 0; j <= out; j++) {
      const a = (i / round) * Math.PI * 2;
      const k = j / out;
      const r = shore(a) + 4200 * k ** 1.5;
      const [x, z] = [Math.cos(a) * r, -Math.sin(a) * r];
      pos.push(x, height(x, z, a, k), z);
      if (i < round && j < out) {
        const p = i * (out + 1) + j;
        idx.push(p, p + 1, p + out + 1, p + 1, p + out + 2, p + out + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { sky: u.sky, skyTop: u.skyTop },
    vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec3 vP; varying vec3 vN; ${SKY}${NOISE}
      void main(){
        if ( vP.y < -0.5 ) discard; vec3 n = normalize( vN ); if ( n.y < 0.0 ) n = -n; float rough = noise( vP.xz * 0.022 ) * 0.6 + noise( vP.xz * 0.09 ) * 0.4;
        // Woods low down, then rough grass, then bare rock on the tops and the steep parts.
        float high = vP.y + rough * 170.0; vec3 wood = mix( vec3( 0.012, 0.062, 0.014 ), vec3( 0.085, 0.175, 0.022 ), smoothstep( 110.0, 300.0, high ) ); wood = mix( wood, vec3( 0.21, 0.185, 0.145 ), max( smoothstep( 420.0, 640.0, high ), 0.7 * smoothstep( 0.80, 0.62, n.y ) ) );
        vec3 lit = daylight( n, 1.0 );
        gl_FragColor = vec4( haze( wood * lit * ( 0.6 + 0.8 * rough ), vP, 9000.0 ), 1.0 ); ${END}
      }`,
  });
  return new THREE.Mesh(g, m);
}

function town(u: Shared, dense: number) {
  const r = rand(41);
  const list: number[][] = [];
  const n = Math.round(1500 * dense);
  for (let i = 0; i < n; i++) {
    const a = TOWN + (r() + r() + r() - 1.5) * 1.05;
    const back = r() ** 1.5 * 900;
    const d = shore(a) + 34 + back;
    // The tall ones stand together, a little way back from the front.
    const mid = Math.exp(-((apart(a, TOWN - 0.1) / 0.17) ** 2)) * Math.exp(-(((back - 240) / 260) ** 2));
    const tall = 9 + r() * 20 + (r() < 0.55 ? mid * (50 + 190 * r() ** 1.7) : 0);
    const w = 15 + r() * 17 + tall * 0.05;
    // Two in nearly the same place have walls that fight over which is in front, and flicker.
    const x = Math.cos(a) * d, z = -Math.sin(a) * d;
    if (list.some((q) => Math.hypot(q[0] - x, q[2] - z) < (q[3] + w) * 0.3)) continue;
    list.push([x, tall, z, w, 13 + r() * 16, r() * 1.5, r()]);
  }
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(g, undefined, list.length);
  const seed = new Float32Array(list.length);
  const o = new THREE.Object3D();
  list.forEach(([x, h, z, w, d, turn, s], i) => {
    o.position.set(x, 2, z);
    o.rotation.y = Math.round(turn) * 0.35 + (s - 0.5) * 0.14; // never quite in line, or walls that meet flicker
    o.scale.set(w, h, d);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    seed[i] = s;
  });
  g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 1));
  mesh.material = new THREE.ShaderMaterial({
    uniforms: { sky: u.sky, skyTop: u.skyTop },
    vertexShader: `attribute float seed; varying vec3 vP; varying vec3 vN; varying vec2 vW; varying float vS;
      void main(){ vec4 p = instanceMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = normalize( mat3( instanceMatrix ) * ( normal / vec3( dot( instanceMatrix[0].xyz, instanceMatrix[0].xyz ), dot( instanceMatrix[1].xyz, instanceMatrix[1].xyz ), dot( instanceMatrix[2].xyz, instanceMatrix[2].xyz ) ) ) ); vS = seed;
        vW = vec2( abs( normal.x ) > 0.5 ? position.z * length( instanceMatrix[2].xyz ) : position.x * length( instanceMatrix[0].xyz ), position.y * length( instanceMatrix[1].xyz ) ); if ( abs( normal.y ) > 0.5 ) vW = vec2( -1000.0 ); gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec2 vW; varying float vS; ${SKY}${NOISE}
      void main(){
        vec3 base = mix( vec3( 0.74, 0.72, 0.68 ), vec3( 0.62, 0.52, 0.42 ), step( 0.6, fract( vS * 7.3 ) ) ); base = mix( base, vec3( 0.42, 0.50, 0.56 ), step( 0.82, fract( vS * 3.1 ) ) );
        vec3 l = daylight( normalize( vN ), 1.0 ); if ( vN.y > 0.5 ) base *= 0.75;
        vec2 cell = vec2( 3.4, 3.6 ); vec2 q = vW / cell; vec2 f = fract( q ); vec2 fw = max( fwidth( q ), vec2( 0.0001 ) );
        // Edges as soft as one dot is wide, or the windows twinkle as you pass. Far off they turn into one even tone.
        vec2 e = max( fw, vec2( 0.04 ) ); vec2 lo = smoothstep( vec2( 0.16, 0.22 ) - e, vec2( 0.16, 0.22 ) + e, f ), hi = 1.0 - smoothstep( vec2( 0.84, 0.78 ) - e, vec2( 0.84, 0.78 ) + e, f ); float pane = mix( 0.38, lo.x * hi.x * lo.y * hi.y, 1.0 - smoothstep( 0.12, 0.42, max( fw.x, fw.y ) ) );
        vec3 c = mix( base * l, vec3( 0.13, 0.22, 0.32 ), vW.y < -10.0 ? 0.0 : pane * 0.8 );
        gl_FragColor = vec4( haze( c, vP, 9000.0 ), 1.0 ); ${END}
      }`,
  });
  mesh.frustumCulled = false;
  return mesh;
}

const FROM = new THREE.Vector3(24, 6.5, -15);
function bridge(u: Shared) {
  const a = TOWN - 0.06;
  const end = new THREE.Vector3(Math.cos(a) * (shore(a) + 40), 9, -Math.sin(a) * (shore(a) + 40));
  const line = new THREE.QuadraticBezierCurve3(FROM, FROM.clone().lerp(end, 0.5).add(new THREE.Vector3(60, 5, 90)), end);
  const n = 90;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = line.getPoint(i / n);
    const d = line.getTangent(i / n);
    const [sx, sz] = [-d.z, d.x].map((q) => (q / Math.hypot(d.x, d.z)) * 5.5);
    pos.push(p.x - sx, p.y, p.z - sz, p.x + sx, p.y, p.z + sz, p.x - sx, p.y - 1.7, p.z - sz, p.x + sx, p.y - 1.7, p.z + sz);
    if (i < n) for (const [q, w] of [[0, 1], [3, 2], [2, 0], [1, 3]]) idx.push(i * 4 + q, i * 4 + w, i * 4 + 4 + q, i * 4 + w, i * 4 + 4 + w, i * 4 + 4 + q);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  deck.setIndex(idx);
  const group = new THREE.Group();
  const flat = () =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { sky: u.sky, skyTop: u.skyTop },
      vertexShader: "varying vec3 vP; void main(){ vec4 p = modelMatrix * ( \n#ifdef USE_INSTANCING\n instanceMatrix * \n#endif\n vec4( position, 1.0 ) ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec3 vP; ${SKY} void main(){ vec3 n = normalize( cross( dFdx( vP ), dFdy( vP ) ) ); gl_FragColor = vec4( haze( vec3( 0.60, 0.59, 0.56 ) * daylight( n, 1.0 ), vP, 9000.0 ), 1.0 ); ${END} }`,
    });
  group.add(new THREE.Mesh(deck, flat()));
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 14, 2.2), flat(), 28);
  const o = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const t = (i + 1) / 29;
    const p = line.getPoint(t);
    const d = line.getTangent(t);
    o.position.set(p.x, p.y - 8.4, p.z);
    o.rotation.y = Math.atan2(d.x, d.z);
    o.updateMatrix();
    legs.setMatrixAt(i, o.matrix);
  }
  legs.frustumCulled = false;
  group.add(legs);
  return group;
}

/**
 * The loch. It shows a picture of everything else taken from below the surface, broken up by ripples: long smears
 * towards you, as sheltered water has.
 */
export class Water {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private rt: THREE.WebGLRenderTarget;
  private eye = new THREE.PerspectiveCamera();
  private m = new THREE.Matrix4();
  constructor(
    u: Shared,
    private share: number,
  ) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { sky: u.sky, skyTop: u.skyTop, time: u.time, seen: { value: this.rt.texture }, place: { value: this.m } },
        vertexShader: "uniform mat4 place; varying vec4 vQ; varying vec3 vP; void main(){ vP = position; vQ = place * vec4( position, 1.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
        fragmentShader: `varying vec4 vQ; varying vec3 vP; uniform sampler2D seen; uniform float time; ${SKY}${NOISE}${SHORE}
          // Ripples too small to see from here are left out, or they flicker. "foot" is how much water one dot covers.
          vec2 slope( vec2 p, float d, float foot ){
            vec2 s = vec2( 0.0 ); float t = time; float e = 0.35;
            for ( int i = 0; i < 4; i++ ) { float k = i == 0 ? 0.018 : i == 1 ? 0.07 : i == 2 ? 0.24 : 0.8; float w = ( i == 0 ? 0.5 : i == 1 ? 0.8 : i == 2 ? 1.0 : 0.9 ) * ( 1.0 - smoothstep( 0.4, 1.6, d * k * 0.0035 ) ) * ( 1.0 - smoothstep( 0.12, 0.42, foot * k * 1.7 ) );
              vec2 q = mat2( 0.8, 0.6, -0.6, 0.8 ) * p * k * vec2( 1.0, 1.7 ) + vec2( t * ( 0.10 + k * 0.5 ), float( i ) * 17.0 ); float c = noise( q ); s += w * vec2( noise( q + vec2( e, 0.0 ) ) - c, noise( q + vec2( 0.0, e ) ) - c ); }
            return s;
          }
          void main(){
            vec3 v = cameraPosition - vP; float d = length( v ); v /= d; if ( d > 900.0 && length( vP.xz ) > shore( atan( -vP.z, vP.x ) ) + 60.0 ) discard;
            vec2 s = slope( vP.xz, d, max( length( dFdx( vP.xz ) ), length( dFdy( vP.xz ) ) ) );
            // Streets of calmer and rougher water.
            float calm = smoothstep( 0.30, 0.72, noise( vP.xz * vec2( 0.0016, 0.0042 ) + time * 0.004 ) * 0.7 + noise( vP.xz * vec2( 0.006, 0.013 ) ) * 0.3 );
            float amp = mix( 0.028, 0.075, calm ); vec2 uv = vQ.xy / vQ.w * 0.5 + 0.5; float up = 0.35 + 0.65 * v.y;
            vec3 r = vec3( 0.0 ); float total = 0.0; float reach = mix( 0.018, 0.060, calm ) * ( 1.0 - 0.5 * v.y );
            for ( int i = -3; i <= 3; i++ ) { float f = float( i ) / 3.0; float w = 1.0 - 0.75 * abs( f ); vec2 q = uv + vec2( s.x * amp * up, s.y * amp * 1.6 + f * reach + 0.006 * calm ); r += w * textureLod( seen, clamp( q, 0.002, 0.998 ), 1.6 + 1.2 * calm ).rgb; total += w; } r /= total;
            float f = 0.03 + 0.97 * pow( 1.0 - max( dot( v, normalize( vec3( -s.x * 0.22, 1.0, -s.y * 0.22 ) ) ), 0.0 ), 5.0 ); f = clamp( f * 0.75 + 0.02, 0.0, 0.62 );
            // Clear and shallow round the quay and along the shore, deep blue between.
            float rim = length( max( abs( vP.xz - vec2( -2.0, 1.0 ) ) - vec2( 38.0, 32.0 ), 0.0 ) ); float shallow = 0.75 * exp( -rim / 38.0 ) + 0.6 * smoothstep( 420.0, 20.0, shore( atan( -vP.z, vP.x ) ) - length( vP.xz ) );
            vec3 deep = mix( vec3( 0.001, 0.085, 0.34 ), vec3( 0.005, 0.40, 0.52 ), min( shallow, 0.85 ) ) * ( 0.92 + 0.16 * calm );
            gl_FragColor = vec4( haze( mix( deep, r, f ), vP, 9000.0 ), 1.0 ); ${END} gl_FragColor.rgb += ( hash( gl_FragCoord.xy ) - 0.5 ) / 180.0;
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -4;
  }
  /** Takes the picture from under the water. `hide` stays out of it. */
  look(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) {
    const w = Math.max(2, Math.round(r.domElement.width * this.share));
    const h = Math.max(2, Math.round(r.domElement.height * this.share));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    cam.updateMatrixWorld();
    const e = this.eye;
    // Reflecting twice, once in the water and once left to right, keeps faces the right way round.
    const flip = new THREE.Matrix4().makeScale(1, -1, 1);
    e.matrixAutoUpdate = false;
    e.matrixWorldAutoUpdate = false;
    e.matrixWorld.multiplyMatrices(flip, cam.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    e.matrixWorldInverse.copy(e.matrixWorld).invert();
    const p = cam.projectionMatrix.clone();
    p.elements[9] *= -1;
    e.projectionMatrix.copy(p);
    // Only what is above the water: bend the near plane on to it.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.05).applyMatrix4(e.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const q = new THREE.Vector4((Math.sign(c.x) + p.elements[8]) / p.elements[0], (Math.sign(c.y) + p.elements[9]) / p.elements[5], -1, (1 + p.elements[10]) / p.elements[14]);
    c.multiplyScalar(2 / c.dot(q));
    const el = e.projectionMatrix.elements;
    [el[2], el[6], el[10], el[14]] = [c.x, c.y, c.z + 1, c.w];
    e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    this.m.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    const was = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    this.mesh.visible = false;
    const before = r.getRenderTarget();
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(scene, e);
    r.setRenderTarget(before);
    this.mesh.visible = true;
    hide.forEach((o, i) => (o.visible = was[i]));
  }
  dispose() {
    this.rt.dispose();
  }
}

export function world(u: Shared, phone: boolean) {
  const g = new THREE.Group();
  g.add(dome(u), hills(u), town(u, phone ? 0.6 : 1), bridge(u));
  return g;
}
export { bearing };
