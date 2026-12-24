import * as THREE from "three";
import { END, NOISE, SKY } from "./glsl";
import { POOL } from "./plan";
import type { Shared } from "./world";

/** The parts of the home that move or reflect: glass, water and fire. */

/** Window glass. From inside it holds a faint picture of the lit room, as windows do after dark; from outside, the sky. */
export function paneMaterial(u: Shared, room: { cube: { value: THREE.CubeTexture | null }; at: { value: THREE.Vector3 }; lo: { value: THREE.Vector3 }; hi: { value: THREE.Vector3 }; inside: { value: number } }) {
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
        vec3 room = textureLod( cube, vec3( -q.x, q.y, q.z ), 0.0 ).rgb * 0.62 + textureLod( cube, vec3( -q.x, q.y + 0.05, q.z ), 1.0 ).rgb * 0.38;
        c = mix( skyAt( r, 1.0 ), min( room, vec3( 5.0 ) ) * 1.15, inside ); f = min( f * mix( 1.7, 1.25, inside ), 0.85 );
        gl_FragColor = vec4( c, 1.0 ); ${END} gl_FragColor = vec4( gl_FragColor.rgb * f, f * mix( 0.9, 0.55, inside ) + 0.02 );
      }`,
  });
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

/** Flames along the slot in the stone. */
export function fireMesh(u: Shared) {
  const [x0, x1] = [-3.75, 0.15];
  const g = new THREE.PlaneGeometry(x1 - x0, 0.46);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: u.time },
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec2 vU; uniform float time; ${NOISE}
      void main(){
        vec2 p = vec2( vU.x * 13.0, vU.y ); float n = noise( vec2( p.x + noise( vec2( p.x * 0.7, time * 0.8 ) ) * 1.3, p.y * 2.2 - time * 1.9 ) ) * 0.62 + noise( vec2( p.x * 2.7, p.y * 4.4 - time * 3.1 ) ) * 0.38;
        float tall = 0.42 + 0.5 * noise( vec2( p.x * 1.1, time * 0.7 ) ); float a = smoothstep( 0.0, 0.34, n + 0.32 - vU.y / tall ) * smoothstep( 0.0, 0.03, vU.x ) * smoothstep( 1.0, 0.97, vU.x );
        vec3 c = mix( vec3( 0.95, 0.15, 0.012 ), vec3( 2.3, 0.95, 0.20 ), smoothstep( 0.25, 1.0, a * ( 1.15 - vU.y ) ) ) * a; c += vec3( 0.55, 0.13, 0.02 ) * exp( -vU.y * 7.0 );
        gl_FragColor = vec4( c, clamp( a * 1.1 + exp( -vU.y * 9.0 ), 0.0, 1.0 ) ); ${END}
      }`,
  });
  const o = new THREE.Group();
  for (const [z, s] of [[0.06, 1], [-0.06, -1]]) {
    const f = new THREE.Mesh(g, m);
    f.position.set((x0 + x1) / 2, 0.655, -z);
    f.scale.x = s;
    if (s < 0) m.side = THREE.DoubleSide;
    f.renderOrder = 4;
    o.add(f);
  }
  return o;
}
