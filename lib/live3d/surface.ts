import * as THREE from "three";

/**
 * Surfaces whose light was worked out in Blender. A flat building part carries it as a picture on its second set of UVs,
 * furniture carries it on its corners. Nothing here casts a shadow or lights anything while the page runs, which is why
 * it can look this good on a phone. What the page adds is reflections, from a picture of the room the surface is in.
 */

export type Look = { color: number[]; rough: number; metal: number; alpha?: number; emit?: number | number[]; opacity?: number; map?: string; nor?: string; arm?: string; armK?: string };

/** Shared by every surface in one part of the building, so a room can be brightened or dimmed in one go. */
export type Zone = {
  gain: { value: number };
  /** Where the room's reflection picture was taken, and the room's walls, so reflections line up with them. */
  probe: { value: THREE.Vector3 };
  lo: { value: THREE.Vector3 };
  hi: { value: THREE.Vector3 };
  boxed: { value: number };
  /** The way most of the light comes from: it gives brick, carpet and wood their grain. */
  from: { value: THREE.Vector3 };
  grain: { value: number };
  /** How strongly its lamps are on, for scenes that have an evening. */
  lamp: { value: number };
  /** What those lamps shine. Warm, unless a scene uses its second light for something else. */
  tint: { value: THREE.Color };
};

/** For parts that lift away: how much is left, 1 to 0. It goes in specks, so nothing has to be sorted. */
export const melt = { value: 1 };

export function zone(from: THREE.Vector3, grain: number): Zone {
  return {
    gain: { value: 1 },
    probe: { value: new THREE.Vector3() },
    lo: { value: new THREE.Vector3(-1, -1, -1) },
    hi: { value: new THREE.Vector3(1, 1, 1) },
    boxed: { value: 0 },
    from: { value: from.clone().normalize() },
    grain: { value: grain },
    lamp: { value: 0 },
    tint: { value: new THREE.Color(1, 0.72, 0.44) },
  };
}

/** The colour of daylight, white at noon and a faint blue after dark. Everything lit by the sun and sky is multiplied by it. */
export const day = { value: new THREE.Color(1, 1, 1) };

const VARY = "varying vec3 vPlace;\n";

/** Mist, thickest at `low`: its colour, how thick, the height it lies at and how high it reaches. Shared by a whole scene. */
export const mist = { color: { value: new THREE.Color(0, 0, 0) }, much: { value: new THREE.Vector3(0, 0, 2) } };
export const MIST = `uniform vec3 uMist, uMuch;
vec3 misty( vec3 c, vec3 p ){
  if ( uMuch.x <= 0.0 ) return c; vec3 d = p - cameraPosition; float a = max( cameraPosition.y - uMuch.y, 0.0 ) / uMuch.z, b = max( p.y - uMuch.y, 0.0 ) / uMuch.z;
  float g = abs( b - a ) < 0.01 ? exp( -a ) : ( exp( -a ) - exp( -b ) ) / ( b - a ); return mix( c, uMist, 1.0 - exp( -uMuch.x * g * length( d ) ) );
}
`;
export const mistUniforms = { uMist: mist.color, uMuch: mist.much };

/** A floor that shows the room in it. */
export type Floor = {
  seen: { value: THREE.Texture };
  place: { value: THREE.Matrix4 };
  /** 1 while there is a picture to show, 0 for the plain floor. */
  on: { value: number };
  /** The height the picture was taken for. A floor much higher or lower stays plain. */
  level: { value: number };
  /** How polished it is when dry, 0 to 1, and how blurred what it shows. */
  gloss: number;
  blur: number;
  /** For paving: how damp it is, 0 to 1. Water lies in the low places. */
  wet?: { value: number };
};
/** How much a surface varies from place to place, and over how many metres. Nothing outdoors is one even colour. */
export type Worn = [number, number];

const SPOTS = `
float spot2( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float blotch( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( spot2( i ), spot2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( spot2( i + vec2( 0.0, 1.0 ) ), spot2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
`;

/**
 * What a floor shows of the room, laid over it as the eye would see it. The colours are the screen's by now, so they are
 * squared to add them up as light. Blurred along the way you look, as anything not quite a mirror does.
 */
const SHOW = `if ( uShow > 0.0 && abs( vPlace.y - uLevel ) < 0.4 ) {
  vec4 at4 = uSeenAt * vec4( vPlace, 1.0 ); vec2 at2 = at4.xy / at4.w * 0.5 + 0.5; float flat1 = mix( 1.0, 0.12, puddle );
  #ifdef USE_NORMALMAP
    at2 += ( normal - nonPerturbedNormal ).xy * 0.045 * flat1;
  #endif
  float still = mix( uPolish.x, 1.0, puddle ); float blur = mix( uPolish.y, 0.4, puddle ); vec3 back = vec3( 0.0 );
  for ( int i = -3; i <= 3; i++ ) { vec3 c3 = textureLod( uSeen, clamp( at2 + vec2( 0.0, float( i ) * 0.0042 * blur ), 0.002, 0.998 ), blur ).rgb; back += c3 * c3; } back /= 7.0;
  float edge1 = 1.0 - max( dot( normalize( cameraPosition - vPlace ), vec3( 0.0, 1.0, 0.0 ) ), 0.0 ); float much1 = uShow * still * ( 0.035 + 0.9 * pow( edge1, mix( 4.0, 3.2, puddle ) ) );
  gl_FragColor.rgb = sqrt( mix( gl_FragColor.rgb * gl_FragColor.rgb, back, clamp( much1, 0.0, 0.85 ) ) );
}
`;

/** Makes a standard material take its light from the bake alone, and its reflections from the room. */
export function baked(m: THREE.MeshStandardMaterial, z: Zone, perVertex: number, opts: { melts?: boolean | { value: number }; fade?: [number, number, number, number]; lamp?: number; lampMap?: THREE.Texture; floor?: Floor; worn?: Worn } = {}) {
  m.vertexColors = perVertex > 0;
  const uVertex = { value: perVertex * Math.PI };
  const lamp = !!opts.lamp;
  const { floor, worn } = opts;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGain: z.gain, uProbe: z.probe, uLo: z.lo, uHi: z.hi, uBoxed: z.boxed, uFrom: z.from, uGrain: z.grain, uVertex, uMelt: typeof opts.melts === "object" ? opts.melts : melt, uDay: day, ...mistUniforms });
    if (floor) Object.assign(s.uniforms, { uSeen: floor.seen, uSeenAt: floor.place, uShow: floor.on, uLevel: floor.level, uPolish: { value: new THREE.Vector2(floor.gloss, floor.blur) }, uWet: floor.wet ?? { value: 0 } });
    if (worn) Object.assign(s.uniforms, { uWorn: { value: new THREE.Vector2(worn[0] * 2, worn[1]) } });
    if (lamp) Object.assign(s.uniforms, { uLamp: z.lamp, uTint: z.tint, uLampTop: { value: opts.lamp! * Math.PI }, uLampMap: { value: opts.lampMap ?? null } });
    s.vertexShader = VARY + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;");
    s.fragmentShader =
      VARY +
      "uniform float uGain, uBoxed, uGrain, uVertex, uMelt; uniform vec3 uProbe, uLo, uHi, uFrom, uDay;\n" +
      (lamp ? "uniform float uLamp, uLampTop; uniform vec3 uTint; uniform sampler2D uLampMap;\n" : "") +
      MIST +
      (worn ? "uniform vec2 uWorn;\n" : "") + (worn || floor ? SPOTS : "") +
      (floor ? "uniform sampler2D uSeen; uniform mat4 uSeenAt; uniform float uShow, uLevel, uWet; uniform vec2 uPolish; float puddle = 0.0;\n" : "") +
      s.fragmentShader
        // The corner colours are light, not paint.
        .replace(
          "#include <color_fragment>",
          (opts.melts ? "if ( uMelt < 1.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= uMelt ) discard;\n" : "") +
            // The lawn thins out at its edge, into the field in the sky picture.
            (opts.fade ? `diffuseColor.a *= 1.0 - smoothstep( ${opts.fade[2].toFixed(1)}, ${opts.fade[3].toFixed(1)}, length( vPlace.xz - vec2( ${opts.fade[0].toFixed(1)}, ${opts.fade[1].toFixed(1)} ) ) );\n` : "") +
            // Seen from the side, a wall has no floor to go by, so height takes its place.
            (worn ? `if ( uWorn.x > 0.0 ) { vec2 q = vec2( vPlace.x + vPlace.y * 0.31, vPlace.z + vPlace.y ) / uWorn.y; float k = blotch( q ) * 0.5 + blotch( q * 2.7 + 5.0 ) * 0.3 + blotch( q * 7.9 ) * 0.2 - 0.5; diffuseColor.rgb *= 1.0 + uWorn.x * k * vec3( 1.0, 0.94, 0.82 ); }\n` : "") +
            // Wet stone and timber are darker than dry, and the low places hold water.
            (floor ? "if ( uWet > 0.0 ) { float low = blotch( vPlace.xz * 0.62 ) * 0.6 + blotch( vPlace.xz * 1.9 + 3.0 ) * 0.28 + blotch( vPlace.xz * 9.0 ) * 0.12; puddle = uWet * smoothstep( 0.50, 0.62, low ); diffuseColor.rgb *= mix( 1.0, 0.62 - 0.14 * puddle, uWet ); }\n" : ""),
        )
        .replace(
          "#include <envmap_physical_pars_fragment>",
          THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
            "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );",
            `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
            if ( uBoxed > 0.5 ) {
              vec3 far = max( ( uHi - vPlace ) / reflectVec, ( uLo - vPlace ) / reflectVec );
              reflectVec = normalize( vPlace + reflectVec * max( min( min( far.x, far.y ), far.z ), 0.0 ) - uProbe );
            }`,
          ),
        )
        .replace(
          "#include <lights_fragment_maps>",
          THREE.ShaderChunk.lights_fragment_maps
            .replace("iblIrradiance += getIBLIrradiance( geometryNormal );", "")
            .replace(
              "#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )",
              `#ifdef USE_COLOR
                irradiance += vColor.rgb * vColor.rgb * uVertex;
              #endif
              irradiance *= uDay;
              ${lamp ? `irradiance += uTint * uLamp * uLampTop * ${perVertex > 0 ? "vColor.a * vColor.a" : "texture2D( uLampMap, vLightMapUv ).r"};` : ""}
              #ifdef USE_NORMALMAP
              {
                vec3 l = normalize( ( viewMatrix * vec4( uFrom, 0.0 ) ).xyz );
                irradiance *= clamp( 1.0 + uGrain * ( dot( normal, l ) - dot( nonPerturbedNormal, l ) ), 0.35, 1.9 );
              }
              #endif
              float lit = smoothstep( 0.0, 0.55, dot( irradiance, vec3( 0.333 ) ) );
              irradiance *= uGain;
              #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )`,
            )
            // Under a desk there is little light, so there is little to reflect.
            .replace("radiance += iblRadiance;", `radiance += iblRadiance * lit * uGain * uDay${floor ? " * ( 1.0 - 0.8 * uShow )" : ""};`)
            .replace(/clearcoatRadiance \+= (.*);/, "clearcoatRadiance += $1 * lit * uGain * uDay;"),
        )
        // One stray hot pixel in a room's reflection picture would tint a whole wall.
        .replace("#include <opaque_fragment>", "outgoingLight = any( isnan( outgoingLight ) ) ? vec3( 0.0 ) : misty( clamp( outgoingLight, 0.0, 8.0 ), vPlace );\n#include <opaque_fragment>")
        .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>\n${floor ? SHOW : ""}`);
  };
  m.customProgramCacheKey = () => `baked${perVertex > 0 ? "v" : "l"}${opts.melts ? "m" : ""}${lamp ? "e" : ""}${opts.fade?.join() ?? ""}${worn ? "w" : ""}${floor ? "f" : ""}`;
}

/**
 * Blender's AgX with its stronger contrast setting, so the page matches the pictures the scene was designed in.
 * Three's own AgX stops short of the contrast step and looks washed out.
 */
export function agxPunchy(contrast = 1.32, saturation = 1.22) {
  const src = THREE.ShaderChunk.tonemapping_pars_fragment;
  const body = src.slice(src.indexOf("vec3 AgXToneMapping("), src.indexOf("}", src.indexOf("return color;", src.indexOf("vec3 AgXToneMapping("))) + 1);
  const step = "color = agxDefaultContrastApprox( color );";
  if (!body.includes(step)) return false;
  const mine = body
    .replace("vec3 AgXToneMapping(", "vec3 CustomToneMapping(")
    .replace(step, `${step}\n{ float y = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = pow( max( color, 0.0 ), vec3( ${contrast.toFixed(3)} ) ) * 1.06; y = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = y + ${saturation.toFixed(3)} * ( color - y ); }`);
  THREE.ShaderChunk.tonemapping_pars_fragment = src.replace("vec3 CustomToneMapping( vec3 color ) { return color; }", mine);
  return true;
}
