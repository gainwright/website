import * as THREE from "three";
import { END, SKY, SUN } from "./glsl";
import { YARD } from "./plan";

/** Everything past the hoarding: the sky, the streets, the town and the hills. Made here, not downloaded. */
export type Shared = { cloud: { value: THREE.Texture }; time: { value: number } };

export const rand = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
/** The streets run round the site's own block and repeat from there: middle of the block, its size, and the street between. */
export const MID = [0, -9];
const BLOCK = [68, 54];
const ROAD = 17;
export const PITCH = [BLOCK[0] + ROAD, BLOCK[1] + ROAD];

const STREETS = `
const vec2 MID = vec2( ${MID[0].toFixed(1)}, ${(-MID[1]).toFixed(1)} ); const vec2 PITCH = vec2( ${PITCH[0].toFixed(1)}, ${PITCH[1].toFixed(1)} ); const float ROAD = ${ROAD.toFixed(1)};
// How far a place is from the middle of the nearest street each way.
vec2 street( vec2 p ){ return abs( mod( p - MID, PITCH ) - PITCH * 0.5 ); }
`;

function dome(u: Shared) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { cloud: u.cloud },
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }",
    // A touch of grain, or a sky this smooth shows its steps.
    fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor = vec4( skyAt( normalize( vD ), 1.0 ), 1.0 ); ${END} gl_FragColor.rgb += ( hash( gl_FragCoord.xy ) - 0.5 ) / 160.0; }`,
  });
  const d = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m);
  d.frustumCulled = false;
  d.renderOrder = -10;
  return d;
}

const GROUND = `
      void main(){
        if ( vP.x > ${YARD[0].toFixed(1)} && vP.x < ${YARD[2].toFixed(1)} && vP.z > ${(-YARD[3]).toFixed(1)} && vP.z < ${(-YARD[1]).toFixed(1)} ) discard;
        vec2 p = vP.xz; float foot = max( length( dFdx( p ) ), length( dFdy( p ) ) ); vec2 s = street( p ); float e = max( foot, 0.05 );
        float road = 1.0 - smoothstep( 4.9 - e, 4.9 + e, min( s.x, s.y ) ); float path = 1.0 - smoothstep( ROAD * 0.5 - e, ROAD * 0.5 + e, min( s.x, s.y ) );
        float grain = mix( 0.88 + 0.24 * noise( p * 1.7 ), 1.0, smoothstep( 0.2, 1.0, foot ) ) * ( 0.92 + 0.16 * noise( p * 0.13 ) );
        // Gardens and parks between the houses.
        vec3 yard = mix( vec3( 0.105, 0.165, 0.048 ), vec3( 0.17, 0.215, 0.085 ), noise( p * 0.09 ) );
        // Up close, grass is tufts, clover and bald patches, mown in stripes, longer and darker where it meets the path.
        float near = 1.0 - smoothstep( 0.08, 0.5, foot ); float mid = 1.0 - smoothstep( 0.5, 3.0, foot );
        float tuft = noise( p * 2.6 ) * 0.5 + noise( p * 7.3 + 11.0 ) * 0.32 + noise( p * 17.0 + 5.0 ) * 0.18; yard *= 1.0 + ( tuft - 0.5 ) * 0.85 * near;
        float dry = smoothstep( 0.52, 0.8, noise( p * 0.31 + 40.0 ) * 0.65 + noise( p * 1.1 ) * 0.35 ); yard = mix( yard, vec3( 0.225, 0.20, 0.105 ), dry * 0.28 * mid );
        yard *= 1.0 + 0.09 * mid * smoothstep( -0.25, 0.25, sin( ( p.x + p.y * 0.18 ) * 1.35 ) ) - 0.045 * mid;
        yard *= mix( 1.0, 0.72, ( 1.0 - smoothstep( 0.0, 1.3, min( s.x, s.y ) - ROAD * 0.5 ) ) * mid ) * vec3( 0.86, 0.9, 0.86 );
        // Slabs on the path, patches and tyre-dark lanes on the road.
        vec2 slab = abs( fract( p / 0.9 ) - 0.5 ) * 0.9; float joint = smoothstep( 0.45 - 0.02 - foot, 0.45, max( slab.x, slab.y ) );
        vec3 c = mix( yard, vec3( 0.36, 0.35, 0.33 ) * ( 0.92 + 0.16 * hash( floor( p / 0.9 ) ) * near ) * ( 1.0 - 0.35 * joint * near ), path ); c = mix( c, vec3( 0.125, 0.130, 0.138 ) * ( 0.8 + 0.3 * smoothstep( 0.35, 0.6, noise( p * 0.21 + 9.0 ) ) ) * ( 1.0 - 0.12 * smoothstep( 1.1, 0.2, abs( min( s.x, s.y ) - 2.4 ) ) ), road );
        // A broken white line, away from the crossings.
        float line = ( 1.0 - smoothstep( 0.07, 0.07 + e, s.x ) ) * step( 0.5, fract( p.y / 6.0 ) ) * step( 9.0, s.y ) + ( 1.0 - smoothstep( 0.07, 0.07 + e, s.y ) ) * step( 0.5, fract( p.x / 6.0 ) ) * step( 9.0, s.x );
        c = mix( c, vec3( 0.7 ), line * ( 1.0 - smoothstep( 0.1, 0.5, foot ) ) );
        gl_FragColor = vec4( haze( c * grain * daylight( vec3( 0.0, 1.0, 0.0 ), SUNLIT ), vP, 4200.0 ), 1.0 ); ${END} gl_FragColor.rgb += ( hash( gl_FragCoord.xy ) - 0.5 ) / 200.0;
      }`;

function ground(u: Shared) {
  const m = new THREE.ShaderMaterial({
    uniforms: { cloud: u.cloud },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec3 vP; ${SKY}${STREETS}${GROUND.replace("SUNLIT", "1.0")}`,
  });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(0, -0.06, 0), m);
  g.frustumCulled = false;
  g.renderOrder = -4;
  return g;
}

/**
 * Shadows: each building pressed flat along the way the sun shines, and painted with the same ground, only out of the
 * sun. Two that overlap are no darker than one.
 */
function shadows(u: Shared, boxes: Building[], round: { x: number; y: number; size: number }[]) {
  const make = (geo: THREE.BufferGeometry, n: number, set: (o: THREE.Object3D, i: number) => void) => {
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { cloud: u.cloud },
      vertexShader: `varying vec3 vP; void main(){ vec4 p = instanceMatrix * vec4( position, 1.0 ); vP = vec3( p.x - p.y * ${(SUN[0] / SUN[1]).toFixed(4)}, -0.06, p.z - p.y * ${(SUN[2] / SUN[1]).toFixed(4)} ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }`,
      fragmentShader: `varying vec3 vP; ${SKY}${STREETS}${GROUND.replace("SUNLIT", "0.0")}`,
    });
    const mesh = new THREE.InstancedMesh(geo, m, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) (set(o, i), o.updateMatrix(), mesh.setMatrixAt(i, o.matrix));
    mesh.frustumCulled = false;
    mesh.renderOrder = -3;
    return mesh;
  };
  const near = boxes.filter((b) => Math.hypot(b.x, b.y) < 900);
  // A crown with lumps in it, or its shadow is a coin.
  const crown = new THREE.IcosahedronGeometry(1, 5);
  const at = crown.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const k = 0.94 + 0.08 * Math.sin(x * 6 + y * 3) + 0.07 * Math.sin(z * 8 - x * 4) + 0.04 * Math.sin(y * 13 + z * 11 + x * 15);
    at.setXYZ(i, x * k, y * k, z * k);
  }
  return [
    make(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), near.length, (o, i) => {
      const b = near[i];
      o.position.set(b.x, 0, -b.y);
      o.rotation.y = b.turn ? Math.PI / 2 : 0;
      o.scale.set(b.w, b.h + b.roof * 0.6, b.d);
    }),
    make(crown, round.length, (o, i) => {
      const t = round[i];
      o.position.set(t.x, 15 * t.size, -t.y);
      o.rotation.set(0, i, 0);
      o.scale.set(9 * t.size, 7 * t.size, 8.4 * t.size);
    }),
  ];
}

type Building = { x: number; y: number; w: number; d: number; h: number; turn: boolean; seed: number; kind: number; roof: number };
/** Rows of houses near the site, bigger things further off, and a middle of town to the north east. */
export function buildings(dense: number): Building[] {
  const r = rand(77);
  const out: Building[] = [];
  const far = 1500;
  for (let i = -18; i <= 18; i++)
    for (let j = -21; j <= 21; j++) {
      const [cx, cy] = [MID[0] + i * PITCH[0], MID[1] + j * PITCH[1]];
      const d = Math.hypot(cx, cy);
      const roll = r();
      if ((!i && !j) || d > far || park(i, j)) continue;
      const add = (x: number, y: number, w: number, dd: number, h: number, kind: number, roof = 0, turn = false) => out.push({ x, y, w, d: dd, h, kind, roof, turn, seed: r() });
      const city = Math.exp(-(((cx - 420) / 260) ** 2) - ((cy - 470) / 240) ** 2);
      const [W, H] = [BLOCK[0] / 2, BLOCK[1] / 2];
      if (d > 520) {
        if (r() > dense) continue;
        // Too far off for houses to be told apart.
        const n = city > 0.15 ? 3 : 4;
        for (let k = 0; k < n; k++) {
          const x = cx + (k - (n - 1) / 2) * (BLOCK[0] / n);
          const tall = 8 + r() * 9 + city * (30 + 120 * r() ** 2);
          add(x, cy + (r() - 0.5) * 16, BLOCK[0] / n - 3 - r() * 5, 22 + r() * 20, tall, city > 0.15 ? 2 : 1);
        }
        continue;
      }
      if (city > 0.22 || (roll < 0.26 && d > 130)) {
        // Offices and flats, taller towards the middle of town.
        const cap = Math.max(11, Math.min(200, (d - 60) * 0.24));
        const n = 2 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const w = BLOCK[0] / n - 5;
          add(cx + (k - (n - 1) / 2) * (BLOCK[0] / n), cy + (r() - 0.5) * 6, w, 24 + r() * 18, Math.min(cap, 13 + r() * 14 + city * (24 + 80 * r() ** 2)), 2);
        }
        continue;
      }
      // Terraces round all four sides, with chimneys' worth of variety in the height.
      for (const s of [-1, 1]) {
        let x = -W + 1;
        while (x < W - 6) {
          const w = Math.min(W - 1 - x, 12 + r() * 14);
          add(cx + x + w / 2, cy + s * (H - 6), w - 0.05, 9.4, 6.2 + Math.floor(r() * 2.3) * 2.7, 0, 3.2);
          x += w;
        }
        if (r() < 0.8) add(cx + s * (W - 6.2), cy, 2 * H - 26 - r() * 6, 9, 6.2 + Math.floor(r() * 2) * 2.7, 0, 3.0, true);
      }
    }
  return out;
}
/** Blocks with grass and trees where the houses would be. */
const PARKS = [[0, -1], [-1, -1], [-2, 1], [2, -2], [-4, 0], [1, 4], [-3, -4]];
const park = (i: number, j: number) => PARKS.some(([a, b]) => a === i && b === j);

export function trees() {
  const r = rand(5);
  const list: { x: number; y: number; size: number; kind: number }[] = [];
  // The one across the road is grass only: you look over it from outside, and leaves that close shimmer.
  for (const [i, j] of PARKS.slice(1))
    for (let k = 0; k < 16; k++) list.push({ x: MID[0] + i * PITCH[0] + (r() - 0.5) * 60, y: MID[1] + j * PITCH[1] + (r() - 0.5) * 46, size: 0.36 + r() * 0.2, kind: k % 2 });
  // Along the pavements of the streets round the site.
  for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) if (r() < 0.75) list.push({ x: k * 21 + 6, y: MID[1] + s * (PITCH[1] / 2 + 7.2), size: 0.28 + r() * 0.08, kind: r() < 0.5 ? 0 : 1 });
  return list;
}

function town(u: Shared, dense: number) {
  const list = buildings(dense);
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofs = list.filter((b) => b.roof);
  // A ridge along x, with the gable ends.
  const e = new THREE.BufferGeometry();
  const v = (a: number[][]) => a.flat();
  e.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      v([
        [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0],
        [0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0],
        [0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, 0], [-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0],
      ]),
      3,
    ),
  );
  const make = (geo: THREE.BufferGeometry, bs: Building[], base: (b: Building) => number, tall: (b: Building) => number, over: number) => {
    const mesh = new THREE.InstancedMesh(geo, undefined, bs.length);
    const info = new Float32Array(bs.length * 4);
    const o = new THREE.Object3D();
    bs.forEach((b, i) => {
      o.position.set(b.x, base(b), -b.y);
      o.rotation.y = b.turn ? Math.PI / 2 : 0;
      o.scale.set(b.w + (over ? 0 : 0), tall(b), b.d + over);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      info.set([b.w, b.h, b.seed, b.kind], i * 4);
    });
    geo.setAttribute("info", new THREE.InstancedBufferAttribute(info, 4));
    mesh.frustumCulled = false;
    return mesh;
  };
  const vertex = `attribute vec4 info; varying vec3 vP; varying vec2 vW; varying vec4 vI; varying float vTop;
    void main(){ vec4 p = instanceMatrix * vec4( position, 1.0 ); vP = p.xyz; vI = info; vTop = step( 0.5, abs( normal.y ) );
      vW = vec2( abs( normal.x ) > 0.5 ? position.z * length( instanceMatrix[2].xyz ) : position.x * length( instanceMatrix[0].xyz ), position.y * length( instanceMatrix[1].xyz ) ); gl_Position = projectionMatrix * viewMatrix * p; }`;
  const LIGHT = `
    vec3 facing(){ return normalize( cross( dFdx( vP ), dFdy( vP ) ) ); }
    // Walls get darker towards the pavement, where the other side of the street is in the way.
    vec3 lightOn( vec3 n, float high ){ return daylight( n, 1.0 ) * mix( 0.68, 1.0, smoothstep( 0.0, 9.0, high ) + abs( n.y ) ); }`;
  const walls = make(g, list, () => -0.05, (b) => b.h, 0);
  walls.material = new THREE.ShaderMaterial({
    uniforms: { cloud: u.cloud },
    vertexShader: vertex,
    fragmentShader: `varying vec3 vP; varying vec2 vW; varying vec4 vI; varying float vTop; ${SKY}${LIGHT}
      void main(){
        vec3 n = facing(); float s = vI.z; float k = vI.w; float house = 1.0 - step( 0.5, k ); float office = step( 1.5, k );
        vec3 brick = mix( vec3( 0.36, 0.165, 0.10 ), vec3( 0.52, 0.42, 0.29 ), step( 0.55, fract( s * 5.3 ) ) ); brick = mix( brick, vec3( 0.68, 0.66, 0.61 ), step( 0.82, fract( s * 9.1 ) ) );
        vec3 slab = mix( vec3( 0.44, 0.45, 0.47 ), vec3( 0.58, 0.53, 0.46 ), fract( s * 7.7 ) ); vec3 wall = mix( slab, brick, max( house, step( 0.7, fract( s * 3.1 ) ) * ( 1.0 - office ) ) );
        vec2 cell = house > 0.5 ? vec2( 2.45, 2.7 ) : office > 0.5 ? vec2( 1.8 + 1.4 * fract( s * 4.4 ), 3.4 ) : vec2( 3.0, 3.1 );
        vec2 q = vec2( vW.x / cell.x + 0.5, vW.y / cell.y ); vec2 id = floor( q ); vec2 f = fract( q ); vec2 fw = max( fwidth( q ), vec2( 0.0001 ) );
        vec2 lo = house > 0.5 ? vec2( 0.29, 0.30 ) : office > 0.5 ? vec2( 0.07, 0.24 ) : vec2( 0.2, 0.26 ), hi = house > 0.5 ? vec2( 0.71, 0.84 ) : office > 0.5 ? vec2( 0.93, 0.90 ) : vec2( 0.8, 0.86 );
        // Edges as soft as one dot is wide, or the windows twinkle as you pass.
        vec2 a = smoothstep( lo - fw, lo + fw, f ), b = 1.0 - smoothstep( hi - fw, hi + fw, f ); float pane = a.x * a.y * b.x * b.y;
        float side = step( 0.5, abs( n.x ) ); float r = hash( id + floor( s * 911.0 ) + side * 37.0 );
        float near = 1.0 - smoothstep( 0.09, 0.32, max( fw.x, fw.y ) ); float full = ( hi.x - lo.x ) * ( hi.y - lo.y ); if ( vTop > 0.5 || vW.y > vI.y - 0.5 ) { pane = 0.0; full = 0.0; }
        // A frame round each window and a bar across it.
        float bar = house > 0.5 ? smoothstep( 0.03, 0.03 + fw.y, abs( f.y - 0.57 ) ) : office > 0.5 ? 1.0 : smoothstep( 0.03, 0.03 + fw.x, abs( f.x - 0.5 ) ); vec2 g_ = clamp( ( f - lo ) / ( hi - lo ), 0.0, 1.0 );
        vec3 v = normalize( vP - cameraPosition ); vec3 m = reflect( v, n ); vec3 dark = vec3( 0.035, 0.042, 0.052 ) * ( 0.6 + 0.9 * r ) + skyAt( normalize( vec3( m.x, abs( m.y ) + 0.06, m.z ) ), 0.0 ) * ( ( office > 0.5 ? 0.15 : 0.05 ) + 0.5 * pow( 1.0 - abs( dot( v, n ) ), 4.0 ) );
        // Blinds and curtains in some of them.
        dark = mix( dark, vec3( 0.62, 0.60, 0.55 ) * lightOn( n, vP.y ) * 0.55, step( 0.72, r ) * step( 1.0 - 0.7 * fract( r * 17.0 ), g_.y ) * near ); vec3 glass = mix( dark, vec3( 0.75 ) * lightOn( n, vP.y ), ( 1.0 - bar ) * near * house * 0.8 );
        float course = mix( 1.0, 0.92 + 0.16 * hash( floor( vec2( vW.x * 4.4 + 0.5 * mod( floor( vW.y * 13.0 ), 2.0 ), vW.y * 13.0 ) ) ), 1.0 - smoothstep( 0.02, 0.10, fwidth( vW.y ) ) ); float band = office > 0.5 ? 1.0 : 1.0 + 0.35 * house * smoothstep( 0.05, 0.0, abs( f.y - lo.y + 0.04 ) - 0.02 ) * step( lo.x - 0.04, f.x ) * step( f.x, hi.x + 0.04 ) * near;
        if ( vTop > 0.5 ) { wall = vec3( 0.34, 0.345, 0.35 ); course = 0.9 + 0.2 * noise( vP.xz * 0.4 ); band = 1.0; }
        vec3 c = wall * course * band * lightOn( n, vP.y ); c = mix( c, glass, mix( full, pane, near ) );
        gl_FragColor = vec4( haze( c, vP, 4200.0 ), 1.0 ); ${END}
      }`,
  });
  // Chimney stacks, two to a roof, on the houses near enough to see them.
  const r = rand(9);
  const stacks = roofs.flatMap((b) =>
    [-0.5, 0.5].map((k): Building => {
      const along = k * (b.w - 1.4 - r() * 3);
      return { ...b, x: b.x + (b.turn ? 0 : along), y: b.y + (b.turn ? along : 0), w: 0.7, d: 1.5, seed: b.seed, roof: b.h + b.roof, h: 0.4 };
    }),
  );
  const chimneys = make(g.clone(), stacks, (b) => b.roof - 1.6, () => 2.9, 0);
  chimneys.material = walls.material;
  const tops = make(e, roofs, (b) => b.h - 0.05, (b) => b.roof, 0.7);
  e.setAttribute("normal", new THREE.Float32BufferAttribute(v([...Array(6).fill([0, 1, 0]), ...Array(6).fill([0, 1, 0]), ...Array(3).fill([1, 0, 0]), ...Array(3).fill([-1, 0, 0])]), 3));
  tops.material = new THREE.ShaderMaterial({
    uniforms: { cloud: u.cloud },
    vertexShader: vertex,
    fragmentShader: `varying vec3 vP; varying vec2 vW; varying vec4 vI; varying float vTop; ${SKY}${LIGHT}
      void main(){ vec3 n = facing(); float s = vI.z; vec3 tile = mix( vec3( 0.19, 0.20, 0.225 ), vec3( 0.30, 0.118, 0.072 ), step( 0.6, fract( s * 13.1 ) ) );
        float d = fwidth( vP.y ); float rows = mix( 1.0, 0.84 + 0.32 * fract( vP.y * 4.2 ), 1.0 - smoothstep( 0.03, 0.12, d ) );
        vec3 c = tile * rows * ( 0.85 + 0.3 * noise( vP.xz * 0.7 ) ) * lightOn( n, 30.0 ) * 1.05; gl_FragColor = vec4( haze( c, vP, 4200.0 ), 1.0 ); ${END} }`,
  });
  return [walls, tops, chimneys];
}

function hills(u: Shared) {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 260;
  for (const [k, [r, tall]] of [[2600, 120], [3700, 330]].entries()) {
    const at = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const h = tall * (0.45 + 0.25 * Math.sin(a * 3 + k * 2) + 0.16 * Math.sin(a * 7 + 1 + k) + 0.09 * Math.sin(a * 17 + k * 5) + 0.04 * Math.sin(a * 41));
      pos.push(Math.cos(a) * r, -5, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r);
      if (i < n) idx.push(at + i * 2, at + i * 2 + 1, at + i * 2 + 2, at + i * 2 + 1, at + i * 2 + 3, at + i * 2 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { cloud: u.cloud },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec3 vP; ${SKY} void main(){ gl_FragColor = vec4( haze( vec3( 0.13, 0.21, 0.10 ), vP, 4600.0 ), 1.0 ); ${END} }`,
  });
  const h = new THREE.Mesh(g, m);
  h.frustumCulled = false;
  h.renderOrder = -6;
  return h;
}

/** The site's own building, for the shadow it throws over the hoarding. */
const OURS: Building = { x: 0, y: 0, w: 30, d: 18, h: 20, turn: false, seed: 0, kind: 1, roof: 0 };

export function world(u: Shared, phone: boolean) {
  const g = new THREE.Group();
  const dense = phone ? 0.55 : 1;
  g.add(dome(u), ground(u), ...shadows(u, [...buildings(dense), OURS], trees()), hills(u), ...town(u, dense));
  return g;
}
