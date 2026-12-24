export const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
export const NOISE = `
float hash( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float noise( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;
/** The sky picture in a direction, and the colour things fade to in the distance. */
export const SKY = `
uniform sampler2D sky; uniform float skyTop;
// The clear blue just after sunset: cobalt overhead, pale and faintly pink along the horizon. The picture gives the clouds.
vec3 skyAt( vec3 d, float lod ){ d.y = max( d.y, 0.004 ); d = normalize( d ); vec3 c = textureLod( sky, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( d.y ) * 0.31830989 + 0.5 ), lod ).rgb * skyTop; float l = dot( c, vec3( 0.25, 0.6, 0.15 ) );
  float to = 0.5 + 0.5 * dot( normalize( d.xz + 0.0001 ), vec2( -0.89, 0.45 ) );
  vec3 low = mix( vec3( 0.95, 1.12, 1.65 ), vec3( 2.1, 1.25, 1.05 ), to * to );
  vec3 g = mix( low, vec3( 0.13, 0.50, 1.75 ), 1.0 - exp( -d.y * 7.0 ) ); g = mix( g, vec3( 0.012, 0.13, 0.95 ), smoothstep( 0.12, 0.95, d.y ) );
  // The last of the sun, strongest where it went down.
  return g * mix( 0.80, 1.22, smoothstep( 0.35, 1.5, l ) ) + vec3( 1.3, 0.50, 0.16 ) * pow( to, 6.0 ) * exp( -d.y * 11.0 ); }
vec3 haze( vec3 c, vec3 p, float far ){ vec3 v = p - cameraPosition; float d = length( v.xz ); vec3 h = skyAt( vec3( v.x, d * 0.05, v.z ), 5.0 ) * vec3( 0.20, 0.34, 0.62 ); return mix( c, h, 1.0 - exp( -d / ( far * 1.35 ) ) ); }
`;
