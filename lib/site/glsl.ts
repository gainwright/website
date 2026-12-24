import { NOISE } from "@/lib/tower/glsl";

export { END, NOISE } from "@/lib/tower/glsl";
/** The way to the sun: high in the south west. */
export const SUN = [-0.339, 0.686, 0.646] as const;
/**
 * A bright morning: cobalt overhead, pale along the horizon, and white clouds from a picture. The same sum is in
 * docs/scenes/live-3d/yard_art.py, which lights the site, so change both.
 */
export const SKY = `${NOISE}
uniform sampler2D cloud; const vec3 SUN = vec3( ${SUN.join(", ")} );
vec3 skyAt( vec3 d, float clouds ){ float up = max( d.y, 0.004 );
  vec3 g = mix( vec3( 0.66, 1.00, 1.50 ), vec3( 0.105, 0.44, 1.46 ), 1.0 - exp( -up * 4.2 ) ); g = mix( g, vec3( 0.025, 0.20, 1.08 ), smoothstep( 0.1, 1.0, up ) );
  g += vec3( 1.0, 0.92, 0.78 ) * pow( max( dot( d, SUN ), 0.0 ), 24.0 ) * 0.55;
  if ( clouds > 0.0 ) { vec2 c = textureLod( cloud, vec2( atan( d.z, d.x ) * 0.15915494 + 0.5, 0.5 + asin( clamp( d.y, 0.0, 1.0 ) ) * 0.31830989 ), 0.0 ).rg; c.r *= clouds; g = mix( g, vec3( 1.72, 1.76, 1.84 ), c.r * 0.92 ) * ( 1.0 + c.r * ( c.g * 1.25 - 1.0 ) * 0.6 ); }
  return g; }
vec3 haze( vec3 c, vec3 p, float far ){ vec3 v = p - cameraPosition; float d = length( v ); return mix( c, vec3( 0.50, 0.78, 1.20 ), 1.0 - exp( -d / far ) ); }
// Sun on whatever faces it, blue from the sky on everything, and a little back up off the ground.
vec3 daylight( vec3 n, float sun ){ return vec3( 2.75, 2.58, 2.22 ) * max( dot( n, SUN ), 0.0 ) * sun + vec3( 0.40, 0.48, 0.62 ) * ( 0.62 + 0.38 * n.y ) + vec3( 0.20, 0.18, 0.15 ) * ( 0.5 - 0.5 * n.y ); }
`;
