import * as THREE from "three";

const END = "#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

/** The little person from an architect's model, red like the line on the tape, one metre tall until told otherwise. */
export function person() {
  const body = new THREE.LatheGeometry(
    [[0, 0], [0.075, 0], [0.082, 0.02], [0.078, 0.2], [0.092, 0.46], [0.118, 0.68], [0.122, 0.76], [0.1, 0.81], [0.045, 0.838], [0, 0.842]].map(([x, y]) => new THREE.Vector2(x, y)),
    36,
  );
  const head = new THREE.SphereGeometry(0.066, 28, 20).scale(0.92, 1, 1).translate(0, 0.934, 0);
  const paint = new THREE.ShaderMaterial({
    vertexShader: "varying vec3 vN; void main(){ vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `varying vec3 vN; void main(){ vec3 n = normalize( vN ); float up = n.y * 0.5 + 0.5; float sun = max( dot( n, normalize( vec3( -0.58, 0.73, 0.36 ) ) ), 0.0 );
      gl_FragColor = vec4( vec3( 0.86, 0.045, 0.03 ) * ( mix( 0.42, 0.8, up ) + 0.55 * sun ), 1.0 );
      ${END} }`,
  });
  const g = new THREE.Group();
  const both = new THREE.Group();
  both.add(new THREE.Mesh(body, paint), new THREE.Mesh(head, paint));
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 32).rotateX(-Math.PI / 2).translate(0, 0.024, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: "varying vec2 vP; void main(){ vP = position.xz / 0.3; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: "varying vec2 vP; void main(){ float r = length( vP ); gl_FragColor = vec4( 0.05, 0.04, 0.03, 0.5 * ( 1.0 - smoothstep( 0.1, 1.0, r ) ) ); }",
    }),
  );
  shade.renderOrder = 7;
  g.add(both, shade);
  return { group: g, tall: (m: number) => both.scale.set(0.35 + 0.65 * m, m, 0.35 + 0.65 * m) };
}

/** Paint on the loft floor: yellow where you can stand up straight, with a line round it. `high` holds the headroom at every spot. */
export function floorPaint() {
  const uniforms = { high: { value: null as THREE.Texture | null }, you: { value: 1.75 }, on: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `uniform sampler2D high; uniform float you, on; varying vec2 vUv;
      void main(){
        float h = texture2D( high, vUv ).r * 2.55; float d = h - you; float w = max( fwidth( d ), 0.0005 );
        if ( h < 0.3 ) discard;
        float in_ = smoothstep( -w, w, d );
        float line = 1.0 - smoothstep( 1.2, 2.4, abs( d ) / w );
        // Next to a wall the height falls to nothing at once: no line there.
        line *= 1.0 - smoothstep( 0.05, 0.16, w );
        gl_FragColor = vec4( vec3( 1.0, 0.70, 0.01 ), on * max( in_ * 0.42, line * 0.95 ) );
        ${END} }`,
  });
  return { material: m, uniforms };
}
