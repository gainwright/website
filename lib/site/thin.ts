import * as THREE from "three";

/** How wide one dot of the screen is, a metre away. Shared by everything thin. */
export const dot = { value: 0.001 };

/**
 * Tubes, bars and ropes thinner than a dot twinkle as you move. These never get thinner than a dot: past that they stay
 * as wide and fade instead, which is what the eye sees anyway.
 */
export function thin(m: THREE.Material, radius: number) {
  const [was, key] = [m.onBeforeCompile, m.customProgramCacheKey];
  const r = { value: radius };
  m.transparent = true;
  m.onBeforeCompile = (s, renderer) => {
    was.call(m, s, renderer);
    Object.assign(s.uniforms, { uDot: dot, uThin: r });
    s.vertexShader =
      "uniform float uDot, uThin; varying float vThin;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        { float want = max( uThin, -mvPosition.z * uDot * 0.62 ); vThin = uThin / want; mvPosition.xyz += normalize( normalMatrix * normal ) * ( want - uThin ); gl_Position = projectionMatrix * mvPosition; }`,
      );
    s.fragmentShader = "varying float vThin;\n" + s.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a *= vThin;");
  };
  m.customProgramCacheKey = () => `${key.call(m)}thin`;
}
