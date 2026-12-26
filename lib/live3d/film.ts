import * as THREE from "three";

/** How the finished picture is treated, as a camera and its film would. */
export type Film = {
  /** How far light spills round a lamp, a flame or a lit window. 0 is not at all. */
  glow: number;
  /** How bright something has to be before it spills, 0 to 1. Nearer 1 for scenes with a bright sky. */
  from: number;
  /** What is added to the darks and to the lights. */
  darks: THREE.Vector3;
  lights: THREE.Vector3;
  /** Contrast in the middle. 0 leaves it alone. */
  punch: number;
  /** How much the corners fall off. */
  edge: number;
};
export const film = (f: Partial<Film> = {}): Film => ({ glow: 0.5, from: 0.86, darks: new THREE.Vector3(), lights: new THREE.Vector3(), punch: 0, edge: 0.1, ...f });

const vertexShader = "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: `varying vec2 vUv; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false });
/** How many times the glow is halved: the more, the wider it reaches. */
const STEPS = 5;

/**
 * The last step of a picture. It takes a copy of what was just drawn, lets the brightest things glow, and draws it back
 * with its colours graded. The scene itself is drawn once, straight to the screen, so its edges stay as smooth as they were.
 */
export class Develop {
  /** Off for a device that is struggling. */
  on = true;
  private copy?: THREE.FramebufferTexture;
  private rts: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private quad: THREE.Mesh;
  private pick = pass(
    `uniform sampler2D map; uniform vec2 dot1; uniform float from;
     vec3 hot( vec2 p ){ vec3 c = texture2D( map, p ).rgb; float m = max( c.r, max( c.g, c.b ) ); return c * smoothstep( from, 1.0, m ) / ( 1.18 - m ); }
     void main(){ gl_FragColor = vec4( ( hot( vUv + dot1 * vec2( -1.0, -1.0 ) ) + hot( vUv + dot1 * vec2( 1.0, -1.0 ) ) + hot( vUv + dot1 * vec2( -1.0, 1.0 ) ) + hot( vUv + dot1 ) ) * 0.25, 1.0 ); }`,
    { map: { value: null }, dot1: { value: new THREE.Vector2() }, from: { value: 0.9 } },
  );
  private down = pass(
    `uniform sampler2D map; uniform vec2 dot1;
     void main(){ vec3 c = texture2D( map, vUv ).rgb * 4.0; for ( int i = 0; i < 4; i++ ) c += texture2D( map, vUv + dot1 * vec2( i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0 ) ).rgb; gl_FragColor = vec4( c / 8.0, 1.0 ); }`,
    { map: { value: null }, dot1: { value: new THREE.Vector2() } },
  );
  private up = pass(
    `uniform sampler2D map; uniform vec2 dot1;
     void main(){ vec3 c = vec3( 0.0 ); for ( int i = 0; i < 4; i++ ) { vec2 s = vec2( i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0 ); c += texture2D( map, vUv + dot1 * s * 0.5 ).rgb * 2.0 + texture2D( map, vUv + dot1 * ( i == 0 ? vec2( 1.0, 0.0 ) : i == 1 ? vec2( -1.0, 0.0 ) : i == 2 ? vec2( 0.0, 1.0 ) : vec2( 0.0, -1.0 ) ) ).rgb; } gl_FragColor = vec4( c / 12.0, 1.0 ); }`,
    { map: { value: null }, dot1: { value: new THREE.Vector2() } },
  );
  private print = pass(
    `uniform sampler2D map, glow; uniform float much, punch, edge; uniform vec3 darks, lights;
     float hash( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
     void main(){
       vec3 c = texture2D( map, vUv ).rgb; vec3 g = texture2D( glow, vUv ).rgb * much;
       c = 1.0 - ( 1.0 - c ) * exp( -g );
       c = mix( c, c * c * ( 3.0 - 2.0 * c ), punch ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
       c += darks * ( 1.0 - l ) * ( 1.0 - l ) * smoothstep( -0.05, 0.2, l ) + lights * l * l * ( 1.0 - smoothstep( 0.8, 1.0, l ) );
       vec2 q = vUv - 0.5; c *= 1.0 - edge * smoothstep( 0.12, 0.52, dot( q, q ) );
       // Smooth skies and walls show their steps without this. It is less than one step, so it can't be seen itself.
       gl_FragColor = vec4( c + ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0, 1.0 );
     }`,
    { map: { value: null }, glow: { value: null }, much: { value: 0 }, punch: { value: 0 }, edge: { value: 0 }, darks: { value: null }, lights: { value: null } },
  );

  constructor(readonly film: Film) {
    // One triangle that covers the screen.
    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, this.print);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private size(w: number, h: number) {
    if (this.copy?.image.width === w && this.copy.image.height === h) return;
    this.free();
    this.copy = new THREE.FramebufferTexture(w, h);
    this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
    for (let i = 0; i < STEPS; i++) this.rts.push(new THREE.WebGLRenderTarget(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)), { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  private run(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, from: THREE.Texture, to: THREE.WebGLRenderTarget | null) {
    const { width, height } = from.image as { width: number; height: number };
    m.uniforms.map.value = from;
    m.uniforms.dot1?.value.set(1 / width, 1 / height);
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }
  /** Finishes what has just been drawn on the screen. */
  draw(r: THREE.WebGLRenderer) {
    if (!this.on) return;
    const { width, height } = r.domElement;
    this.size(width, height);
    const f = this.film;
    r.copyFramebufferToTexture(this.copy!);
    const auto = r.autoClear;
    r.autoClear = false;
    const t = this.rts;
    if (f.glow > 0) {
      this.pick.uniforms.from.value = f.from;
      this.run(r, this.pick, this.copy!, t[0]);
      for (let i = 1; i < STEPS; i++) this.run(r, this.down, t[i - 1].texture, t[i]);
      this.up.blending = THREE.AdditiveBlending;
      for (let i = STEPS - 1; i > 0; i--) this.run(r, this.up, t[i].texture, t[i - 1]);
    }
    const u = this.print.uniforms;
    u.glow.value = t[0].texture;
    u.much.value = f.glow / STEPS;
    u.punch.value = f.punch;
    u.edge.value = f.edge;
    u.darks.value = f.darks;
    u.lights.value = f.lights;
    this.run(r, this.print, this.copy!, null);
    r.autoClear = auto;
  }
  private free() {
    this.copy?.dispose();
    for (const t of this.rts) t.dispose();
    this.rts = [];
  }
  dispose() {
    this.free();
    this.quad.geometry.dispose();
    for (const m of [this.pick, this.down, this.up, this.print]) m.dispose();
  }
}
