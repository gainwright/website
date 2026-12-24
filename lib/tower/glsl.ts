export const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
export const NOISE = `
float hash( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float noise( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;
/** The sky picture in a direction, and the colour things fade to in the distance. */
export const SKY = `
uniform sampler2D sky; uniform float skyTop;
// Later in the evening than the picture was taken: darker, and bluer where the sun isn't.
vec3 skyAt( vec3 d, float lod ){ d.y = max( d.y, 0.004 ); d = normalize( d ); vec3 c = textureLod( sky, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( d.y ) * 0.31830989 + 0.5 ), lod ).rgb * skyTop; float l = dot( c, vec3( 0.25, 0.6, 0.15 ) );
  c = max( mix( vec3( l ), c, 1.75 ), 0.0 ) * mix( vec3( 0.34, 0.45, 0.74 ), vec3( 0.95, 0.76, 0.66 ), smoothstep( 0.5, 1.6, l ) );
  // The last of the sun, strongest where it went down.
  float to = 0.5 + 0.5 * dot( normalize( d.xz + 0.0001 ), vec2( -0.89, 0.45 ) ); return c + ( vec3( 0.42, 0.15, 0.10 ) * ( 0.45 + 0.55 * to ) + vec3( 1.5, 0.52, 0.12 ) * pow( to, 5.0 ) ) * exp( -d.y * mix( 5.0, 9.0, to ) ); }
vec3 haze( vec3 c, vec3 p, float far ){ vec3 v = p - cameraPosition; float d = length( v.xz ); vec3 h = skyAt( vec3( v.x, d * 0.035, v.z ), 5.0 ) * vec3( 0.50, 0.62, 0.86 ); return mix( c, h, 1.0 - exp( -d / far ) ); }
`;
