import * as THREE from "three";
import { END, SKY, SUN } from "./glsl";
import { MID, PITCH, rand, type Shared } from "./world";

const KINDS = ["hatch", "compact", "sedan", "wagon", "minivan", "suv", "pickup", "van"] as const;
/** How many of each there are on a British street, more or less. */
const SHARE = [0.27, 0.13, 0.13, 0.12, 0.09, 0.14, 0.04, 0.08];
const PAINT = [[0.78, 0.79, 0.79], [0.8, 0.8, 0.78], [0.035, 0.038, 0.045], [0.2, 0.215, 0.23], [0.42, 0.44, 0.46], [0.03, 0.09, 0.3], [0.42, 0.03, 0.025], [0.05, 0.14, 0.13]];
/** How far each way the traffic goes before it comes round again. */
const RUN = 550;

/** `lane` is the car's place across the street and `along` its place down it. Streets run east when `east`. */
type Car = { kind: number; paint: number[]; east: boolean; lane: number; along: number; speed: number; way: 1 | -1 };

/** What is on the roads: moving in the lanes, and parked along the kerb in the streets round the site. */
function cars(moving: number, parked: number): Car[] {
  const r = rand(23);
  const pick = () => {
    let k = r();
    const kind = Math.max(0, SHARE.findIndex((s) => (k -= s) < 0));
    return { kind, paint: PAINT[KINDS[kind] === "van" && r() < 0.7 ? 0 : Math.floor(r() * PAINT.length)] };
  };
  const [sx, sy] = [MID[0] + PITCH[0] / 2, MID[1] + PITCH[1] / 2];
  const list: Car[] = [];
  // Everyone in a lane goes at the same speed, evenly enough spread that nobody drives through anybody.
  const lanes = [false, true].flatMap((east) => [-2, -1, 0, 1, 2].flatMap((n) => ([1, -1] as const).map((way) => ({ east, n, way }))));
  const each = Math.round(moving / lanes.length);
  for (const { east, n, way } of lanes) {
    const speed = 7.5 + r() * 3.5;
    const from = r() * 2 * RUN;
    for (let i = 0; i < each; i++) {
      // Drives on the left.
      const lane = east ? sy + n * PITCH[1] + way * 1.75 : sx + n * PITCH[0] - way * 1.75;
      list.push({ ...pick(), east, lane, way, speed, along: from + ((i + r() * 0.7) * 2 * RUN) / each });
    }
  }
  const spots: Car[] = [];
  for (const east of [true, false])
    for (const n of [-1, 0])
      for (const side of [1, -1] as const)
        for (let a = -120; a < 120; a += 6.4) {
          const [mid, gap] = east ? [sx, PITCH[0]] : [sy, PITCH[1]];
          const off = Math.abs(((((a - mid + gap / 2) % gap) + gap) % gap) - gap / 2);
          if (off < 13 || r() < 0.45) continue;
          const lane = east ? sy + n * PITCH[1] + side * 4 : sx + n * PITCH[0] - side * 4;
          spots.push({ ...pick(), east, lane, way: r() < 0.85 ? side : (-side as 1 | -1), speed: 0, along: a + (r() - 0.5) * 0.8 });
        }
  // The nearest ones matter most.
  const far = (c: Car) => (c.east ? Math.hypot(c.along, c.lane + 30) : Math.hypot(c.lane, c.along + 30));
  return [...list, ...spots.sort((a, b) => far(a) - far(b)).slice(0, parked)];
}

/**
 * The cars, each a full model close up and a lighter one further off. Their places are worked out for each picture, and
 * only the ones in view are drawn.
 */
export class Traffic {
  readonly group = new THREE.Group();
  private list: Car[];
  private near: THREE.InstancedMesh[] = [];
  private far: THREE.InstancedMesh[] = [];
  private paint: THREE.InstancedBufferAttribute[][] = [[], []];
  private fit: THREE.Matrix4[][] = [[], []];
  private size: number[][] = [];
  private shade: THREE.InstancedMesh;
  private dims: THREE.InstancedBufferAttribute;
  private reach: number;

  constructor(
    private u: Shared,
    phone: boolean,
    models: THREE.Object3D,
    map: THREE.Texture,
    mask: THREE.Texture,
  ) {
    this.list = cars(phone ? 80 : 140, phone ? 40 : 90);
    this.reach = phone ? 45 : 90;
    const m = this.material(map, mask);
    models.updateMatrixWorld(true);
    KINDS.forEach((k, i) => {
      const n = this.list.filter((c) => c.kind === i).length;
      (["near", "far"] as const).forEach((d, q) => {
        let from: THREE.Mesh | undefined;
        models.traverse((o) => (o as THREE.Mesh).isMesh && (o.name === `${k}_${d}` || o.parent?.name === `${k}_${d}`) && (from = o as THREE.Mesh));
        if (!from) throw new Error(`no car called ${k}_${d}`);
        const mesh = new THREE.InstancedMesh(from.geometry, m, Math.max(1, n));
        const paint = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3);
        from.geometry.setAttribute("paint", paint);
        mesh.frustumCulled = false;
        this.paint[q][i] = paint;
        this.fit[q][i] = from.matrixWorld.clone();
        this[d][i] = mesh;
        this.group.add(mesh);
        if (!q) {
          const s = new THREE.Box3().setFromObject(from).getSize(new THREE.Vector3());
          this.size[i] = [s.x / 2, s.z / 2, s.y];
        }
      });
    });
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.dims = new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 3), 3);
    flat.setAttribute("dims", this.dims);
    this.shade = new THREE.InstancedMesh(flat, this.shadow(), this.list.length);
    this.shade.frustumCulled = false;
    this.shade.renderOrder = -2;
    this.group.add(this.shade);
  }

  private material(map: THREE.Texture, mask: THREE.Texture) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { cloud: this.u.cloud, map: { value: map }, mask: { value: mask } },
      vertexShader: `attribute vec3 paint; varying vec3 vP, vN, vC; varying vec2 vU;
        void main(){ vec4 p = instanceMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = mat3( instanceMatrix ) * normal; vC = paint; vU = uv; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `varying vec3 vP, vN, vC; varying vec2 vU; uniform sampler2D map, mask; ${SKY}
        void main(){
          vec3 v = normalize( vP - cameraPosition ); vec3 n = normalize( vN ); if ( dot( n, v ) > 0.12 ) n = -n; vec4 k = texture2D( mask, vU ); vec3 t = texture2D( map, vU ).rgb;
          vec3 c = mix( t, t * vC, k.r ) * daylight( n, 1.0 ) * mix( 0.45, 1.0, smoothstep( 0.0, 0.75, vP.y ) );
          // Paint and glass have the sky in them, more so the flatter you look at them.
          vec3 r = reflect( v, n ); float f = 0.04 + 0.96 * pow( 1.0 - clamp( -dot( v, n ), 0.0, 1.0 ), 5.0 ); float shine = max( k.r * 0.75, k.g );
          vec3 around = mix( vec3( 0.20, 0.20, 0.21 ), skyAt( normalize( vec3( r.x, abs( r.y ) + 0.02, r.z ) ), 0.0 ), smoothstep( -0.05, 0.12, r.y ) );
          c = mix( c, around, min( f + k.g * 0.08, 0.8 ) * shine ) + vec3( 1.0, 0.95, 0.85 ) * 5.0 * pow( max( dot( r, SUN ), 0.0 ), 220.0 ) * shine;
          gl_FragColor = vec4( haze( c, vP, 4200.0 ), 1.0 ); ${END} }`,
    });
  }
  /** A car's shadow: its box slid along the ground the way the sun shines, and the dark underneath it. */
  private shadow() {
    const [ox, oz] = [-SUN[0] / SUN[1], -SUN[2] / SUN[1]];
    return new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
      vertexShader: `attribute vec3 dims; varying vec2 vQ; varying vec3 vD; varying vec2 vS;
        void main(){ vec2 far = vec2( ${ox.toFixed(4)}, ${oz.toFixed(4)} ); vec2 ax = normalize( instanceMatrix[0].xz ), az = normalize( instanceMatrix[2].xz ); vS = vec2( dot( far, ax ), dot( far, az ) );
          vec2 q = position.xz * 2.0 * ( dims.xy + 0.7 ); q += step( 0.0, position.xz * vS ) * vS * dims.z; vQ = q; vD = dims; vec3 o = instanceMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * vec4( o.x + ax.x * q.x + az.x * q.y, -0.055, o.z + ax.y * q.x + az.y * q.y, 1.0 ); }`,
      fragmentShader: `varying vec2 vQ, vS; varying vec3 vD;
        float box( vec2 p, vec2 h, float s ){ vec2 a = smoothstep( h + s, h - s, abs( p ) ); return a.x * a.y; }
        void main(){ float c = 0.0; for ( int i = 0; i < 9; i++ ) { float t = float( i ) / 8.0; float k = smoothstep( 0.5, 1.0, t ); c = max( c, box( vQ - vS * vD.z * t, vD.xy * vec2( 1.0 - 0.42 * k, 1.0 - 0.18 * k ), 0.07 + 0.1 * t ) ); }
          float under = box( vQ, vD.xy * 0.96, 0.35 ); gl_FragColor = vec4( vec3( ( 1.0 - 0.46 * c ) * ( 1.0 - 0.5 * under ) ), 1.0 ); }`,
    });
  }

  private view = new THREE.Frustum();
  private ball = new THREE.Sphere(new THREE.Vector3(), 4.5);
  private m = new THREE.Matrix4();
  private o = new THREE.Matrix4();
  /** Puts every car where it has got to. */
  place(camera: THREE.PerspectiveCamera) {
    this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const n = [KINDS.map(() => 0), KINDS.map(() => 0)];
    let s = 0;
    for (const c of this.list) {
      const go = c.speed ? ((c.along + this.u.time.value * c.speed) % (2 * RUN)) - RUN : c.along;
      const a = c.speed ? go * c.way : go;
      const [x, z] = c.east ? [a, -c.lane] : [c.lane, -a];
      this.ball.center.set(x, 0.8, z);
      if (!this.view.intersectsSphere(this.ball)) continue;
      const q = this.ball.center.distanceTo(camera.position) < this.reach ? 0 : 1;
      this.o.makeRotationY((c.east ? 0 : Math.PI / 2) + (c.way < 0 ? Math.PI : 0)).setPosition(x, -0.05, z);
      this.shade.setMatrixAt(s, this.o);
      this.dims.setXYZ(s++, ...(this.size[c.kind] as [number, number, number]));
      const i = n[q][c.kind]++;
      (q ? this.far : this.near)[c.kind].setMatrixAt(i, this.m.multiplyMatrices(this.o, this.fit[q][c.kind]));
      this.paint[q][c.kind].setXYZ(i, c.paint[0], c.paint[1], c.paint[2]);
    }
    [this.near, this.far].forEach((l, q) =>
      l.forEach((mesh, k) => {
        mesh.count = n[q][k];
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = this.paint[q][k].needsUpdate = true;
      }),
    );
    this.shade.count = s;
    this.shade.visible = s > 0;
    this.shade.instanceMatrix.needsUpdate = this.dims.needsUpdate = true;
  }
}
