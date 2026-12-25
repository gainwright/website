import * as THREE from "three";
import { END, GROUNDS, NOISE, SKY } from "./glsl";
import { GROUND, HOMES, STOREY, levelY } from "./homes";
import { BATH, EAST, NORTH, OWN, POOL, SOUTH, WEST, arc, slab, walls, type Pt } from "./plan";
import { lights, type Shared } from "./world";

/** Where the home you can walk round is, and which level is picked out. Shared by everything on the building. */
export type Marks = {
  own: { value: number };
  pick: { value: number };
  bright: { value: number };
  /** How many floors are up, how many are lit, and how much of the quay is still a building site. See rise.ts. */
  rise: { value: number };
  lights: { value: number };
  site: { value: number };
};
/** Once it is built. */
export const DONE = 999;

const v3 = (p: Pt, y: number) => [p[0], y, -p[1]];

/** A flat ring between the slab's edge and a hole or two. */
function ring(outer: Pt[], holes: Pt[][], y: number, up: boolean) {
  const s = new THREE.Shape(outer.map((p) => new THREE.Vector2(...p)));
  s.holes.push(...holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p)))));
  const g = new THREE.ShapeGeometry(s);
  const p = g.attributes.position;
  const pos: number[] = [];
  const nor: number[] = [];
  const i = [...g.index!.array];
  for (let k = 0; k < p.count; k++) (pos.push(...v3([p.getX(k), p.getY(k)], y)), nor.push(0, up ? 1 : -1, 0));
  if (!up) for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  return { pos, nor, idx: i };
}
/** An upright band along some points, facing outwards when they go anticlockwise. */
function band(pts: Pt[], y0: number, y1: number, closed = true) {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b] = [pts[i], pts[(i + 1) % n]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-5) continue;
    const o = [(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
    const at = pos.length / 3;
    pos.push(...v3(a, y0), ...v3(b, y0), ...v3(b, y1), ...v3(a, y1));
    for (let k = 0; k < 4; k++) nor.push(...o);
    idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  return { pos, nor, idx };
}
function join(parts: { pos: number[]; nor: number[]; idx: number[] }[]) {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const p of parts) {
    const at = pos.length / 3;
    for (const i of p.idx) idx.push(i + at);
    for (const q of p.pos) pos.push(q);
    for (const q of p.nor) nor.push(q);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** The outline, moved in by a little. Good enough for a shape this round. */
const inset = (by: number, n = 12): Pt[] => [...arc(-11, -5.5, 6 - by, 180, 270, n), ...arc(11, -5.5, 6 - by, 270, 360, n), ...arc(11, 5.5, 6 - by, 0, 90, n), ...arc(-11, 5.5, 6 - by, 90, 180, n)];

function stack(g: THREE.BufferGeometry, m: THREE.Material, levels: number[]) {
  const t = new THREE.InstancedMesh(g, m, levels.length);
  const o = new THREE.Matrix4();
  levels.forEach((l, i) => t.setMatrixAt(i, o.makeTranslation(0, levelY(l), 0)));
  g.setAttribute("level", new THREE.InstancedBufferAttribute(new Float32Array(levels), 1));
  t.frustumCulled = false;
  return t;
}
// While the home rides between floors, the one it is passing through steps out of the way.
// While the tower goes up, a floor isn't there until its turn, and then it is lowered in. `lag` is how many floors behind the
// slabs a trade is.
const vert = (lag: number, drop = 0) => `attribute float level; uniform float own, rise; varying vec3 vP; varying vec3 vL; varying vec3 vN; varying float vF; void main(){ vL = position; vN = normal; vF = level; vec4 p = instanceMatrix * vec4( position, 1.0 ); float up = rise - level - ${lag.toFixed(1)}; p.y += ${drop.toFixed(1)} * pow( 1.0 - clamp( up / 0.8, 0.0, 1.0 ), 2.0 ); vP = p.xyz; float gap = abs( level - own ); gl_Position = up < 0.0 || ( gap > 0.02 && gap < 0.98 ) ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * p; }`;
/** Who is in: how brightly each level is lit, and whether this is the one picked out. */
const LIT = `uniform float own, pick, bright, lights;
  float lamps( float f ){ if ( lights < f ) return 0.0; float h = hash( vec2( f * 3.1, 7.7 ) ); return smoothstep( 0.0, 1.6, lights - f ) * max( mix( 0.10, 1.0, smoothstep( 0.16, 0.30, h ) ) * ( 0.62 + 0.5 * hash( vec2( f, 2.3 ) ) ), 1.0 - step( 0.5, abs( f - own ) ) ); }
  float picked( float f ){ return bright * ( 1.0 - step( 0.5, abs( f - pick ) ) ); }`;

/** The whole tower but for the one home that was lit in Blender. */
export function building(u: Shared, k: Marks, phone: boolean) {
  const group = new THREE.Group();
  const all = Array.from({ length: HOMES }, (_, i) => i + 1);
  const shared = { sky: u.sky, skyTop: u.skyTop, time: u.time, own: k.own, pick: k.pick, bright: k.bright, rise: k.rise, lights: k.lights, site: k.site, mud: u.mud, gravel: u.gravel, concrete: u.concrete };
  const glass = walls;
  const p = POOL;
  const hole = box(p.x0 - p.edge, p.y0 - p.edge, p.x1 + p.edge, p.y1 + p.edge);

  // ---- floors
  const out = slab(phone ? 7 : 12);
  const floor = join([ring(out, [glass, hole], -0.03, true), ring(out, [glass], -0.7, false), band(out, -0.7, -0.03)]);
  const stone = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: vert(0, 5),
    fragmentShader: `varying vec3 vP; varying vec3 vL; varying vec3 vN; varying float vF; ${SKY}${NOISE}${LIT}${GROUNDS}
      float gap( vec2 q ){ vec2 c = vec2( ${((WEST + EAST) / 2).toFixed(2)}, 0.0 ); vec2 h = vec2( ${((EAST - WEST) / 2 - 5).toFixed(2)}, ${(NORTH - 5).toFixed(2)} ); return length( max( abs( q - c ) - h, 0.0 ) ) - 5.0; }
      void main(){
        // The home below has its own ceilings.
        if ( vN.y < -0.5 && abs( vF - 1.0 - own ) < 0.02 ) { vec2 mid = vec2( ${((WEST + EAST) / 2).toFixed(2)}, 0.0 ); vec2 h = vec2( ${((EAST - WEST) / 2 - 0.04).toFixed(2)}, ${(NORTH - 0.04).toFixed(2)} ); vec2 a = abs( vL.xz - mid ); float r = vL.z > 0.0 ? 5.0 : 0.0; if ( length( max( a - h + r, 0.0 ) ) - r <= 0.0 && a.x < h.x && a.y < h.y ) discard; }

        // Slabs stop short of the home that is in place: it brought its own.
        vec3 n = normalize( vN ); float d = max( gap( vL.xz ), 0.0 ); vec3 c = vec3( 0.36, 0.34, 0.31 );
        vec3 sky3 = vec3( 0.30, 0.44, 0.74 ) * ( n.y > 0.5 ? 0.42 : n.y < -0.5 ? 0.10 : 0.62 ) + vec3( 1.0, 0.55, 0.32 ) * 0.55 * max( dot( n, normalize( vec3( -0.86, 0.1, 0.44 ) ) ), 0.0 );
        float f = n.y < -0.5 ? vF - 1.0 : vF; vec3 warm = vec3( 1.0, 0.66, 0.38 );
        vec3 l = sky3;
        // Work lights, on the floors where the work is.
        l += warm * ( n.y > 0.5 ? 0.5 : n.y < -0.5 ? 1.0 : 0.1 ) * exp( -max( rise - f - 1.0, 0.0 ) * 0.7 );
        if ( n.y > 0.5 ) l += warm * lamps( vF ) * 0.85 * exp( -d * 0.75 );
        if ( n.y < -0.5 ) { vec2 g = fract( vL.xz / vec2( 3.1, 2.9 ) ) - 0.5; l += warm * lamps( f ) * ( 0.95 * exp( -d * 0.55 ) + 0.10 ); c = vec3( 0.30, 0.19, 0.115 ) * ( 0.86 + 0.14 * step( 0.05, fract( vL.x * 7.0 ) ) ); float s = 1.0 - smoothstep( 0.05, 0.062, length( g * vec2( 3.1, 2.9 ) ) ); l += vec3( 14.0, 9.5, 5.0 ) * s * step( 0.6, d ) * lamps( f ); }
        if ( abs( n.y ) < 0.5 ) { float y = ( vL.y + 0.70 ) / 0.67; l *= 0.75 + 0.25 * y; l += warm * ( picked( vF ) + picked( vF - 1.0 ) ) * 2.2 * ( abs( vF - pick ) < 0.5 ? smoothstep( 0.6, 1.0, y ) : smoothstep( 0.4, 0.0, y ) ); }
        // Fresh concrete, with the plywood it was poured on still down on the newest floors, until the glass has caught up.
        float bare = site * ( 1.0 - smoothstep( 4.0, 6.0, rise - f ) );
        // Read outside the test: a picture read on only some dots of a floor's edge can come out in specks.
        vec2 q = abs( n.y ) > 0.5 ? vL.xz : vec2( vL.x + vL.z, vL.y ), w = max( fwidth( q ), 0.001 ); float con = rough2( concrete, q / 5.0 );
        if ( bare > 0.0 ) {
          vec3 b = vec3( 0.44, 0.42, 0.385 ) * ( 0.45 + 1.1 * con );
          vec2 g = q / vec2( 2.44, 1.22 ); vec2 e = abs( fract( g ) - 0.5 ) * vec2( 2.44, 1.22 ); float seam = max( smoothstep( 1.20 - w.x, 1.20, e.x ) * min( 1.0, 0.05 / w.x ), smoothstep( 0.59 - w.y, 0.59, e.y ) * min( 1.0, 0.05 / w.y ) );
          vec3 ply = vec3( 0.50, 0.33, 0.175 ) * ( 0.6 + 0.4 * hash( floor( g ) + vF ) + 0.4 * con ) * ( 1.0 - 0.55 * seam );
          if ( abs( n.y ) > 0.5 ) b = mix( b, ply, n.y > 0.0 ? ( 1.0 - smoothstep( 0.9, 1.5, rise - vF ) ) * step( hash( floor( vL.xz / 7.3 ) + vF ), 0.6 ) : 0.55 );
          vec3 s3 = siteLight( vP, n ); if ( n.y > 0.5 && rise - vF > 1.0 ) s3 *= 0.35 + 0.65 * exp( -d * 0.3 ); s3 += warm * ( n.y > 0.5 ? 0.55 : n.y < -0.5 ? 0.9 : 0.1 ) * exp( -max( rise - f - 1.0, 0.0 ) * 0.5 );
          c = mix( c * l, b * s3, bare ); l = vec3( 1.0 );
        }
        gl_FragColor = vec4( haze( c * l, vP, 9000.0 ), 1.0 ); ${END}
      }`,
  });
  const floors = stack(floor, stone, [...all]);
  group.add(floors);

  // ---- outside walls, with rooms painted behind the glass as you look in
  const wall = new THREE.BufferGeometry();
  {
    const pos: number[] = [], nor: number[] = [], run: number[] = [], idx: number[] = [];
    let s = 0;
    for (let i = 0; i < glass.length; i++) {
      const [a, b] = [glass[i], glass[(i + 1) % glass.length]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const o = [(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
      const at = pos.length / 3;
      pos.push(...v3(a, -0.03), ...v3(b, -0.03), ...v3(b, 3), ...v3(a, 3));
      for (let q = 0; q < 4; q++) nor.push(...o);
      const own = i < OWN ? 1 : 0;
      run.push(s, own, s + L, own, s + L, own, s, own);
      idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
      s += L;
    }
    wall.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    wall.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    wall.setAttribute("run", new THREE.Float32BufferAttribute(run, 2));
    wall.setIndex(idx);
  }
  const rooms = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: vert(4).replace("void main(){", "attribute vec2 run; varying vec2 vR; void main(){ vR = run;"),
    fragmentShader: `varying vec3 vP; varying vec3 vL; varying vec3 vN; varying float vF; varying vec2 vR; ${SKY}${NOISE}${LIT}
      void main(){
        // The home has its own glass here, and a window at the back for the bath.
        bool mine = vR.y > 0.5 || ( vN.z < -0.5 && vL.x > ${BATH.window[0].toFixed(2)} && vL.x < ${BATH.window[1].toFixed(2)} );
        if ( mine && abs( vF - own ) < 1.4 && ( abs( vF - own ) < 0.02 || fract( own ) > 0.001 ) ) discard;
        vec3 n = normalize( vN ); vec3 v = normalize( vP - cameraPosition ); vec3 t = vec3( n.z, 0.0, -n.x );
        vec3 r = vec3( dot( v, t ), v.y, max( -dot( v, n ), 0.02 ) ); float wide = 5.4, deep = 5.2; float cell = floor( vR.x / wide ); vec3 p = vec3( mod( vR.x, wide ), vL.y, 0.0 );
        // Which of the room's surfaces this look lands on.
        vec3 far = ( vec3( r.x > 0.0 ? wide : 0.0, r.y > 0.0 ? 3.0 : 0.0, deep ) - p ) / r; float k = min( far.x, min( far.y, far.z ) ); vec3 h = p + r * k;
        float room = hash( vec2( cell, vF * 1.7 ) ); vec3 wood = vec3( 0.24, 0.135, 0.075 ), plaster = vec3( 0.70, 0.60, 0.48 ), stone = vec3( 0.52, 0.42, 0.29 );
        vec3 c; float l;
        if ( k == far.z ) { c = room < 0.35 ? wood * 1.3 : room < 0.7 ? plaster : stone; float x = abs( h.x - wide * 0.5 ); l = 0.42 + 0.9 * exp( -3.0 * abs( h.x - wide * 0.25 ) ) * smoothstep( 0.2, 2.4, h.y ) + 0.9 * exp( -3.0 * abs( h.x - wide * 0.75 ) ) * smoothstep( 0.2, 2.4, h.y );
          if ( room > 0.3 && x < 0.62 && abs( h.y - 1.65 ) < 0.42 ) { c = mix( vec3( 0.06, 0.12, 0.13 ), vec3( 0.62, 0.27, 0.10 ), step( 0.5, fract( room * 9.0 ) ) ); l *= 1.2; }
          if ( h.y < 0.75 && x < 1.7 ) { c = mix( vec3( 0.34, 0.30, 0.25 ), vec3( 0.03, 0.09, 0.06 ), step( 0.55, fract( room * 5.0 ) ) ); l = 0.42; } }
        else if ( k == far.y ) { if ( r.y > 0.0 ) { c = plaster; vec2 q = abs( vec2( h.x - wide * 0.5, h.z - deep * 0.5 ) ); float e = max( q.x - 1.9, q.y - 1.6 ); l = 0.55 + 1.1 * exp( -5.0 * abs( e ) ); if ( abs( e ) < 0.05 ) l = 4.2; } else { c = wood * 1.15; l = 0.5; if ( abs( h.x - wide * 0.5 ) < 1.8 && abs( h.z - 2.6 ) < 1.2 ) c = vec3( 0.40, 0.33, 0.24 ); } }
        else { c = plaster * 0.8; l = 0.42; }
        float on = lamps( vF ) * ( hash( vec2( cell * 2.3, vF ) ) < 0.16 ? 0.16 : 1.0 );
        vec3 col = c * l * on * vec3( 1.0, 0.655, 0.36 ) * 1.55 + c * vec3( 0.03, 0.05, 0.09 );
        // Linen across some of the windows.
        float drawn = step( 0.70, hash( vec2( cell + 3.0, vF * 2.9 ) ) ) * step( mod( vR.x, wide ), wide * 0.42 ); col = mix( col, vec3( 0.95, 0.60, 0.34 ) * ( 0.42 + 0.14 * sin( vR.x * 34.0 ) ) * ( 0.2 + on ), drawn * 0.8 );
        float g = 0.05 + 0.95 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 ); col = mix( col, skyAt( reflect( v, n ), 2.0 ), min( g * 1.3, 0.9 ) );
        float m = abs( fract( vR.x / 2.35 ) - 0.5 ) * 2.35; float fw = fwidth( vR.x ); float bar = smoothstep( 1.175 - 0.045 - fw, 1.175 - 0.045 + fw * 0.2, m ) * min( 1.0, 0.09 / max( fw, 0.001 ) ); bar = max( bar, step( vL.y, 0.06 ) + step( 2.88, vL.y ) );
        col = mix( col, vec3( 0.018, 0.021, 0.027 ), min( bar, 1.0 ) ) + vec3( 1.0, 0.62, 0.30 ) * picked( vF ) * 0.28;
        gl_FragColor = vec4( haze( col, vP, 9000.0 ), 1.0 ); ${END}
      }`,
  });
  group.add(stack(wall, rooms, all));

  // ---- pools: every home has one, and its west side is clear
  const w = p.water;
  const pool = join([band(box(p.x0 - p.edge, p.y0 - p.edge, p.x1 + p.edge, p.y1 + p.edge).reverse().reverse(), -0.03, p.top + 0.03), ring(box(p.x0 - p.edge, p.y0 - p.edge, p.x1 + p.edge, p.y1 + p.edge), [box(p.x0, p.y0, p.x1, p.y1)], p.top + 0.03, true), ring(box(p.x0, p.y0, p.x1, p.y1), [], w, true)]);
  const blue = new THREE.ShaderMaterial({
    uniforms: shared,
    // The home that is in place has a solid pool wall of its own right here. This one goes just outside it, or the two flicker.
    vertexShader: vert(3, 4).replace("vec4( position, 1.0 )", "vec4( position - vec3( normal.x < -0.5 && abs( level - own ) < 0.02 ? 0.04 : 0.0, 0.0, 0.0 ), 1.0 )"),
    fragmentShader: `uniform float time; varying vec3 vP; varying vec3 vL; varying vec3 vN; varying float vF; ${SKY}${NOISE}${LIT}
      void main(){
        bool wet = vN.y > 0.5 && vL.y < ${(p.top - 0.02).toFixed(3)}; bool clear = vN.x < -0.5; if ( abs( vF - own ) < 0.02 && !clear ) discard;
        vec3 c = vec3( 0.36, 0.34, 0.31 ) * vec3( 0.32, 0.44, 0.70 ) * 0.7;
        if ( wet || clear ) { float n = noise( vL.xz * 3.0 + time * 0.4 ) + noise( vL.zx * 6.0 - time * 0.3 ) * 0.5; c = mix( vec3( 0.03, 0.42, 0.52 ), vec3( 0.16, 0.95, 1.0 ), 0.35 + 0.45 * n ) * ( clear ? 0.95 : 0.75 ); vec3 v = normalize( vP - cameraPosition ); if ( wet ) c = mix( c, skyAt( reflect( v, vec3( 0.0, 1.0, 0.0 ) ), 2.0 ), 0.04 + 0.9 * pow( 1.0 - max( -v.y, 0.0 ), 5.0 ) ); }
        gl_FragColor = vec4( haze( c, vP, 9000.0 ), 1.0 ); ${END}
      }`,
  });
  group.add(stack(pool, blue, all));

  // ---- balustrades: a bronze rail over clear glass
  const rail = join([band(inset(0.1), 1.06, 1.1), ring(inset(0.1), [inset(0.16)], 1.1, true), band(inset(0.16).reverse(), 1.06, 1.1), band(inset(0.1), -0.03, 0.05)]);
  const plain = (color: number[], warm: number) =>
    new THREE.ShaderMaterial({
      uniforms: { ...shared, color: { value: new THREE.Vector3(...(color as [number, number, number])) }, warm: { value: warm } },
      vertexShader: vert(5),
      fragmentShader: `varying vec3 vP; varying vec3 vN; varying float vF; uniform vec3 color; uniform float warm; ${SKY}${NOISE}${LIT} void main(){ vec3 n = normalize( vN ); gl_FragColor = vec4( haze( color * ( vec3( 0.32, 0.44, 0.70 ) * ( 0.6 + 0.4 * n.y ) + vec3( 1.0, 0.6, 0.3 ) * warm * lamps( vF ) ), vP, 9000.0 ), 1.0 ); ${END} }`,
    });
  group.add(stack(rail, plain([0.30, 0.22, 0.15], 0.35), all));
  const pane = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: shared,
    vertexShader: vert(5),
    fragmentShader: `varying vec3 vP; varying vec3 vN; ${SKY} void main(){ vec3 v = normalize( vP - cameraPosition ); vec3 n = normalize( vN ); if ( dot( v, n ) > 0.0 ) n = -n; float f = 0.04 + 0.96 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 ); gl_FragColor = vec4( skyAt( reflect( v, n ), 2.0 ), 1.0 ); ${END} gl_FragColor = vec4( gl_FragColor.rgb * f, f * 0.9 + 0.03 ); }`,
  });
  const panes = stack(join([band(inset(0.13), 0.05, 1.06)]), pane, all);
  panes.renderOrder = 6;
  group.add(panes);

  // ---- the top: a roof over the rooms, and a lantern on it
  const top = levelY(HOMES + 1);
  const eave: Pt[] = [[WEST - 1.1, NORTH + 0.5], [WEST - 1.1, SOUTH + 4], ...arc(WEST + 5, SOUTH + 5, 6.1, 184, 270, 10), ...arc(EAST - 5, SOUTH + 5, 6.1, 270, 360, 10), [EAST + 1.1, NORTH + 0.5]];
  const roof = stack(join([ring(eave, [], 0, true), ring(eave, [glass], -0.7, false), band(eave, -0.7, 0)]), stone, [HOMES + 1]);
  group.add(roof);
  const crown = join([band(box(-4, -4.6, 11, 6.4), 0, 6.4), ring(box(-4, -4.6, 11, 6.4), [], 6.4, true)]);
  const lantern = new THREE.Mesh(
    crown.translate(0, top, 0),
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `uniform float rise; varying vec3 vP; varying vec3 vN; void main(){ vP = position; vP.y = min( vP.y, ${top.toFixed(2)} + 3.0 * ( rise - ${HOMES + 2}.0 ) ); vN = normal; gl_Position = rise < ${HOMES + 2}.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }`,
      fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float lights; ${SKY} void main(){ float y = ( vP.y - ${top.toFixed(2)} ) / 6.4; float s = abs( vN.x ) > 0.5 ? vP.z : vP.x; float fw = fwidth( s ); float fin = mix( smoothstep( 0.28, 0.36, abs( fract( s / 0.9 ) - 0.5 ) ), 0.35, smoothstep( 0.15, 0.6, fw ) ); vec3 c = vN.y > 0.5 ? vec3( 0.05, 0.065, 0.10 ) : mix( mix( vec3( 0.05, 0.065, 0.10 ), vec3( 1.0, 0.60, 0.27 ) * mix( 2.0, 0.55, y ), smoothstep( ${HOMES + 1}.0, ${HOMES + 3}.0, lights ) ), vec3( 0.10, 0.085, 0.08 ), fin ); gl_FragColor = vec4( haze( c, vP, 9000.0 ), 1.0 ); ${END} }`,
    }),
  );
  group.add(lantern);

  // ---- the ground: a round-cornered quay, a glowing lobby, and trees
  const quay: Pt[] = [...arc(-34, -26, 12, 180, 270, 8), ...arc(30, -26, 12, 270, 360, 8), ...arc(30, 24, 12, 0, 90, 8), ...arc(-34, 24, 12, 90, 180, 8)];
  const base = join([ring(quay, [], 5.4, true), band(quay, -4, 5.4)]);
  const land = new THREE.Mesh(
    base,
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float lights; ${SKY}${NOISE}${GROUNDS}
        float round4( vec2 p, vec2 h, float r ){ return length( max( abs( p ) - h + r, 0.0 ) ) - r; }
        /** A line every so often, never thinner than a dot, or it would twinkle. */
        float lines( vec2 p, float every, float wide ){ vec2 q = abs( fract( p / every ) - 0.5 ) * every, w = max( fwidth( p ), 0.001 ); vec2 l = smoothstep( every * 0.5 - wide - w, every * 0.5 - wide + w, q ) * min( vec2( 1.0 ), wide * 2.0 / w ); return max( l.x, l.y ); }
        float track( float d ){ float t = abs( abs( d ) - 1.15 ); return smoothstep( 0.52, 0.34, t ); }
        void main(){ vec3 n = normalize( vN ); vec2 p = vP.xz; vec3 c; vec3 l = vec3( 0.30, 0.44, 0.74 ) * ( 0.25 + 0.4 * n.y ); float on = smoothstep( 0.0, 3.0, lights ); vec3 col;
          if ( n.y > 0.5 ) {
            float d = max( round4( p, vec2( 17.0, 11.5 ), 6.0 ), 0.0 ); l += vec3( 1.0, 0.58, 0.27 ) * 3.0 * on * exp( -d * 0.20 );
            float con = rough2( concrete, p / 7.0 ), stones = rough2( gravel, p / 6.0 );
            c = vec3( 0.20, 0.195, 0.19 ) * ( 0.62 + 0.76 * con ) * ( 0.93 + 0.14 * hash( floor( p / 2.0 ) ) ) * ( 1.0 - 0.45 * lines( p, 2.0, 0.03 ) );
            float bed = round4( abs( p ) - vec2( 28.5, 17.0 ), vec2( 6.0, 9.0 ), 3.0 ); float fw = max( fwidth( bed ), 0.001 );
            c = mix( c, vec3( 0.030, 0.066, 0.026 ) * ( 0.25 + 1.6 * stones ) * ( 0.7 + 0.6 * noise( p * 0.8 ) ), smoothstep( fw, -fw, bed ) ); c = mix( c, vec3( 0.34, 0.33, 0.31 ), smoothstep( 0.16 + fw, 0.16, abs( bed + 0.1 ) ) );
            col = c * l;
            // Before that: churned earth with tyre tracks and standing water, a hardcore road, and the concrete base.
            if ( site > 0.0 ) {
              float big = noise( p * 0.11 ) * 0.6 + noise( p * 0.33 + 7.0 ) * 0.4; float h = rough2( mud, p / 11.0 ), e = 0.12; vec2 bump = vec2( rough2( mud, ( p + vec2( e, 0.0 ) ) / 11.0 ) - h, rough2( mud, ( p + vec2( 0.0, e ) ) / 11.0 ) - h );
              float road = abs( p.y - 17.0 - 3.0 * sin( p.x * 0.09 ) ); float haul = smoothstep( 4.4, 3.4, road + ( stones - 0.5 ) * 2.0 ); float slab = round4( p, vec2( 19.0, 13.5 ), 5.0 );
              float ruts = max( track( p.y - 17.0 - 3.0 * sin( p.x * 0.09 ) ), max( track( ( p.x + 30.0 + 3.0 * sin( p.y * 0.12 ) ) ), track( p.y + 22.0 - 5.0 * sin( p.x * 0.06 + 1.0 ) ) ) );
              vec3 earth = mix( vec3( 0.115, 0.080, 0.056 ), vec3( 0.265, 0.200, 0.142 ), big ) * ( 0.35 + 1.3 * h );
              vec3 stone3 = vec3( 0.40, 0.365, 0.315 ) * ( 0.25 + 1.5 * stones );
              earth = mix( earth, stone3, max( haul, smoothstep( 3.2, 1.6, slab + ( stones - 0.5 ) * 2.4 ) ) );
              float tread = 0.72 + 0.28 * mix( step( 0.5, fract( ( p.x + p.y ) * 1.6 ) ), 0.5, clamp( fwidth( p.x + p.y ) * 2.6, 0.0, 1.0 ) ); earth *= 1.0 - ruts * 0.50 * tread;
              vec3 m = normalize( vec3( -bump.x * 3.4, 1.0, -bump.y * 3.4 ) );
              // Water lies in the low places, and in the ruts.
              float wet = smoothstep( 0.30, 0.22, big + ( h - 0.5 ) * 0.12 - ruts * 0.05 ) * ( 1.0 - haul ) * smoothstep( 1.0, 3.0, slab );
              vec3 pour = vec3( 0.46, 0.44, 0.405 ) * ( 0.50 + 1.0 * con ) * ( 0.94 + 0.12 * hash( floor( p / 6.0 ) + 3.0 ) ) * ( 1.0 - 0.5 * lines( p, 6.0, 0.05 ) ) * ( 1.0 - 0.16 * smoothstep( 0.45, 0.7, noise( p * 0.5 + 20.0 ) ) );
              float in4 = smoothstep( 0.06, -0.06, slab ); vec3 g = mix( earth, pour, in4 ); m = normalize( mix( m, vec3( 0.0, 1.0, 0.0 ), max( in4, wet ) ) );
              vec3 s3 = siteLight( vP, m ); s3 *= 1.0 - 0.55 * smoothstep( 1.6, 0.0, slab ) * smoothstep( -0.05, 0.05, slab );
              // Under the floors it is dark, but for the work lights.
              float under = smoothstep( 1.2, -2.5, round4( p, vec2( 17.0, 11.5 ), 6.0 ) ) * smoothstep( 0.6, 1.4, rise ); s3 = mix( s3, s3 * 0.35 + vec3( 1.0, 0.70, 0.42 ) * 0.35, under );
              vec3 v = normalize( vP - cameraPosition ); vec3 dirt = g * s3; dirt = mix( dirt, mix( g * s3 * 0.35, skyAt( reflect( v, vec3( 0.0, 1.0, 0.0 ) ), 3.0 ) * vec3( 1.0, 0.75, 0.45 ), 0.08 + 0.9 * pow( 1.0 + v.y, 4.0 ) ), wet * 0.85 );
              col = mix( col, dirt, site );
            }
          } else {
            // Cast concrete down to the water, in bays, with timber fenders and a dark tide line.
            float a = dot( p, vec2( n.z, -n.x ) ); vec2 q = vec2( a, vP.y ); float con = rough2( concrete, q / 6.0 ); float fw = max( fwidth( a ), 0.001 );
            float bay = abs( fract( a / 6.0 ) - 0.5 ) * 6.0; float fender = smoothstep( 0.30 + fw, 0.30, bay ) * step( vP.y, 4.3 ); float joint = smoothstep( 2.95 - fw, 2.95, bay );
            c = vec3( 0.34, 0.325, 0.30 ) * ( 0.45 + 1.1 * con ) * ( 1.0 - 0.5 * joint ); c *= mix( 0.28, 1.0, smoothstep( 0.4, 1.7, vP.y + con * 0.8 ) ); c = mix( c, vec3( 0.085, 0.055, 0.035 ) * ( 0.5 + con ), fender ); c = mix( c, vec3( 0.42, 0.40, 0.37 ) * ( 0.7 + 0.6 * con ), smoothstep( 4.62, 4.70, vP.y ) );
            l += vec3( 1.0, 0.58, 0.27 ) * 1.1 * on * smoothstep( 3.6, 5.2, vP.y ); col = c * mix( l + vec3( 1.0, 0.6, 0.36 ) * 0.35 * max( dot( n, SUN ), 0.0 ), siteLight( vP, n ), site );
          }
          gl_FragColor = vec4( haze( col, vP, 9000.0 ), 1.0 ); ${END} }`,
    }),
  );
  group.add(land);
  const hall = join([band([...arc(-7, -3, 5, 180, 270, 8), ...arc(8, -3, 5, 270, 360, 8), ...arc(8, 3, 5, 0, 90, 8), ...arc(-7, 3, 5, 90, 180, 8)], 5.4, GROUND + STOREY - 0.7)]);
  group.add(
    new THREE.Mesh(
      hall,
      new THREE.ShaderMaterial({
        uniforms: shared,
        vertexShader: "uniform float rise; varying vec3 vP; varying vec3 vN; void main(){ vP = position; vP.y = min( vP.y, 5.4 + max( rise - 3.0, 0.0 ) * 6.0 ); vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }",
        fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float lights; ${SKY} void main(){ float a = dot( vP.xz, vec2( vN.z, -vN.x ) ); float bar = step( 0.93, abs( fract( a / 2.4 ) - 0.5 ) * 2.0 ); float y = ( vP.y - 5.4 ) / 8.0; vec3 c = vec3( 1.0, 0.62, 0.30 ) * mix( 0.75, 1.75, smoothstep( 0.1, 1.0, y ) ); c = mix( vec3( 0.06, 0.09, 0.15 ), c, smoothstep( 0.0, 3.0, lights ) ); gl_FragColor = vec4( mix( c, vec3( 0.03 ), bar ), 1.0 ); ${END} }`,
      }),
    ),
  );
  // Columns that carry the first floor out over the quay.
  const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, GROUND + STOREY - 6.1, 14), new THREE.ShaderMaterial({ uniforms: shared, vertexShader: "uniform float rise; varying vec3 vN; varying vec3 vP; void main(){ vN = normal; vec4 p = instanceMatrix * vec4( position, 1.0 ); p.y = min( p.y, 5.4 + rise * 12.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: `varying vec3 vN; varying vec3 vP; uniform float lights; ${SKY}${GROUNDS} void main(){ vec2 to = normalize( -vP.xz ); vec3 n = normalize( vN ); float con = rough2( concrete, vec2( atan( n.z, n.x ) * 0.42, vP.y ) / 4.0 ); gl_FragColor = vec4( vec3( 0.36, 0.34, 0.31 ) * ( 0.6 + 0.8 * con ) * mix(  vec3( 0.20, 0.30, 0.50 ) + vec3( 1.0, 0.58, 0.27 ) * 2.4 * smoothstep( 0.0, 3.0, lights ) * max( dot( n.xz, to ), 0.0 ), siteLight( vP, n ) * 1.1, site ), 1.0 ); ${END} }` }), 14);
  const o = new THREE.Object3D();
  const posts: Pt[] = [-13, -8, -3, 3, 8, 13].flatMap((x): Pt[] => [[x, -10], [x, 10]]).concat([[-15.6, 0], [15.6, 0]]);
  posts.forEach(([x, y], i) => {
    o.position.set(x, (5.4 + GROUND + STOREY - 0.7) / 2, -y);
    o.updateMatrix();
    legs.setMatrixAt(i, o.matrix);
  });
  legs.frustumCulled = false;
  group.add(legs);

  /** Lamps for the points of light: x, height, z, size, warm or cool. */
  const lamps: number[][] = [];
  for (const [x, y] of quay.filter((_, i) => i % 4 === 0)) lamps.push([x * 0.97, 9.4, -y * 0.97, 1.6, 0]);
  for (let x = -30; x <= 28; x += 9.6) for (const y of [-37, 35]) lamps.push([x, 9.4, -y, 1.6, 0]);
  lamps.push([3.5, top + 9.6, 0, 1.5, 0]);
  const glow = lights(lamps);
  group.add(glow);
  return { group, glow };
}

/** Trees on the quay, two sorts, each with its size next to a full grown one. */
export function trees() {
  let s = 77;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const list: { x: number; y: number; size: number; kind: number }[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let i = 0; i < 7; i++) list.push({ x: sx * (25 + (i % 3) * 4 + r() * 2), y: sy * (11 + Math.floor(i / 3) * 6 + r() * 3), size: 0.3 + r() * 0.16, kind: i % 2 });
  return list;
}
