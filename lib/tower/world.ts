import * as THREE from "three";
import { END, NOISE, SKY } from "./glsl";

/** Everything outside the building: the sky, the loch, the hills and the town across the water. Made here, not downloaded. */
type Pic = { value: THREE.Texture };
export type Shared = { sky: Pic; skyTop: { value: number }; time: { value: number }; /** For the ground and the building site, in shades of grey. */ mud: Pic; gravel: Pic; concrete: Pic };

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
        vec3 wood = mix( vec3( 0.020, 0.034, 0.030 ), vec3( 0.060, 0.062, 0.050 ), smoothstep( 60.0, 420.0, vP.y + rough * 160.0 ) );
        vec3 lit = vec3( 0.42, 0.62, 1.05 ) * ( 0.35 + 0.65 * n.y ) + vec3( 0.9, 0.55, 0.42 ) * max( dot( n, normalize( vec3( -0.86, 0.24, 0.44 ) ) ), 0.0 );
        gl_FragColor = vec4( haze( wood * lit * ( 0.6 + 0.8 * rough ), vP, 4300.0 ), 1.0 ); ${END}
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
        vec3 base = mix( vec3( 0.03, 0.055, 0.10 ), vec3( 0.07, 0.09, 0.13 ), fract( vS * 7.3 ) );
        vec3 c = base * ( vec3( 0.42, 0.62, 1.0 ) * ( 0.6 + 0.4 * vN.y ) + vec3( 0.7, 0.45, 0.36 ) * max( dot( vN, vec3( -0.88, 0.1, 0.45 ) ), 0.0 ) );
        vec2 cell = vec2( 3.4, 3.6 ); vec2 q = vW / cell; vec2 id = floor( q ); vec2 f = fract( q ); vec2 fw = max( fwidth( q ), vec2( 0.0001 ) );
        float on = step( 0.56 + 0.2 * fract( vS * 3.7 ), hash( id + vS * 91.0 ) );
        // Edges as soft as one dot is wide, or the windows twinkle as you pass.
        vec2 e = max( fw, vec2( 0.04 ) ); vec2 lo = smoothstep( vec2( 0.16, 0.22 ) - e, vec2( 0.16, 0.22 ) + e, f ), hi = 1.0 - smoothstep( vec2( 0.84, 0.78 ) - e, vec2( 0.84, 0.78 ) + e, f ); float pane = lo.x * hi.x * lo.y * hi.y;
        // Far off, single windows would twinkle, so they turn into an even glow.
        float near = 1.0 - smoothstep( 0.12, 0.42, max( fw.x, fw.y ) );
        float glow = vW.y < -10.0 ? 0.0 : mix( 0.085, on * pane, near ) * ( 0.55 + 0.9 * hash( id.yy + vS ) );
        vec3 warm = mix( vec3( 1.0, 0.62, 0.30 ), vec3( 0.82, 0.90, 1.0 ), step( 0.8, fract( vS * 13.7 ) ) );
        gl_FragColor = vec4( haze( c + warm * glow * 1.5, vP, 5200.0 ), 1.0 ); ${END}
      }`,
  });
  mesh.frustumCulled = false;
  return mesh;
}

/** Points of light: along the shore, up the hillsides, over the bridge and round the quay. */
export function lights(places: number[][]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(places.flatMap((p) => p.slice(0, 3)), 3));
  g.setAttribute("tint", new THREE.Float32BufferAttribute(places.flatMap((p) => [p[3], p[4]]), 2));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { tall: { value: 1500 } },
    vertexShader: "attribute vec2 tint; uniform float tall; varying float vT; varying float vA; void main(){ vec4 p = viewMatrix * vec4( position, 1.0 ); float s = tint.x * tall / -p.z; vA = min( 1.0, s / 2.2 ); vA *= vA; gl_PointSize = clamp( s, 2.2, 40.0 ); vT = tint.y; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying float vT; varying float vA; void main(){ float d = length( gl_PointCoord - 0.5 ) * 2.0; float a = pow( max( 1.0 - d, 0.0 ), 2.0 ) + 1.4 * smoothstep( 0.34, 0.12, d ); gl_FragColor = vec4( mix( vec3( 1.0, 0.60, 0.26 ), vec3( 0.80, 0.90, 1.0 ), vT ) * 1.7, 1.0 ); ${END} gl_FragColor *= a * ( 0.25 + 0.75 * vA ); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 3;
  return p;
}

const FROM = new THREE.Vector3(24, 6.5, -15);
function bridge(u: Shared) {
  const a = TOWN - 0.06;
  const end = new THREE.Vector3(Math.cos(a) * (shore(a) + 40), 9, -Math.sin(a) * (shore(a) + 40));
  const line = new THREE.QuadraticBezierCurve3(FROM, FROM.clone().lerp(end, 0.5).add(new THREE.Vector3(60, 5, 90)), end);
  const n = 90;
  const pos: number[] = [];
  const idx: number[] = [];
  const lamps: number[][] = [];
  const road: number[] = [];
  const far = line.getLength();
  for (let i = 0; i <= n; i++) {
    const p = line.getPoint(i / n);
    const d = line.getTangent(i / n);
    const [sx, sz] = [-d.z, d.x].map((q) => (q / Math.hypot(d.x, d.z)) * 5.5);
    pos.push(p.x - sx, p.y, p.z - sz, p.x + sx, p.y, p.z + sz, p.x - sx, p.y - 1.7, p.z - sz, p.x + sx, p.y - 1.7, p.z + sz);
    for (const s of [-5.5, 5.5, -5.5, 5.5]) road.push(s, (i / n) * far);
    if (i < n) for (const [q, w] of [[0, 1], [3, 2], [2, 0], [1, 3]]) idx.push(i * 4 + q, i * 4 + w, i * 4 + 4 + q, i * 4 + w, i * 4 + 4 + w, i * 4 + 4 + q);
    if (i % 2 === 0) for (const s of [-0.92, 0.92]) lamps.push([p.x + sx * s, p.y + 5.5, p.z + sz * s, 1.5, 0]);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  deck.setAttribute("road", new THREE.Float32BufferAttribute(road, 2));
  deck.setIndex(idx);
  const group = new THREE.Group();
  const flat = (glow: number) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { sky: u.sky, skyTop: u.skyTop, concrete: u.concrete, glow: { value: glow } },
      vertexShader: "attribute vec2 road; varying vec2 vR; varying vec3 vP; void main(){ vR = road; vec4 p = modelMatrix * ( \n#ifdef USE_INSTANCING\n instanceMatrix * \n#endif\n vec4( position, 1.0 ) ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `varying vec2 vR; varying vec3 vP; uniform float glow; uniform sampler2D concrete; ${SKY} void main(){ vec3 n = cross( dFdx( vP ), dFdy( vP ) ); n /= max( length( n ), 0.00001 ); // Edge on it has no slope to go by, and a plain normalize gives a white blot.
         vec3 c = vec3( 0.09, 0.11, 0.15 ) * ( 0.7 + 0.5 * abs( n.y ) ) + vec3( 0.30, 0.17, 0.075 ) * glow * abs( n.y );
         // Two lanes with their lines, a pavement either side, and light under each pair of lamps.
         if ( glow > 0.5 && abs( n.y ) > 0.5 ) { float w = max( fwidth( vR.x ), 0.001 ); float x = abs( vR.x ); float line = smoothstep( 0.10 + w, 0.10, x ) * step( 0.5, fract( vR.y / 9.0 ) ) + smoothstep( 0.09 + w, 0.09, abs( x - 3.7 ) ); float walk = smoothstep( 4.1 - w, 4.1, x );
           c *= ( 0.55 + 0.9 * texture2D( concrete, vR / 6.0 ).r ) * mix( 0.62, 1.15, walk ); c += vec3( 0.62, 0.56, 0.47 ) * line * min( 1.0, 0.2 / w ) * 0.8; }
         gl_FragColor = vec4( haze( c, vP, 5200.0 ), 1.0 ); ${END} }`,
    });
  group.add(new THREE.Mesh(deck, flat(1)));
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 14, 2.2), flat(0), 28);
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
  return { group, lamps };
}

/**
 * The loch. It shows a picture of everything else taken from below the surface, broken up by ripples: long smears of
 * light towards you, as still water has at dusk.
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
            float f = 0.03 + 0.97 * pow( 1.0 - max( dot( v, normalize( vec3( -s.x * 0.22, 1.0, -s.y * 0.22 ) ) ), 0.0 ), 5.0 ); f = clamp( f * 1.15 + 0.06, 0.0, 0.94 );
            vec3 deep = vec3( 0.001, 0.016, 0.085 ) * ( 1.0 + 0.6 * calm );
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
  const r = rand(12);
  const spots: number[][] = [];
  for (let i = 0; i < 620; i++) {
    const a = r() * Math.PI * 2;
    const gap = apart(a, -2.55) < 0.55;
    if (gap && r() < 0.85) continue;
    const near = apart(a, TOWN) < 0.75;
    const d = shore(a) + (near ? 12 + r() * 60 : 20 + r() ** 3 * 500);
    spots.push([Math.cos(a) * d, 9 + (d - shore(a)) * 0.10, -Math.sin(a) * d, 2.4 + r() * 2.6, r() < 0.12 ? 1 : 0]);
  }
  const b = bridge(u);
  const pts = lights([...spots, ...b.lamps]);
  g.add(dome(u), hills(u), town(u, phone ? 0.6 : 1), b.group, pts);
  return { group: g, lights: pts };
}
export { bearing };
