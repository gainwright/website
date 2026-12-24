export const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
export const NOISE = `
float hash( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float noise( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;
/** The sky in a direction, what the sun and sky give a surface, and the colour things fade to in the distance. */
export const SKY = `
uniform sampler2D sky; uniform float skyTop;
// Where the sun is: south west, a third of the way up. The same as in docs/scenes/live-3d/tower.py.
const vec3 SUN = vec3( -0.6227, 0.5735, 0.5325 );
vec3 skyAt( vec3 d, float lod ){ d.y = max( d.y, 0.004 ); d = normalize( d ); return textureLod( sky, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, asin( d.y ) * 0.31830989 + 0.5 ), lod ).rgb * skyTop; }
// "sun" is how much of it gets here, 0 in the shade.
vec3 daylight( vec3 n, float sun ){ return vec3( 0.50, 0.66, 0.90 ) * ( 0.62 + 0.38 * n.y ) + vec3( 0.22, 0.20, 0.17 ) * max( -n.y, 0.0 ) + vec3( 2.75, 2.55, 2.20 ) * max( dot( n, SUN ), 0.0 ) * sun; }
vec3 haze( vec3 c, vec3 p, float far ){ vec3 v = p - cameraPosition; float d = length( v.xz ); vec3 h = vec3( 0.24, 0.52, 1.05 ); return mix( c, h, 1.0 - exp( -d / ( far * 1.5 ) ) ); }
`;
