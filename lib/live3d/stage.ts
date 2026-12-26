import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GroundedSkybox } from "three/examples/jsm/objects/GroundedSkybox.js";
import { reportCrash } from "@/lib/crash/browser";
import { Develop, film, type Film } from "./film";
import { Mirror } from "./mirror";
import { agxPunchy, baked, day, melt, zone, type Floor, type Look, type Worn, type Zone } from "./surface";
import { Rail, type Pose } from "./rail";
import { Ticker } from "./ticker";
import { fieldMaterial, glassMaterial, treeMaterial } from "./extras";

export type SceneFile = {
  parts: Record<string, { max?: number; vertex?: number; lamp?: number; tris: number }>;
  mats: Record<string, Look>;
  sky: { max: number };
  tree?: { size: number; max: number; base: number };
} & Record<string, unknown>;

/** Blender's x east, y north, z up, as Three.js has it. */
export const at = (x: number, y: number, z = 0) => new THREE.Vector3(x, z, -y);

export type View = { pos: THREE.Vector3; look: THREE.Vector3; fov?: number };
type Flight = { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; fov: [number, number]; t: number; secs: number; done?: () => void; /** Ends outside. */ out?: boolean };

export type StageOptions = {
  base: string;
  /** Which zone a part belongs to. A zone shares brightness and reflections. */
  zoneOf: (part: string) => string;
  sun: THREE.Vector3;
  middle: THREE.Vector3;
  skyRadius: number;
  /** Moves the picture over, as shares of its width and height, to leave room for words or controls. */
  shift: (aspect: number) => [number, number];
  /** Half the building's width, for clearing trees from in front of it. */
  wide: number;
  /** Where the lawn ends: x, z, and how far out it starts and stops fading. */
  lawn?: [number, number, number, number];
  /** Height of the open ground, when it isn't 0. */
  ground?: number;
  /** Parts to fetch before anything shows. The rest wait for `need`. */
  first?: (part: string) => boolean;
  /** Parts with a lighter copy, which a phone shows until `full` is asked for. */
  lite?: string[];
  orbit: { target: THREE.Vector3; dist: number; min: number; max: number; az: number; el: number; low?: number | ((az: number) => number); high?: number; /** Field of view on a tall screen, for places too tight to step back in. */ tall?: number; /** Never further out than this. */ far?: number };
  /** The scene makes its own sky and surroundings, so leave out the picture that stands in for them. */
  bare?: boolean;
  /** How far the camera can see, and how near, for scenes much bigger or higher up than a garden. */
  reach?: { far: number; near: () => number };
  /** The fewest dots to a point on a very sharp screen, however slow it gets. Otherwise one. */
  least?: number;
  /** What is left of a part that lifts away, when parts don't all lift together. */
  meltOf?: (part: string) => { value: number };
  /** Stops along a rail where you turn round the outside, as at its ends. */
  orbitAt?: (s: number) => boolean;
  /** Runs just before each picture is drawn. */
  onDraw?: () => void;
  /** Glow, colour and contrast for the finished picture. Left out, it is shown as it was drawn. */
  film?: Partial<Film>;
  /** Lacquer over paint, by surface: a sharp reflection on top of the soft one. 0 to 1. Not on a phone. */
  coat?: Record<string, number>;
  /** Surfaces, besides floors, that have bumps on a phone too. */
  bumps?: string[];
  /** Surfaces that vary from place to place. */
  worn?: Record<string, Worn>;
  /** Level surfaces that show what stands on them, and the height they are at just now, or null when it isn't worth it. */
  floor?: { on: Record<string, { gloss: number; blur: number; wet?: { value: number } }>; at: () => number | null; hide?: () => THREE.Object3D[] };
  onTap?: (ray: THREE.Ray) => void;
  onHover?: (ray: THREE.Ray | null) => void;
  onFrame?: (dt: number) => void;
  onMode?: () => void;
  /** Takes over swipes up and down with one finger: how much further, as a share of the height, or null when it lets go. */
  onPull?: (share: number | null) => void;
  /** Takes over the mouse wheel. Pinching still zooms. */
  onWheel?: (pixels: number) => void;
  onTouch?: () => void;
};

/** The last of the light, an hour after sunset. */
const NIGHT = new THREE.Color(0.105, 0.15, 0.27);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let toned = false;

/**
 * A scene lit in Blender, shown in the page. It draws only when something moves, looks after its own size and sharpness,
 * and has two ways to be looked at: from outside, turning round it, and from inside, standing on a spot.
 */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 900);
  readonly renderer: THREE.WebGLRenderer;
  readonly parts = new Map<string, THREE.Object3D>();
  readonly lifts: THREE.Object3D[] = [];
  readonly zones = new Map<string, Zone>();
  readonly mats = new Map<string, THREE.Material[]>();
  file!: SceneFile;
  mode: "orbit" | "stand" | "fly" | "rail" = "orbit";
  still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly phone = Math.min(innerWidth, innerHeight) < 700 || /Mobi|Android/.test(navigator.userAgent);
  /** 0 on, 1 off. Moves towards `roofTo`. */
  roof = 0;
  roofTo = 0;
  roofRise = 9;
  /** Seconds for the roof to come off. */
  roofSecs = 1.5;
  sky!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  skyGain = { value: 1 };
  /** From outside, trees in front of the building step out of the way: x and z of its middle, how much, and how wide it is. */
  private clear = { value: new THREE.Vector4() };
  private gains = new Map<string, number>();
  private texes = new Map<string, Promise<THREE.Texture>>();
  private env!: THREE.Texture;
  /** The sky, blurred, for shiny things out of doors. */
  get sheen() {
    return this.env;
  }
  private pmrem: THREE.PMREMGenerator;
  private flight?: Flight;
  private orbit = { az: 0, el: 0, dist: 0, taz: 0, tel: 0, tdist: 0, target: new THREE.Vector3(), ttarget: new THREE.Vector3() };
  private head = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, pos: new THREE.Vector3(), tpos: new THREE.Vector3(), fov: 62 };
  readonly develop?: Develop;
  /** What the floors show, and how much of it is on. */
  private mirror?: Mirror;
  private mirrors?: Mirror;
  private shown = { value: 0 };
  private level = { value: 0 };
  private floors: THREE.Mesh[] = [];
  /** Nothing is drawn until everything is in. */
  private ready = false;
  private touched = false;
  private slow = 0;
  private ratio: number;
  private gone = new AbortController();
  private resize: ResizeObserver;

  constructor(
    readonly host: HTMLElement,
    readonly opts: StageOptions,
  ) {
    if (!toned) toned = agxPunchy();
    if (opts.reach) this.camera.far = opts.reach.far;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.ratio = Math.min(devicePixelRatio, 2);
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(this.renderer.domElement);
    // Mostly a phone short of memory. The picture freezes or goes black, and nothing else would say why.
    this.renderer.domElement.addEventListener("webglcontextlost", () => reportCrash(new Error("The graphics card stopped drawing (WebGL context lost)"), "the 3D view stopped"), { signal: this.gone.signal });
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    if (opts.film) this.develop = new Develop(film(opts.film));
    if (opts.floor) this.mirror = this.mirrors = new Mirror(this.phone ? 0.34 : 0.5);
    const o = opts.orbit;
    Object.assign(this.orbit, { az: o.az, taz: o.az, el: o.el, tel: o.el, dist: o.dist, tdist: o.dist });
    this.orbit.target.copy(o.target);
    this.orbit.ttarget.copy(o.target);
    this.resize = new ResizeObserver(() => this.size());
    this.resize.observe(host);
    this.size();
    this.input();
    this.placeOrbit();
  }

  zone(name: string, grain = 0.8) {
    let z = this.zones.get(name);
    if (!z) this.zones.set(name, (z = zone(this.opts.sun, grain)));
    return z;
  }

  /** How far the lamps in a zone are turned up, reached gently. */
  lamp(name: string, v: number, now = false) {
    this.lampTo.set(name, v);
    if (now) this.zone(name).lamp.value = v;
    this.wake();
  }
  private lampTo = new Map<string, number>();
  /** Day 0, after dark 1. */
  dusk = 0;
  duskTo = 0;
  private light() {
    day.value.setRGB(1, 1, 1).lerp(NIGHT, this.dusk);
    this.setSky(this.skyGain.value);
  }

  /** Brightness of a zone, reached gently. */
  gain(name: string, v: number, now = false) {
    this.gains.set(name, v);
    if (now) (name === "sky" ? this.skyGain : this.zone(name).gain).value = v;
    this.wake();
  }

  tex(name: string, srgb: boolean) {
    const key = name + (srgb ? "" : "~");
    let t = this.texes.get(key);
    if (!t) {
      t = new THREE.TextureLoader().loadAsync(`${this.opts.base}${this.phone ? "half" : "tex"}/${name}.${/_(light|lamp)$/.test(name) ? "avif" : "webp"}`).then((x) => {
        x.flipY = false;
        x.wrapS = x.wrapT = THREE.RepeatWrapping;
        x.anisotropy = this.phone ? 4 : 8;
        if (srgb) x.colorSpace = THREE.SRGBColorSpace;
        return x;
      });
      this.texes.set(key, t);
    }
    return t;
  }

  async start(onProgress: (share: number) => void) {
    this.file = await (await fetch(`${this.opts.base}scene.json`, { signal: this.gone.signal })).json();
    const sky = await this.tex("sky", true);
    const flat = sky.clone();
    flat.flipY = true;
    flat.wrapT = THREE.ClampToEdgeWrapping;
    flat.mapping = THREE.EquirectangularReflectionMapping;
    flat.needsUpdate = true;
    this.env = this.pmrem.fromEquirectangular(flat).texture;
    if (!this.opts.bare) {
      const dome = sky.clone();
      dome.flipY = true;
      dome.needsUpdate = true;
      const s = new GroundedSkybox(dome, 13, this.opts.skyRadius, 96);
      s.position.copy(this.opts.middle).setY(13 - 0.12 + (this.opts.ground ?? 0));
      s.renderOrder = -10;
      this.sky = s as unknown as Stage["sky"];
      this.scene.add(s);
    }
    this.flatSky = flat;
    onProgress(0.08);
    day.value.setRGB(1, 1, 1);
    const names = Object.keys(this.file.parts).filter((n) => !this.opts.first || this.opts.first(n));
    let done = 0;
    await Promise.all(
      names.map(async (n) => {
        await this.need(n);
        onProgress(0.08 + (0.88 * ++done) / names.length);
      }),
    );
  }
  breath = () => new Promise<void>((r) => setTimeout(r));
  /**
   * Gets the graphics card ready a little at a time, then lets the page draw. Left to the first frame, every picture
   * would unpack and every surface would be prepared at once, and a phone would hang while it did.
   */
  async warm(onProgress: (share: number) => void, probes = true) {
    const pics = new Set<THREE.Texture>();
    for (const l of this.mats.values()) for (const m of l as THREE.MeshStandardMaterial[]) for (const t of [m.map, m.lightMap, m.normalMap, m.roughnessMap, m.metalnessMap, m.userData.lampMap as THREE.Texture]) if (t) pics.add(t);
    let done = 0;
    let since = performance.now();
    for (const t of pics) {
      if (this.gone.signal.aborted) return;
      this.renderer.initTexture(t);
      onProgress(++done / pics.size);
      if (performance.now() - since > 12) (await this.breath(), (since = performance.now()));
    }
    // Pictures of a room for its shiny things (`probes`) are taken as raw light, which needs shaders of its own. Left to
    // the first picture, they are made one by one with everything else standing still.
    const r = this.renderer;
    const raw = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const both = [r.compileAsync(this.scene, this.camera)];
    if (probes) {
      r.setRenderTarget(raw);
      both.push(r.compileAsync(this.scene, this.camera));
      r.setRenderTarget(null);
    }
    await Promise.all(both);
    raw.dispose();
  }
  /** Everything is in: start drawing. */
  go() {
    this.ready = true;
    this.wake();
  }
  flatSky!: THREE.Texture;
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private asked = new Map<string, Promise<void>>();
  /** A model that isn't part of the bake, as it comes. */
  raw(name: string) {
    return this.loader.loadAsync(`${this.opts.base}geo/${name}.glb`).then((g) => g.scene);
  }
  /** Fetches a part, once. */
  need(part: string) {
    let p = this.asked.get(part);
    if (!p) {
      const lite = this.phone && this.opts.lite?.includes(part);
      p = this.loader.loadAsync(`${this.opts.base}geo/${lite ? "lite/" : ""}${part}.glb`).then((g) => this.dress(part, g.scene));
      p.catch(() => this.asked.delete(part));
      this.asked.set(part, p);
    }
    return p;
  }

  /** Every last screw of some parts, for looking at close up. `put` shows them, or the light copies again. */
  async full(parts: string[]) {
    const mine = this.phone ? parts.filter((p) => this.opts.lite?.includes(p)) : [];
    const got = await Promise.all(
      mine.map(async (part) => {
        const have = this.fulls.get(part);
        if (have) return [part, await have] as const;
        const p = this.loader.loadAsync(`${this.opts.base}geo/${part}.glb`).then(async ({ scene }) => {
          const lite = new Map<string, THREE.Material>();
          this.parts.get(part)!.traverse((o) => (o as THREE.Mesh).isMesh && lite.set(((o as THREE.Mesh).material as THREE.Material).name, (o as THREE.Mesh).material as THREE.Material));
          scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.material = lite.get((m.material as THREE.Material).name) ?? m.material;
            if (m.material === lite.get("glass")) m.renderOrder = 5;
          });
          return scene;
        });
        p.catch(() => this.fulls.delete(part));
        this.fulls.set(part, p);
        return [part, await p] as const;
      }),
    );
    return (on: boolean) => {
      for (const [part, scene] of got) {
        const lite = this.parts.get(part)!;
        if (on) lite.add(scene);
        else scene.removeFromParent();
        // The light copy stays in place to hold the full one, with its own meshes put away.
        for (const c of lite.children) if (c !== scene) c.visible = !on;
      }
      this.wake();
    };
  }
  private fulls = new Map<string, Promise<THREE.Object3D>>();

  private async dress(part: string, root: THREE.Object3D) {
    const info = this.file.parts[part];
    const z = this.zone(this.opts.zoneOf(part));
    const light = info.max && !info.vertex ? await this.tex(`${part}_light`, true) : undefined;
    const lm = light?.clone();
    if (lm) {
      lm.channel = 1;
      lm.wrapS = lm.wrapT = THREE.ClampToEdgeWrapping;
      lm.needsUpdate = true;
    }
    const lampMap = info.lamp && !info.vertex ? (await this.tex(`${part}_lamp`, true)).clone() : undefined;
    if (lampMap) {
      lampMap.wrapS = lampMap.wrapT = THREE.ClampToEdgeWrapping;
      lampMap.needsUpdate = true;
    }
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
    const made = new Map<string, Promise<THREE.Material>>();
    await Promise.all(
      meshes.map(async (m) => {
        const melts = !!lifted(m);
        const name = (m.material as THREE.Material).name;
        const key = name + melts;
        if (!made.has(key)) made.set(key, this.material(name, part, z, info, lm, melts, lampMap));
        m.material = await made.get(key)!;
        m.matrixAutoUpdate = true;
        if (name === "glass") m.renderOrder = 5;
        if (this.opts.floor?.on[name]) this.floors.push(m);
      }),
    );
    const tops: THREE.Object3D[] = [];
    root.traverse((o) => o.name.startsWith("lift") && !(o.parent && lifted(o.parent)) && tops.push(o));
    // One that comes late stays out of sight until it is wanted.
    root.visible = !this.ready;
    this.scene.add(root);
    root.updateMatrixWorld(true);
    tops.forEach((o) => {
      o.userData.y = o.position.y;
      this.lifts.push(o);
    });
    this.parts.set(part, root);
  }

  /** Whether to fetch a surface's bumps. A phone has them only where they tell: each one is a picture more to wait for, and often a shader. */
  bumpy(name: string) {
    return !this.phone || !!this.opts.floor?.on[name] || !!this.opts.bumps?.includes(name);
  }
  /** One surface. `part` picks its light, so the same oak is a different material in each room. */
  async material(name: string, part: string, z: Zone, info: { max?: number; vertex?: number; lamp?: number }, lm: THREE.Texture | undefined, melts: boolean, lampMap?: THREE.Texture): Promise<THREE.Material> {
    const d = this.file.mats[name] ?? { color: [0.5, 0.5, 0.5], rough: 0.8, metal: 0 };
    if (name === "glass") return glassMaterial(this.flatSky, this.file.sky.max, this.skyGain, part.endsWith("_far"));
    if (d.emit) return new THREE.MeshBasicMaterial({ name, color: Array.isArray(d.emit) ? new THREE.Color(...(d.emit as [number, number, number])) : new THREE.Color(3.2, 3.05, 2.8) });
    const [map, nor, arm] = await Promise.all([d.map ? this.tex(d.map, true) : null, d.nor && this.bumpy(name) ? this.tex(d.nor, false) : null, d.arm ? this.tex(d.arm, false) : null]);
    const coat = this.phone ? undefined : this.opts.coat?.[name];
    const m = new (coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ name, color: new THREE.Color(...(d.color as [number, number, number])), roughness: d.rough, metalness: d.metal, map, normalMap: nor, roughnessMap: arm, metalnessMap: d.armK === "gb" ? arm : null, envMap: this.env });
    if (coat) Object.assign(m, { clearcoat: coat, clearcoatRoughness: 0.06 });
    // Lightmap steel would have no light of its own, so metals keep a little paint.
    if (d.metal > 0.9 && !arm) m.metalness = 0.85;
    if (lm) {
      m.lightMap = lm;
      m.lightMapIntensity = (info.max ?? 1) * Math.PI;
    }
    if (d.alpha === 1) Object.assign(m, { alphaTest: 0.45, side: THREE.DoubleSide, alphaToCoverage: true });
    if (d.alpha === 2) Object.assign(m, { transparent: true, depthWrite: false, opacity: d.opacity ?? 1, side: d.opacity ? THREE.DoubleSide : THREE.FrontSide });
    const lawn = name === "grass" ? this.opts.lawn : undefined;
    if (lawn) Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1 });
    const f = this.opts.floor?.on[name];
    const floor: Floor | undefined = f && this.mirror && { ...f, seen: this.mirror.seen, place: this.mirror.place, on: this.shown, level: this.level };
    baked(m, z, info.vertex ? (info.max ?? 1) : 0, { melts: melts && (this.opts.meltOf?.(part) ?? true), fade: lawn, lamp: info.lamp, lampMap, floor, worn: this.opts.worn && (this.opts.worn[name] ?? [0, 1]) });
    m.userData.zone = z;
    m.userData.lampMap = lampMap;
    const l = this.mats.get(name) ?? [];
    l.push(m);
    this.mats.set(name, l);
    return m;
  }

  /** Trees too far off to walk up to, as pictures that turn to face you. */
  async trees(list: { x: number; y: number; size: number; kind: number }[]) {
    const t = this.file.tree;
    if (!t) return;
    for (const kind of [0, 1]) {
      const mine = list.filter((q) => q.kind === kind);
      if (!mine.length) continue;
      const map = (await this.tex(`tree${kind}`, true)).clone();
      map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
      map.needsUpdate = true;
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("place", new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap((q) => [q.x, (this.opts.ground ?? 0) - 0.1 - t.base * q.size, -q.y, t.size * q.size])), 4));
      const m = new THREE.Mesh(g, treeMaterial(map, t.max, this.zone("out").gain, this.clear));
      m.frustumCulled = false;
      m.renderOrder = 2;
      this.scene.add(m);
      this.parts.set(`trees${kind}`, m);
    }
  }

  /** Grass beyond the lawn, out to where the sky picture takes over. `light` is what the sun and sky give open ground. */
  async field(surface: string, light: number, tile: number, fade: [number, number]) {
    const d = this.file.mats[surface];
    const m = new THREE.Mesh(new THREE.CircleGeometry(fade[1], 72), fieldMaterial(await this.tex(d.map!, true), d.color, light, tile, this.zone("out").gain, fade));
    m.rotation.x = -Math.PI / 2;
    m.position.copy(this.opts.middle).setY((this.opts.ground ?? 0) - 0.09);
    m.renderOrder = -5;
    this.scene.add(m);
    this.parts.set("field", m);
  }

  private probes = new Map<string, THREE.WebGLRenderTarget>();
  /** Takes a picture all round a spot, for the shiny things in that zone to reflect. */
  probe(name: string, pos: THREE.Vector3, lo: THREE.Vector3, hi: THREE.Vector3) {
    const z = this.zone(name);
    const shown = this.shown.value;
    this.shown.value = 0;
    const rt = new THREE.WebGLCubeRenderTarget(this.phone ? 128 : 256, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.05, 500, rt);
    cam.position.copy(pos);
    const g = z.gain.value;
    z.gain.value = 1;
    const sky = this.skyGain.value;
    this.setSky(0.8);
    cam.update(this.renderer, this.scene);
    z.gain.value = g;
    this.setSky(sky);
    this.shown.value = shown;
    const made = this.pmrem.fromCubemap(rt.texture);
    const env = made.texture;
    rt.dispose();
    this.probes.get(name)?.dispose();
    this.probes.set(name, made);
    this.moveProbe(name, pos, lo, hi);
    for (const l of this.mats.values()) for (const m of l) if (m.userData.zone === z) (m as THREE.MeshStandardMaterial).envMap = env;
  }

  /** Moves a room's picture along with the room, when nothing in it has changed. */
  moveProbe(name: string, pos: THREE.Vector3, lo: THREE.Vector3, hi: THREE.Vector3) {
    const z = this.zone(name);
    z.probe.value.copy(pos);
    z.lo.value.copy(lo);
    z.hi.value.copy(hi);
    z.boxed.value = 1;
  }

  private setSky(v: number) {
    this.skyGain.value = v;
    this.sky?.material.color.copy(day.value).multiplyScalar(v * this.file.sky.max);
  }

  // ---- moving about

  /** Flies through some points and lands standing on the last one. */
  flyTo(to: View, via: View[], secs: number, land: "stand" | "orbit", done?: () => void) {
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const from = this.camera.position.clone();
    const reach = this.mode === "orbit" ? from.distanceTo(this.orbit.target) : 4;
    const all = [{ pos: from, look: from.clone().addScaledVector(dir, reach) }, ...via, to];
    this.mode = "fly";
    this.flight = {
      out: land === "orbit",
      pos: new THREE.CatmullRomCurve3(all.map((v) => v.pos), false, "centripetal"),
      look: new THREE.CatmullRomCurve3(all.map((v) => v.look), false, "centripetal"),
      fov: [this.camera.fov, land === "orbit" ? this.orbitFov() : this.fovFor(to.fov ?? 62)],
      t: 0,
      secs: this.still ? 0.01 : secs,
      done: () => {
        this.mode = land;
        if (land === "stand") this.stand(to);
        else {
          const o = this.orbit;
          const v = to.pos.clone().sub(to.look);
          o.target.copy(to.look);
          o.ttarget.copy(to.look);
          o.dist = o.tdist = v.length();
          o.az = o.taz = Math.atan2(v.x, v.z);
          o.el = o.tel = Math.asin(v.y / v.length());
        }
        this.opts.onMode?.();
        done?.();
      },
    };
    this.wake();
  }
  rail?: Rail;
  /** Away from the rail, for having walked or looked about. Walking on along it brings you back. */
  private off = { pos: new THREE.Vector3(), yaw: 0, tyaw: 0, pitch: 0, fov: 0 };
  /** Gets on a rail wherever it is, from wherever you are. */
  board(rail: Rail) {
    if (this.mode === "rail" && this.rail === rail) return;
    this.rail = rail;
    this.flight = undefined;
    const p = rail.pose();
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.atan2(-d.x, -d.z) - p[3];
    this.off.pos.copy(this.camera.position).sub(new THREE.Vector3(p[0], p[1], p[2]));
    this.off.yaw = this.off.tyaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    this.off.pitch = Math.asin(d.y) - p[4];
    this.off.fov = this.camera.fov - this.railFov(p);
    this.mode = "rail";
    this.wake();
  }
  /** Puts you on a rail without the journey. */
  place(rail: Rail) {
    this.mode = "stand";
    this.board(rail);
    this.off.pos.set(0, 0, 0);
    this.off.yaw = this.off.tyaw = this.off.pitch = this.off.fov = 0;
  }
  private railFov(p: Pose) {
    return THREE.MathUtils.lerp(this.fovFor(p[5]), this.orbitFov(), p[6]);
  }
  private ride(dt: number) {
    const rail = this.rail!;
    const o = this.off;
    const was = rail.s;
    if (this.still) dt = 5;
    const going = rail.step(dt);
    const back = Math.exp(-Math.abs(rail.s - was) * 0.45);
    o.pos.multiplyScalar(back);
    o.tyaw *= back;
    o.yaw = (o.yaw + (o.tyaw - o.yaw) * (1 - Math.exp(-dt * 16))) * back;
    o.pitch *= back;
    o.fov *= back;
    const p = rail.pose();
    this.camera.position.set(p[0], p[1], p[2]).add(o.pos);
    const [yaw, pitch] = [p[3] + o.yaw, p[4] + o.pitch];
    this.camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ"));
    this.camera.fov = this.railFov(p) + o.fov;
    this.camera.updateProjectionMatrix();
    if (going || Math.abs(o.tyaw - o.yaw) > 1e-4) return;
    // At rest: look about freely, or round the outside at either end.
    const part = this.opts.orbitAt?.(rail.s);
    const end = p[6] > 0.5 && (part || rail.s < 0.01 || rail.s > rail.length - 0.01);
    if (end) {
      const q = this.orbit;
      q.target.copy(this.opts.orbit.target);
      // Part way along, corners are rounded off, so it turns round what is really in the middle of the picture.
      if (part) q.target.copy(this.camera.position).addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), this.camera.position.distanceTo(this.opts.orbit.target));
      q.ttarget.copy(q.target);
      const v = this.camera.position.clone().sub(q.target);
      q.dist = q.tdist = v.length();
      q.az = q.taz = Math.atan2(v.x, v.z);
      q.el = q.tel = Math.asin(v.y / v.length());
      this.mode = "orbit";
    } else {
      const h = this.head;
      h.yaw = h.tyaw = yaw;
      h.pitch = h.tpitch = pitch;
      h.pos.copy(this.camera.position);
      h.tpos.copy(h.pos);
      h.fov = this.lens(this.camera.fov);
      this.mode = "stand";
    }
    this.opts.onMode?.();
  }
  /** The field of view that `fovFor` turns into this one. */
  private lens(f: number) {
    const k = this.fovFor(1);
    return f / k;
  }
  /** Looks about slowly, for when nobody is steering. */
  drift(dt: number) {
    if (this.mode === "orbit") this.orbit.taz += dt * 0.05;
    else if (this.mode === "stand") this.head.tyaw += dt * 0.035;
    this.wake();
  }
  /** Puts the camera round the outside at once, for an opening that steers it. `dist` is for a wide screen, `y` where it looks. */
  pose(az: number, el: number, dist: number, y: number) {
    if (this.mode !== "orbit") return;
    const o = this.orbit;
    const d = this.fitDist(dist);
    Object.assign(o, { az, taz: az, el, tel: el, dist: d, tdist: d });
    o.target.y = o.ttarget.y = y;
    this.placeOrbit();
    this.camera.updateMatrixWorld();
  }
  /** Round the outside by hand. */
  spin(by: number) {
    if (this.mode !== "orbit") return;
    this.touched = true;
    this.orbit.taz += by;
    this.wake();
  }
  /** A tall phone screen needs a wider view, or a room looks like a corridor. */
  fovFor(f: number) {
    const a = this.camera.aspect;
    return a >= 1.2 ? f : Math.min(84, f * (1 + 0.32 * Math.min(1, (1.2 - a) / 0.75)));
  }
  private stand(v: View) {
    const h = this.head;
    const d = v.look.clone().sub(v.pos).normalize();
    h.yaw = h.tyaw = Math.atan2(-d.x, -d.z);
    h.pitch = h.tpitch = Math.asin(d.y);
    h.pos.copy(v.pos);
    h.tpos.copy(v.pos);
    h.fov = v.fov ?? 62;
  }
  /** Carries whoever is standing in a room up or down with it, as a lift would. */
  lift(by: number) {
    this.head.pos.y += by;
    this.head.tpos.y += by;
    this.wake();
  }
  /** Carries whoever is standing somewhere along with it, turning them as it goes, as a crane does its cab. */
  carry(by: THREE.Vector3, yaw: number) {
    const h = this.head;
    h.pos.add(by);
    h.tpos.add(by);
    h.yaw += yaw;
    h.tyaw += yaw;
    this.wake();
  }
  /** Walks in a straight line, still looking the way you were. */
  walkTo(p: THREE.Vector3) {
    if (this.mode !== "stand") return;
    this.head.tpos.copy(p);
    if (this.still) this.head.pos.copy(p);
    this.wake();
  }
  /** One step under way, for as long as a key is held. */
  walkBy(x: number, z: number) {
    if (this.mode !== "stand") return;
    this.head.pos.x += x;
    this.head.pos.z += z;
    this.head.tpos.copy(this.head.pos);
    this.wake();
  }
  get standing() {
    return this.head.tpos;
  }
  get facing() {
    return this.head.tyaw;
  }
  turn(yaw: number, pitch = 0) {
    this.head.tyaw += yaw;
    this.head.tpitch = THREE.MathUtils.clamp(this.head.tpitch + pitch, -1.2, 1.2);
    this.wake();
  }
  orbitView(): View {
    const o = this.opts.orbit;
    const d = this.fitDist(o.dist);
    return { look: o.target.clone(), pos: new THREE.Vector3(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(d).add(o.target), fov: this.orbitFov() };
  }
  private fitDist(d: number) {
    const a = this.camera.aspect;
    const o = this.opts.orbit;
    const back = a < 1.3 ? Math.max(1, Math.min(2.1, Math.pow(1.3 / a, 0.72)) * (Math.tan(0.349) / Math.tan(THREE.MathUtils.degToRad(this.orbitFov() / 2)))) : 1;
    return Math.min(d * back, o.far ?? Infinity);
  }
  private orbitFov() {
    const t = this.opts.orbit.tall;
    return t ? THREE.MathUtils.lerp(t, 40, THREE.MathUtils.smoothstep(this.camera.aspect, 0.5, 1.3)) : 40;
  }

  /** Where a point is on the screen, in CSS pixels, or null when it is behind you. */
  toScreen(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * this.host.clientWidth, y: ((1 - v.y) / 2) * this.host.clientHeight };
  }

  private input() {
    const el = this.renderer.domElement;
    const o = { signal: this.gone.signal };
    const down = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    let when = 0;
    /** A finger is either pulling the view along or looking about, whichever it set off doing. */
    let pull: boolean | null = null;
    let from = { x: 0, y: 0 };
    const drop = () => {
      if (pull) this.opts.onPull!(null);
      pull = null;
    };
    const ray = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const c = new THREE.Raycaster();
      c.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
      return c.ray;
    };
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.touched = true;
      this.opts.onTouch?.();
      if (down.size === 1) ((moved = 0), (when = e.timeStamp), (from = { x: e.clientX, y: e.clientY }), (pull = this.opts.onPull && e.pointerType !== "mouse" ? null : false));
      if (down.size === 2) (drop(), (pull = false), (pinch = 0));
    }, o);
    el.addEventListener("pointermove", (e) => {
      const p = down.get(e.pointerId);
      if (!p) {
        if (e.pointerType === "mouse") this.opts.onHover?.(ray(e));
        return;
      }
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (down.size === 2) {
        const [a, b] = [...down.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom(pinch / d);
        pinch = d;
        return;
      }
      if (pull === null) {
        const [x, y] = [Math.abs(e.clientX - from.x), Math.abs(e.clientY - from.y)];
        if (Math.max(x, y) < 8) return;
        // A thumb swings as it swipes, so it has to be clearly sideways to count as looking about.
        pull = y > x * 0.7;
        if (pull) return;
      }
      if (pull) return this.opts.onPull!(-dy / this.host.clientHeight);
      // Up and down is for walking, so a finger that is looking about only looks round.
      const tilt = this.opts.onPull && e.pointerType !== "mouse" ? 0 : dy;
      if (this.mode === "orbit") {
        this.orbit.taz -= dx * 0.005;
        this.orbit.tel = THREE.MathUtils.clamp(this.orbit.tel + tilt * 0.004, this.lowest(this.orbit.taz), this.opts.orbit.high ?? 1.35);
      } else if (this.mode === "stand") {
        const k = ((this.camera.fov * Math.PI) / 180 / this.host.clientHeight) * 1.05;
        this.turn(dx * k, tilt * k);
      } else if (this.mode === "rail") this.off.tyaw += ((dx * this.camera.fov * Math.PI) / 180 / this.host.clientHeight) * 1.05;
      this.wake();
    }, o);
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return;
      drop();
      if (e.type === "pointerup" && !down.size && moved < 9 && e.timeStamp - when < 500) this.opts.onTap?.(ray(e));
    };
    el.addEventListener("pointerup", up, o);
    el.addEventListener("pointercancel", up, o);
    el.addEventListener("pointerleave", () => this.opts.onHover?.(null), o);
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.touched = true;
      this.opts.onTouch?.();
      if (this.opts.onWheel && !e.ctrlKey) return this.opts.onWheel(e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1));
      this.zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -80, 80) * 0.0016));
    }, { ...o, passive: false });
    document.addEventListener("visibilitychange", () => (this.ticker.stop(), this.wake()), o);
  }
  private zoom(k: number) {
    if (this.mode === "orbit") this.orbit.tdist = THREE.MathUtils.clamp(this.orbit.tdist * k, this.opts.orbit.min, this.fitDist(this.opts.orbit.max));
    else if (this.mode === "stand") this.head.fov = THREE.MathUtils.clamp(this.head.fov * k, 26, 74);
    this.wake();
  }

  private size() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (!this.touched && this.mode === "orbit") this.orbit.dist = this.orbit.tdist = this.fitDist(this.opts.orbit.dist);
    this.offset(w, h);
    this.camera.updateProjectionMatrix();
    this.wake();
  }
  /** How much of `shift` is on: all of it from outside, none when standing in a room. */
  private slide = 0;
  /** How much of `shift` to use from outside. Less when the controls are tucked away. */
  aside = 1;
  private offset(w: number, h: number) {
    const [x, y] = this.opts.shift(this.camera.aspect);
    this.camera.setViewOffset(w, h, -x * this.slide * w, -y * this.slide * h, w, h);
  }
  private lowest(az: number) {
    const low = this.opts.orbit.low ?? 0.1;
    return typeof low === "number" ? low : low(az);
  }
  private placeOrbit() {
    const o = this.orbit;
    this.camera.position.set(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(o.target);
    this.camera.lookAt(o.target);
  }

  wake() {
    this.ticker.wake();
  }
  private ticker = new Ticker(
    (seconds) => {
      const more = this.step(Math.min(0.05, Math.max(0.001, seconds)));
      // Struggling for a while: draw fewer dots rather than fewer frames. Below one and a half dots it takes worse than 30 a
      // second, which is all a phone saving its battery gives.
      this.slow = seconds > (this.ratio > 1.5 ? 0.028 : 0.037) && seconds < 0.3 ? this.slow + 1 : Math.max(0, this.slow - 2);
      // On a phone, whose dots are three to a point, one to a point looks like a picture blown up.
      const least = devicePixelRatio > 2.5 ? (this.opts.least ?? 1) : 1;
      if (this.slow > 24) {
        // What the floors show goes before the picture gets soft, and the glow goes last.
        if (this.ratio > Math.max(1.5, least) || (this.ratio > least && !this.mirror)) {
          this.ratio = Math.max(least, this.ratio - 0.25);
          this.size();
        } else if (this.mirror) this.dull();
        else if (this.develop) this.develop.on = false;
        this.slow = 0;
      }
      this.render();
      return more;
    },
    () => this.ready && !this.gone.signal.aborted && !document.hidden,
  );
  render() {
    this.opts.onDraw?.();
    this.reflect();
    this.renderer.render(this.scene, this.camera);
    this.develop?.draw(this.renderer);
  }
  private reflect() {
    // The floors stay out of it: a picture can't be drawn from itself.
    if (this.mirror && this.shown.value > 0) this.mirror.look(this.renderer, this.scene, this.camera, this.level.value, [...this.floors, ...(this.opts.floor!.hide?.() ?? [])], 0.03);
  }
  /** What the floors show comes and goes over most of a second. All at once, the floor looks as if it had only just loaded. */
  private polish(dt: number) {
    if (!this.mirror) return false;
    const y = this.dulled ? null : this.opts.floor!.at();
    const s = this.shown;
    // On to another storey: out here, then in there.
    const on = y !== null && (s.value === 0 || Math.abs(y - this.level.value) < 1.5);
    if (on) this.level.value = y;
    const to = on ? 1 : 0;
    s.value = this.still ? to : THREE.MathUtils.clamp(s.value + Math.sign(to - s.value) * (dt / 0.9), 0, 1);
    if (this.dulled && s.value === 0) this.mirror = undefined;
    return s.value !== to || (y !== null && !on);
  }
  /** Plain floors from here on. */
  private dull() {
    this.dulled = true;
  }
  private dulled = false;

  /** Moves everything on. True while there is more to come. */
  step(dt: number) {
    let busy = this.polish(dt);
    const k = (r: number) => 1 - Math.exp(-dt * r);
    const near = (a: number, b: number, e: number) => Math.abs(a - b) > e;
    for (const [n, v] of this.gains) {
      const g = n === "sky" ? this.skyGain : this.zone(n).gain;
      if (near(g.value, v, 0.002)) ((g.value += (v - g.value) * k(2.6)), (busy = true));
      if (n === "sky") this.setSky(g.value);
    }
    for (const [n, v] of this.lampTo) {
      const g = this.zone(n).lamp;
      if (near(g.value, v, 0.002)) ((g.value += (v - g.value) * k(3)), (busy = true));
    }
    if (near(this.dusk, this.duskTo, 0.0005)) {
      this.dusk = this.still ? this.duskTo : THREE.MathUtils.clamp(this.dusk + Math.sign(this.duskTo - this.dusk) * (dt / 1.6), 0, 1);
      this.light();
      busy = true;
    }
    if (near(this.roof, this.roofTo, 0.0001)) {
      const gap = this.roofTo - this.roof;
      const d = Math.sign(gap) * Math.min(Math.abs(gap), this.still ? 1 : dt / this.roofSecs);
      this.roof = THREE.MathUtils.clamp(this.roof + d, 0, 1);
      const e = ease(this.roof);
      melt.value = 1 - THREE.MathUtils.smoothstep(e, 0.35, 0.95);
      for (const o of this.lifts) {
        o.position.y = o.userData.y + e * this.roofRise;
        o.visible = melt.value > 0.001;
      }
      busy = true;
    }
    if (this.mode === "fly" && this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.secs);
      const e = ease(f.t);
      f.pos.getPoint(e, this.camera.position);
      this.camera.lookAt(f.look.getPoint(Math.min(1, e * 1.06)));
      this.camera.fov = f.fov[0] + (f.fov[1] - f.fov[0]) * e;
      this.camera.updateProjectionMatrix();
      busy = true;
      if (f.t >= 1) {
        this.flight = undefined;
        f.done?.();
      }
    } else if (this.mode === "rail" && this.rail) {
      this.ride(dt);
      busy = true;
    } else if (this.mode === "orbit") {
      const o = this.orbit;
      if (!this.touched && !this.still) o.taz += dt * 0.035;
      if (typeof this.opts.orbit.low === "function") o.tel = Math.max(o.tel, this.lowest(o.taz));
      if (near(o.az, o.taz, 1e-4) || near(o.el, o.tel, 1e-4) || near(o.dist, o.tdist, 0.01)) busy = true;
      o.az += (o.taz - o.az) * k(9);
      o.el += (o.tel - o.el) * k(9);
      o.dist += (o.tdist - o.dist) * k(7);
      const fov = this.orbitFov();
      if (this.camera.fov !== fov) ((this.camera.fov = fov), this.camera.updateProjectionMatrix());
      this.placeOrbit();
    } else if (this.mode === "stand") {
      const h = this.head;
      const fov = this.fovFor(h.fov);
      if (near(h.yaw, h.tyaw, 1e-4) || near(h.pitch, h.tpitch, 1e-4) || h.pos.distanceTo(h.tpos) > 0.002 || near(this.camera.fov, fov, 0.02)) busy = true;
      h.yaw += (h.tyaw - h.yaw) * k(16);
      h.pitch += (h.tpitch - h.pitch) * k(16);
      const gap = h.tpos.clone().sub(h.pos);
      const far = gap.length();
      if (far > 0.001) h.pos.addScaledVector(gap, Math.min(1, Math.min(far * k(4.5), dt * 4.2) / far));
      this.camera.position.copy(h.pos);
      this.camera.quaternion.setFromEuler(new THREE.Euler(h.pitch, h.yaw, 0, "YXZ"));
      this.camera.fov += (fov - this.camera.fov) * k(10);
      this.camera.updateProjectionMatrix();
    }
    const c = this.clear.value;
    const outside = this.mode === "orbit" || this.flight?.out || (this.mode === "rail" && this.rail!.pose()[6] > 0.5);
    const clear = outside ? 1 : 0;
    // All the way there: a tree not quite gone leaves specks over the building.
    if (near(c.y, clear, 0.004)) ((c.y += (clear - c.y) * k(3)), (busy = true));
    else c.y = clear;
    c.set(this.opts.orbit.target.x, c.y, this.opts.orbit.target.z, this.opts.wide);
    // Far off, a nearer cut-off only wastes depth and makes flat things flicker.
    const cut = this.opts.reach ? this.opts.reach.near() : this.camera.position.y > 6 ? 0.8 : 0.05;
    if (this.camera.near !== cut) ((this.camera.near = cut), this.camera.updateProjectionMatrix());
    const to = outside ? this.aside : 0;
    if (near(this.slide, to, 0.004)) {
      this.slide += (to - this.slide) * k(3);
      const w = this.host.clientWidth;
      const h = this.host.clientHeight;
      this.offset(w, h);
      busy = true;
    }
    this.camera.updateMatrixWorld();
    this.opts.onFrame?.(dt);
    return busy;
  }

  dispose() {
    this.gone.abort();
    this.ticker.stop();
    this.resize.disconnect();
    // Full copies that aren't in the scene at the moment.
    for (const f of this.fulls.values()) void f.then((o) => o.traverse((q) => (q as THREE.Mesh).isMesh && (q as THREE.Mesh).geometry.dispose()), () => {});
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
      }
    });
    for (const t of this.texes.values()) void t.then((x) => x.dispose(), () => {});
    this.pmrem.dispose();
    this.develop?.dispose();
    this.mirrors?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function lifted(o: THREE.Object3D | null): THREE.Object3D | null {
  for (; o; o = o.parent) if (o.name.startsWith("lift")) return o;
  return null;
}
