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
vec3 haze( vec3 c, vec3 p, float far ){ vec3 v = p - cameraPosition; float d = length( v.xz ); vec3 h = skyAt( vec3( v.x, d * 0.05, v.z ), 5.0 ) * vec3( 0.20, 0.34, 0.62 ); c = mix( c, h, 1.0 - exp( -d / ( far * 1.35 ) ) );
  // Mist off the water, lying low and thickest at the far shore.
  float low = exp( -max( p.y, 0.0 ) / 46.0 ) * smoothstep( 500.0, 2600.0, d ) * 0.62; return mix( c, h * 1.5 + vec3( 0.03, 0.035, 0.05 ), low ); }
`;

/**
 * The light and the surfaces of the building site: a low sun with the tower's own shadow, the blue of the sky, and four
 * floodlights. The pictures are shades of grey, so each thing gives its own colour.
 */
export const GROUNDS = `
uniform sampler2D mud, gravel, concrete; uniform float rise, site;
const vec3 SUN = vec3( -0.8637, 0.2410, 0.4419 );
float grey( sampler2D t, vec2 p ){ return texture2D( t, p ).r; }
// Two sizes of the same picture laid over each other, so it doesn't repeat.
float rough2( sampler2D t, vec2 p ){ return 0.6 * grey( t, p ) + 0.4 * grey( t, vec2( p.y, -p.x ) * 0.37 + 0.31 ); }
/** How much sun gets to a spot, past the tower and the crane. */
float sunAt( vec3 p ){
  vec2 r = SUN.xz; vec2 a = ( vec2( -17.0, -11.5 ) - p.xz ) / r, b = ( vec2( 17.0, 11.5 ) - p.xz ) / r; vec2 lo = min( a, b ), hi = max( a, b ); float t0 = max( lo.x, lo.y ), t1 = min( hi.x, hi.y );
  float top = 10.4 + 3.7 * min( rise, 35.0 ); float s = 1.0;
  if ( t0 > 0.05 && rise > 0.05 ) s = 1.0 - smoothstep( 0.0, 0.8 + t0 * 0.05, t1 - t0 ) * smoothstep( -0.6 - t0 * 0.03, 0.6 + t0 * 0.03, top - p.y - SUN.y * t0 );
  vec2 q = vec2( 25.0, 19.0 ) - p.xz; float along = dot( q, normalize( r ) ); if ( along > 1.7 ) s *= 1.0 - 0.45 * smoothstep( 1.7, 0.9, abs( q.x * r.y - q.y * r.x ) / length( r ) );
  return s;
}
vec3 lamp( vec3 at, vec3 p, vec3 n ){ vec3 d = at - p; float l = dot( d, d ); return vec3( 1.0, 0.80, 0.56 ) * 420.0 * max( dot( n, d ) / sqrt( l ), 0.0 ) / ( 90.0 + l ); }
vec3 siteLight( vec3 p, vec3 n ){
  return vec3( 0.34, 0.45, 0.70 ) * ( 0.62 + 0.38 * n.y ) + vec3( 1.0, 0.62, 0.36 ) * 2.7 * max( dot( n, SUN ), 0.0 ) * sunAt( p )
    + lamp( vec3( -39.0, 19.4, 29.0 ), p, n ) + lamp( vec3( 35.0, 19.4, -31.0 ), p, n ) + lamp( vec3( -39.0, 19.4, -31.0 ), p, n ) + lamp( vec3( 35.0, 19.4, 29.0 ), p, n );
}
`;
/** Where the floodlights stand, as in the sum above. */
export const FLOODS = [[-39, 29], [35, -31], [-39, -31], [35, 29]];
