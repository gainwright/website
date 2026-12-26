import * as THREE from "three";
import { MIST, day, mistUniforms } from "./surface";

const END = "#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

/** Window glass: a faint tint, and the sky in it, stronger the more edge-on you see it. */
/** `shell` is for houses with nothing inside: their windows are dark, not a view of the garden behind. */
export function glassMaterial(sky: THREE.Texture, top: number, gain: { value: number }, shell = false) {
  return new THREE.ShaderMaterial({
    name: "glass",
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { sky: { value: sky }, top: { value: top }, gain, day },
    vertexShader: "varying vec3 vP; varying vec3 vN; void main(){ vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `uniform sampler2D sky; uniform float top, gain; uniform vec3 day; varying vec3 vP; varying vec3 vN;
      void main(){
        vec3 v = normalize( vP - cameraPosition ); vec3 n = normalize( vN ); if ( dot( v, n ) > 0.0 ) n = -n;
        vec3 r = reflect( v, n ); float f = 0.05 + 0.95 * pow( 1.0 - max( dot( -v, n ), 0.0 ), 5.0 ); f = min( f * 1.7, 0.92 );
        vec2 uv = vec2( atan( r.z, r.x ) * 0.15915494 + 0.5, asin( clamp( r.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 );
        gl_FragColor = vec4( texture2D( sky, uv, 1.0 ).rgb * top * gain * day, 1.0 );
        ${END} gl_FragColor = ${shell ? "vec4( gl_FragColor.rgb * f + vec3( 0.075, 0.08, 0.085 ), 1.0 )" : "vec4( gl_FragColor.rgb * f, f + 0.03 )"};
      }`,
  });
}

/** Eight pictures of a tree, one for each side, blended as you go round it. */
export function treeMaterial(map: THREE.Texture, top: number, gain: { value: number }, clear: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    name: "tree",
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    uniforms: { map: { value: map }, top: { value: top }, gain, clear, day, ...mistUniforms },
    vertexShader: `uniform vec4 clear; varying float vNear; attribute vec4 place; varying vec2 vUv; varying float vTurn; varying vec3 vTone, vP;
      void main(){
        vec3 to = cameraPosition - place.xyz; 
        // Seen from outside, a tree standing in front of the building steps out of the way.
        vec2 axis = cameraPosition.xz - clear.xz; float reach = length( axis ); axis /= reach; vec2 rel = place.xz - clear.xz;
        vNear = mix( 1.0, max( 1.0 - smoothstep( 4.0, 10.0, dot( rel, axis ) ), smoothstep( clear.w * 0.8, clear.w, abs( rel.x * axis.y - rel.y * axis.x ) ) ), clear.y ); vec2 d = normalize( to.xz ); vec3 right = vec3( d.y, 0.0, -d.x );
        vUv = vec2( position.x + 0.5, position.y ); vec3 odd = fract( sin( dot( place.xz, vec2( 12.99, 78.23 ) ) ) * vec3( 43758.5, 22578.1, 19642.3 ) );
        // No two alike: a little wider or taller, turned a bit, lighter or yellower.
        vTurn = atan( -d.y, d.x ) / 6.2831853 * 8.0 + ( odd.x - 0.5 ) * 2.4; vTone = mix( vec3( 0.86, 0.9, 0.86 ), vec3( 1.16, 1.1, 0.98 ), odd.y );
        vec3 p = place.xyz + right * position.x * place.w * ( 0.92 + 0.28 * odd.z ) + vec3( 0.0, position.y * place.w * ( 0.94 + 0.16 * odd.x ), 0.0 );
        vP = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: `${MIST} uniform sampler2D map; uniform float top, gain; uniform vec3 day; varying vec2 vUv; varying float vTurn, vNear; varying vec3 vTone, vP;
      vec4 side( float i ){ i = mod( i, 8.0 ); vec2 c = vec2( mod( i, 4.0 ), floor( i / 4.0 ) ); return texture2D( map, vec2( ( c.x + clamp( vUv.x, 0.002, 0.998 ) ) / 4.0, ( c.y + 1.0 - clamp( vUv.y, 0.002, 0.998 ) ) / 2.0 ) ); }
      void main(){
        float i = floor( vTurn ); float f = smoothstep( 0.4, 0.6, vTurn - i );
        vec4 a = side( i ); vec4 b = side( i + 1.0 ); float al = mix( a.a, b.a, f );
        vec3 c = mix( a.rgb * a.a, b.rgb * b.a, f ) / max( al, 0.001 );
        al = clamp( ( al - 0.35 ) / max( fwidth( al ), 0.0001 ) + 0.5, 0.0, 1.0 ); if ( al < 0.02 || fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= vNear ) discard;
        gl_FragColor = vec4( misty( c * vTone * top * gain * day, vP ), al );
        ${END}
      }`,
  });
}

/** Grass from the end of the lawn out to the trees. Two sizes of the same picture, so it doesn't show its tiles. */
export function fieldMaterial(map: THREE.Texture, tint: number[], light: number, tile: number, gain: { value: number }, fade: [number, number]) {
  return new THREE.ShaderMaterial({
    name: "field",
    transparent: true,
    depthWrite: false,
    uniforms: { map: { value: map }, tint: { value: new THREE.Color(...(tint as [number, number, number])).multiplyScalar(light) }, tile: { value: tile }, gain, day, ...mistUniforms, fade: { value: new THREE.Vector2(...fade) } },
    vertexShader: "varying vec3 vP; varying float vR; void main(){ vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vR = length( position.xy ); gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `${MIST} uniform sampler2D map; uniform vec3 tint, day; uniform float tile, gain; uniform vec2 fade; varying vec3 vP; varying float vR;
      void main(){
        vec2 q = vP.xz / tile; vec3 far = texture2D( map, q.yx * 0.071 + 0.3 ).rgb; vec3 mean = textureLod( map, vec2( 0.5 ), 12.0 ).rgb;
        vec3 c = texture2D( map, q ).rgb * mix( vec3( 1.0 ), far / mean, 0.45 );
        gl_FragColor = vec4( misty( c * tint * gain * day, vP ), 1.0 - smoothstep( fade.x, fade.y, vR ) );
        ${END}
      }`,
  });
}

/** Blades of grass over a lawn, lit by the lawn's own light picture. `spot` turns a place on the ground into a place in that picture. */
export function bladeMaterial(tint: number[], top: number, lampTop: number, gain: { value: number }, lamp: { value: number }) {
  return new THREE.ShaderMaterial({
    name: "blades",
    side: THREE.DoubleSide,
    uniforms: { light: { value: null }, lampMap: { value: null }, spot: { value: new THREE.Matrix3() }, tint: { value: new THREE.Color(...(tint as [number, number, number])) }, top: { value: top }, lampTop: { value: lampTop }, gain, lamp, day, ...mistUniforms },
    vertexShader: `${MIST} attribute vec4 place; attribute vec3 kind; uniform mat3 spot; uniform sampler2D light, lampMap; uniform float top, lampTop, gain, lamp; uniform vec3 day, tint; varying vec3 vC;
      void main(){
        float h = position.y; vec2 way = vec2( cos( place.w ), sin( place.w ) );
        vec3 p = vec3( place.x, place.y + h * kind.x, place.z );
        p.xz += way * position.x * kind.y + vec2( -way.y, way.x ) * h * h * kind.x * kind.z;
        vec2 q = ( spot * vec3( place.xz, 1.0 ) ).xy;
        vec3 l = textureLod( light, q, 0.0 ).rgb * top * day + vec3( 1.0, 0.72, 0.44 ) * textureLod( lampMap, q, 0.0 ).r * lampTop * lamp;
        vC = tint * mix( vec3( 0.75, 0.85, 0.7 ), vec3( 1.25, 1.12, 0.9 ), fract( place.w * 7.31 ) ) * ( 0.42 + 0.75 * h ) * l * gain; vC = misty( vC, p );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4( vC, 1.0 );\n${END} }`,
  });
}

/** Something that moves about in a baked room. A real lamp would light the room twice, so this is shaded by which way is up. */
export function ballMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    name: "ball",
    uniforms: { map: { value: map } },
    vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vN;
      void main(){
        float up = normalize( vN ).y * 0.5 + 0.5;
        gl_FragColor = vec4( texture2D( map, vUv ).rgb * mix( vec3( 0.5, 0.38, 0.27 ), vec3( 1.35, 1.3, 1.22 ), up ), 1.0 );
        ${END}
      }`,
  });
}
