import * as THREE from "three";
import { END, NOISE, SKY } from "./glsl";
import { POOL } from "./plan";
import type { Shared } from "./world";

/** The parts of the home that move or reflect: glass, water and fire. */

/** A picture taken all round a room, from where, the room's corners, and whether you are in it. */
export type Mirrored = { cube: { value: THREE.CubeTexture | null }; at: { value: THREE.Vector3 }; lo: { value: THREE.Vector3 }; hi: { value: THREE.Vector3 }; inside: { value: number } };

/** Window glass. From inside it holds a faint picture of the lit room, as windows do after dark; from outside, the sky. */
export function paneMaterial(u: Shared, room: Mirrored) {
  return new THREE.ShaderMaterial({
    name: "glass",
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { sky: u.sky, skyTop: u.skyTop, ...room },
    vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `varying vec3 vP; varying vec3 vN; uniform samplerCube cube; uniform vec3 at, lo, hi; uniform float inside; ${SKY}
      void main(){
        vec3 v = normalize( vP - cameraPosition ); vec3 n = normalize( vN ); if ( dot( v, n ) > 0.0 ) n = -n; vec3 r = reflect( v, n );
        float f = 0.045 + 0.955 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 ); vec3 c;
        vec3 far = max( ( hi - vP ) / r, ( lo - vP ) / r ); vec3 q = vP + r * max( min( min( far.x, far.y ), far.z ), 0.0 ) - at;
        // The second pane gives a second, shifted picture.
        vec3 room = textureLod( cube, q, 0.0 ).rgb * 0.62 + textureLod( cube, vec3( q.x, q.y + 0.05, q.z ), 1.0 ).rgb * 0.38;
        c = mix( skyAt( r, 1.0 ), min( room, vec3( 5.0 ) ) * 1.15, inside ); f = min( f * mix( 1.7, 1.25, inside ), 0.85 );
        gl_FragColor = vec4( c, 1.0 ); ${END} gl_FragColor = vec4( gl_FragColor.rgb * f, f * mix( 0.9, 0.55, inside ) + 0.02 );
      }`,
  });
}

/** The mirrors over the basins. They show the same picture of the room as the glass, all of it and sharp. */
export function mirrorMaterial(room: Mirrored) {
  return new THREE.ShaderMaterial({
    name: "mirror",
    side: THREE.DoubleSide,
    uniforms: { cube: room.cube, at: room.at, lo: room.lo, hi: room.hi },
    vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `varying vec3 vP; varying vec3 vN; uniform samplerCube cube; uniform vec3 at, lo, hi;
      void main(){
        vec3 v = normalize( vP - cameraPosition ); vec3 r = reflect( v, normalize( vN ) );
        vec3 far = max( ( hi - vP ) / r, ( lo - vP ) / r ); vec3 q = vP + r * max( min( min( far.x, far.y ), far.z ), 0.0 ) - at;
        gl_FragColor = vec4( min( textureCube( cube, q ).rgb, vec3( 6.0 ) ) * vec3( 0.86, 0.88, 0.87 ), 1.0 ); ${END}
      }`,
  });
}

/** Warm rain from the shower head: streaks that fall from the head to the floor and start again. */
export function rainMesh(u: Shared, [x, y, z]: readonly [number, number, number]) {
  const drops: number[] = [];
  const side: number[] = [];
  const idx: number[] = [];
  let seed = 9;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2;
    const d = 0.175 * Math.sqrt(r());
    const k = r();
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) (drops.push(Math.cos(a) * d, Math.sin(a) * d, k), side.push(s, t));
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(drops, 3));
  g.setAttribute("side", new THREE.Float32BufferAttribute(side, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { time: u.time },
      // Each streak is as long as the drop falls in one blink, and never thinner on the screen than it can be drawn.
      vertexShader: `attribute vec2 side; uniform float time; varying vec2 vS; varying float vA; void main(){ vS = side; float top = ${(z - 0.015).toFixed(3)}; float t = fract( position.z + mod( time, 600.0 ) * 1.7 ); float y = top * ( 1.0 - t * ( 0.55 + 0.45 * t ) ); float len = 0.05 + 0.16 * t;
        vec4 a = modelMatrix * vec4( ${x.toFixed(3)} + position.x * ( 1.0 + 0.25 * t ), min( y + side.y * len, top ), ${(-y).toFixed(3)} + position.y * ( 1.0 + 0.25 * t ), 1.0 ); float away = distance( a.xyz, cameraPosition ); vec3 across = normalize( vec3( cameraPosition.z - a.z, 0.0, a.x - cameraPosition.x ) + 0.0001 ); float want = max( 0.0016, away * 0.00085 ); a.xyz += across * side.x * want;
        vA = 0.0016 / want * smoothstep( 14.0, 9.0, away ) * smoothstep( 0.25, 0.9, away ) * smoothstep( 0.0, 0.04, y ); gl_Position = projectionMatrix * viewMatrix * a; }`,
      fragmentShader: `varying vec2 vS; varying float vA; void main(){ float a = ( 1.0 - vS.x * vS.x ) * smoothstep( 0.0, 0.25, vS.y ) * smoothstep( 1.0, 0.4, vS.y ); gl_FragColor = vec4( 1.0, 0.90, 0.76, a * vA * 0.75 ); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}

/** The pool's surface. The tiles under it are lit in Blender. */
export function poolMesh(u: Shared) {
  const p = POOL;
  const g = new THREE.PlaneGeometry(p.x1 - p.x0, p.y1 - p.y0).rotateX(-Math.PI / 2).translate((p.x0 + p.x1) / 2, p.water, -(p.y0 + p.y1) / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { sky: u.sky, skyTop: u.skyTop, time: u.time },
    vertexShader: "varying vec3 vP; varying vec3 vL; void main(){ vL = position; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `varying vec3 vP; varying vec3 vL; uniform float time; ${SKY}${NOISE}
      float net( vec2 p ){ float a = abs( noise( p + time * 0.35 ) - 0.5 ), b = abs( noise( p * 1.7 - time * 0.28 + 9.0 ) - 0.5 ); return pow( 1.0 - min( a + b, 1.0 ), 9.0 ); }
      void main(){
        vec3 v = normalize( vP - cameraPosition ); vec2 q = vL.xz * 2.1; float t = time * 0.5; vec2 s = vec2( noise( q + t ) - noise( q + vec2( 0.3, 0.0 ) + t ), noise( q * 1.1 - t ) - noise( q * 1.1 + vec2( 0.0, 0.3 ) - t ) );
        vec3 n = normalize( vec3( s.x * 0.35, 1.0, s.y * 0.35 ) ); vec3 r = reflect( v, n ); r.y = abs( r.y ); float f = 0.03 + 0.97 * pow( 1.0 - max( -dot( v, n ), 0.0 ), 5.0 );
        // Light nets on the bottom, seen through the surface.
        vec2 floor2 = vL.xz + v.xz / max( -v.y, 0.15 ) * 0.9 + s * 0.5; float c = net( floor2 * 1.25 );
        gl_FragColor = vec4( mix( vec3( 0.05, 0.42, 0.50 ) * 0.42 + vec3( 0.45, 1.0, 1.0 ) * c * 0.85, skyAt( r, 1.0 ), f ), 1.0 ); ${END}
        gl_FragColor.a = mix( 0.34 + 0.25 * c, 1.0, f ); gl_FragColor.rgb *= gl_FragColor.a;
      }`,
  });
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 4;
  return o;
}

/**
 * Flames along the slot in the stone. They have depth: each dot looks through the slot in steps and adds up the fire it
 * passes, so the tongues overlap and lean past one another as you walk by. The colours are the ones you see, so they
 * skip the picture's own exposure, which would bleach them.
 */
export function fireMesh(u: Shared, phone: boolean) {
  const lo = new THREE.Vector3(-3.78, 0.445, -0.17);
  const hi = new THREE.Vector3(0.18, 0.908, 0.07);
  const size = hi.clone().sub(lo);
  const g = new THREE.BoxGeometry(size.x, size.y, size.z).translate(lo.x + size.x / 2, lo.y + size.y / 2, lo.z + size.z / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time: u.time, lo: { value: lo }, hi: { value: hi } },
    vertexShader: "varying vec3 vL; varying vec3 vE; void main(){ vL = position; vE = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec3 vL; varying vec3 vE; uniform float time; uniform vec3 lo, hi;
      float hash3( vec3 p ){ p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
      float noise3( vec3 p ){ vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec2 e = vec2( 0.0, 1.0 );
        return mix( mix( mix( hash3( i ), hash3( i + e.yxx ), f.x ), mix( hash3( i + e.xyx ), hash3( i + e.yyx ), f.x ), f.y ), mix( mix( hash3( i + e.xxy ), hash3( i + e.yxy ), f.x ), mix( hash3( i + e.xyy ), hash3( i + e.yyy ), f.x ), f.y ), f.z ); }
      float fire( vec3 p ){
        float y = p.y - lo.y; float t = mod( time, 600.0 );
        // Each stretch of the burner has its own height, always changing.
        float tall = 0.10 + 0.34 * pow( noise3( vec3( p.x * 3.1, t * 0.85, p.z * 3.0 ) ), 1.3 ) + 0.13 * noise3( vec3( p.x * 11.0, t * 2.1, 4.0 ) );
        float h = y / tall; if ( h > 1.35 ) return 0.0;
        // The higher up, the further it is blown about.
        float sway = ( noise3( vec3( p.x * 4.0, y * 5.0 - t * 1.9, t * 0.5 ) ) - 0.5 ) * 0.20 * h + ( noise3( vec3( p.x * 13.0, y * 13.0 - t * 3.8, 7.0 ) ) - 0.5 ) * 0.07 * h;
        float tongue = noise3( vec3( ( p.x + sway ) * 17.0, y * 5.5 - t * 3.3, p.z * 13.0 + t * 0.35 ) ); tongue = mix( tongue, noise3( vec3( ( p.x + sway * 1.4 ) * 37.0, y * 11.0 - t * 5.4, p.z * 24.0 ) ), 0.30 );
        // Thin across the slot, and coming to points at the top.
        float across = 1.0 - smoothstep( 0.02, 0.085, abs( p.z + 0.05 + sway * 0.4 ) );
        float d = smoothstep( 0.0, 0.30, tongue - mix( 0.20, 0.74, clamp( h, 0.0, 1.35 ) ) ) * across;
        return d * smoothstep( 0.0, 0.05, p.x - lo.x ) * smoothstep( 0.0, 0.05, hi.x - p.x ) * ( 1.0 - smoothstep( 0.40, 0.48, y ) );
      }
      void main(){
        vec3 r = normalize( vL - vE ); vec3 a = ( lo - vE ) / r, b = ( hi - vE ) / r; vec3 n = min( a, b ), f = max( a, b );
        float t0 = max( max( n.x, max( n.y, n.z ) ), 0.0 ), t1 = min( f.x, min( f.y, f.z ) ); if ( t1 <= t0 ) discard;
        // Along the slot the way through is long, so the steps stop growing and fade out instead.
        float len = min( t1 - t0, 0.9 ); float dt = len / STEPS; float sum = 0.0; float hot = 0.0;
        for ( float i = 0.5; i < STEPS; i += 1.0 ) { vec3 p = vE + r * ( t0 + i * dt ); float d = fire( p ) * dt; sum += d; hot += d * ( 1.0 - smoothstep( 0.02, 0.30, p.y - lo.y ) ); }
        float k = 1.0 - exp( -sum * 26.0 ); float core = 1.0 - exp( -hot * 15.0 );
        vec3 c = mix( vec3( 0.62, 0.075, 0.008 ), vec3( 1.0, 0.36, 0.035 ), smoothstep( 0.05, 0.55, k ) ); c = mix( c, vec3( 1.0, 0.70, 0.22 ), smoothstep( 0.42, 0.95, k ) * 0.8 ); c = mix( c, vec3( 1.0, 0.89, 0.56 ), core * core * 0.75 );
        // A bed of embers under it, and a breath of blue where the gas comes out.
        float y = ( vL.y - lo.y ); float bed = exp( -y * 34.0 );
        vec3 glow = vec3( 0.95, 0.24, 0.03 ) * exp( -y * 5.5 ) * 0.20 + vec3( 1.0, 0.42, 0.08 ) * bed * ( 0.35 + 0.5 * noise3( vec3( vL.x * 34.0, 1.0, time * 0.7 ) ) );
        gl_FragColor = vec4( c * k + glow * ( 1.0 - k ), k * 0.88 );
      }`,
    defines: { STEPS: phone ? "12.0" : "22.0" },
  });
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 4;
  // Sooty metal all round the inside of the slot, open at the front, warm where the fire is near it.
  const box = new THREE.BoxGeometry(4.18, 0.49, 0.41).translate(-1.8, 0.67, 0.005);
  const soot = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: "varying vec3 vL; void main(){ gl_FragColor = vec4( vec3( 0.030, 0.026, 0.025 ) + vec3( 0.16, 0.050, 0.012 ) * exp( ( 0.42 - vL.y ) * 7.0 ), 1.0 ); }",
  });
  const all = new THREE.Group();
  all.add(new THREE.Mesh(box, soot), o);
  return all;
}
