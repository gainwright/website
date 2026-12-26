import * as THREE from "three";
import { Rail, type Key } from "@/lib/live3d/rail";
import { Stage, at, type View } from "@/lib/live3d/stage";
import { DONE, building, trees, type Marks } from "./building";
import { HOMES, STOREY, home, levelY } from "./homes";
import { fireMesh, mirrorMaterial, paneMaterial, poolMesh, rainMesh, type Mirrored } from "./own";
import { BATH, EAST, SOUTH, WEST, inBath, inRoom, inSuite, onTerrace } from "./plan";
import { PLACES } from "./places";
import { SECS, frame, poured, says } from "./rise";
import { inside, route, stroll, type Solid } from "./route";
import { Site } from "./site";
import { Water, world, type Shared } from "./world";

const BASE = "/scenes/tower/";
const EYE = 1.6;
const SWIPE = 9;
const WHEEL = 0.018;
/** Metres a second on foot, and with Shift held. */
const PACE = 2.5;
const RUN = 4.4;
type File = { SOLID: Solid[] };
type Tell = { onStop: (i: number) => void; onLevel: (level: number) => void; onOver: (level: number | null) => void; onPlay: (on: boolean) => void; onTouch: () => void; onMoving: (on: boolean) => void; /** The tower going up: how many floors, and what to say. Null once it is up. */ onRise: (now: { floors: number; says: string } | null) => void };

export const STOPS = ["The tower", ...PLACES.map((p) => p.name), "From the water"];
/** Rooms you can see from each place, with a spot on the floor to mark them by. */
const DOORS: Record<string, [string, number, number][]> = {
  Terrace: [["Living room", -5.6, -5.9], ["Poolside", -11.6, 5.6]],
  "Living room": [["Dining room", 3.0, -4.6], ["Terrace", -9.6, -6.0], ["Bedroom", -7.3, 0.4]],
  "Dining room": [["Living room", 0.2, -2.0], ["Kitchen", 9.4, -5.6]],
  Kitchen: [["Dining room", 7.2, -8.2]],
  Bedroom: [["Bathroom", 0.1, 7.9], ["Living room", -7.3, -1.2], ["Poolside", -9.7, 6.4]],
  Bathroom: [["Bedroom", -1.4, 7.9]],
  Poolside: [["Bedroom", -7.2, 5.4], ["Terrace", -10.4, -5.2]],
};
const mirrored = (): Mirrored => ({ cube: { value: null }, at: { value: new THREE.Vector3() }, lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, inside: { value: 0 } });
export type Mark = { name: string; pos: THREE.Vector3 };

export class Tower {
  readonly stage: Stage;
  level = HOMES;
  /** Where the home is, in levels. It passes through the ones between when it moves. */
  private now = HOMES;
  private u!: Shared;
  private marks: Marks = { own: { value: HOMES }, pick: { value: 0 }, bright: { value: 0 }, rise: { value: DONE }, lights: { value: DONE }, site: { value: 0 } };
  /** What the glass in the big room and the bathroom reflects. */
  private room = mirrored();
  private bath = mirrored();
  private cubes = new Map<Mirrored, THREE.WebGLCubeRenderTarget>();
  private water!: Water;
  private own = new THREE.Group();
  private ring: THREE.Mesh;
  private at = 0;
  private over: number | null = null;

  constructor(
    host: HTMLElement,
    private tell: Tell,
  ) {
    this.stage = new Stage(host, {
      base: BASE,
      zoneOf: (p) => (/^(suite|bed)/.test(p) ? "suite" : /^bath/.test(p) ? "bath" : /^terrace/.test(p) ? "out" : "in"),
      sun: at(-0.86, -0.44, 0.35),
      middle: at(0, 0, 0),
      skyRadius: 100,
      bare: true,
      ground: 5.4,
      least: 1.25,
      reach: { far: 9500, near: () => (this.stage.mode === "stand" || this.near < 45 ? 0.12 : 1.5) },
      wide: 20,
      film: { glow: 0.45, from: 0.94, darks: new THREE.Vector3(0, 0.004, 0.016), lights: new THREE.Vector3(0.02, 0.006, -0.012), punch: 0.1, edge: 0.12 },
      coat: { green_m: 0.9, china: 0.6, inky: 0.8, cream_c: 0.5, walnut_d: 0.3 },
      // It has just rained up here: the terrace holds the light from the rooms.
      floor: { on: { floor: { gloss: 0.5, blur: 2.6 }, bathf: { gloss: 0.42, blur: 2.4 }, deckstone: { gloss: 0.4, blur: 2.2, wet: { value: 0.8 } } }, at: () => (this.stage.mode !== "orbit" && this.near < 60 ? levelY(this.now) : null) },
      shift: (a) => (a > 1.1 ? [0.06, 0] : [0, -0.125]),
      orbit: { target: at(0, 0, 74), dist: 262, min: 90, max: 420, far: 520, az: -0.80, el: 0.13, low: 0.02, high: 0.9 },
      onTap: (r) => this.tap(r),
      onHover: (r) => this.hover(r),
      onFrame: (dt) => this.frame(dt),
      onDraw: () => this.water?.look(this.stage.renderer, this.stage.scene, this.stage.camera, this.hidden()),
      onPull: (share) => this.pull(share),
      onWheel: (px) => this.wheel(px),
      onTouch: () => ((this.idle = 0), this.play(false), this.tell.onTouch()),
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.205, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 7;
    this.stage.scene.add(this.ring);
  }
  private get file() {
    return this.stage.file as unknown as File;
  }
  /** How far the camera is from the building. */
  private get near() {
    const p = this.stage.camera.position;
    return Math.hypot(Math.max(0, Math.abs(p.x) - 17), Math.max(0, Math.abs(p.z) - 11.5));
  }
  /** What the water doesn't show: things you couldn't make out in it. */
  private hidden() {
    return [this.own, this.ring, ...this.homeParts(), ...(this.site ? [this.site.unseen] : [])];
  }
  private homeParts() {
    return [...this.stage.parts.values()];
  }

  async start(onProgress: (s: number) => void) {
    const s = this.stage;
    await s.start((p) => onProgress(p * 0.8));
    const flat = s.flatSky;
    // Drawn straight from its angles, so it is read the right way up, and softly where it is far off.
    const sky = flat.clone();
    sky.mapping = THREE.UVMapping;
    sky.wrapS = THREE.RepeatWrapping;
    sky.generateMipmaps = true;
    sky.minFilter = THREE.LinearMipmapLinearFilter;
    sky.needsUpdate = true;
    const [mud, gravel, concrete] = await Promise.all(["site_mud", "site_gravel", "site_concrete"].map((n) => s.tex(n, false)));
    // Seen from low down, or the far side of the quay would smear.
    for (const t of [mud, gravel, concrete]) t.anisotropy = 8;
    this.u = { sky: { value: sky }, skyTop: { value: s.file.sky.max }, time: { value: 0 }, mud: { value: mud }, gravel: { value: gravel }, concrete: { value: concrete } };
    const b = building(this.u, this.marks, s.phone);
    const w = world(this.u, s.phone);
    this.glow = b.glow;
    this.site = new Site(this.u, this.marks, s.renderer);
    this.water = new Water(this.u, s.phone ? 0.4 : 0.5);
    s.scene.add(w.group, b.group, this.water.mesh, this.site.group);
    await s.trees(trees());
    for (const k of [0, 1]) {
      const t = s.parts.get(`trees${k}`) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
      t.material.uniforms.day = { value: new THREE.Color(0.2, 0.22, 0.27) };
      // Too low to hide the tower, so they don't fade out of the way, which looks like a cloud of dots.
      t.material.uniforms.clear = { value: new THREE.Vector4() };
      s.parts.delete(`trees${k}`);
      const place = t.geometry.getAttribute("place") as THREE.InstancedBufferAttribute;
      this.wood.push({ place, full: Float32Array.from(place.array) });
    }
    this.own.add(poolMesh(this.u), fireMesh(this.u, s.phone), rainMesh(this.u, BATH.shower));
    s.scene.add(this.own);
    for (const [part, m] of [["glass_home", paneMaterial(this.u, this.room)], ["glass_bath", paneMaterial(this.u, this.bath)], ["glass_mirror", mirrorMaterial(this.bath)]] as const)
      s.parts.get(part)!.traverse((o) => {
        const q = o as THREE.Mesh;
        if (q.isMesh) ((q.material = m), (q.renderOrder = part === "glass_mirror" ? 0 : 5));
      });
    // The clear side of the pool that faces the water is drawn with the others on the tower.
    // Eyes get used to lamplight, so it looks less orange than it is.
    for (const l of s.mats.values()) for (const m of l as THREE.MeshStandardMaterial[]) if (m.color) m.color.multiply(new THREE.Color(0.97, 1.0, 1.32));
    // Pale oak underfoot, so the rooms are light from the floor up.
    for (const m of (s.mats.get("floor") ?? []) as THREE.MeshStandardMaterial[]) m.color.multiplyScalar(1.7);
    for (const [z, v] of [["in", 3.7], ["suite", 4.4], ["bath", 3.4], ["out", 1.9]] as const) s.gain(z, v, true);
    this.put();
    await s.warm((p) => onProgress(0.8 + 0.18 * p));
    this.site!.group.visible = false;
    this.probe();
    this.marks.pick.value = this.level;
    onProgress(1);
    if (!s.still) this.build();
    s.go();
  }

  // ---- the opening

  private site?: Site;
  private glow?: THREE.Object3D;
  private wood: { place: THREE.InstancedBufferAttribute; full: Float32Array }[] = [];
  /** Seconds into the tower going up, or null when it is up. */
  private clock: number | null = null;
  private hurry = false;
  private told = "";
  get rising() {
    return this.clock !== null;
  }
  /** Takes the tower down to an empty quay and builds it again. */
  build() {
    const s = this.stage;
    if (s.mode !== "orbit" || this.rising || !this.site) return;
    this.play(false);
    this.hoverAt(null);
    this.held.clear();
    this.rail = this.trip = undefined;
    this.clock = 0;
    this.hurry = false;
    this.told = "";
    this.marks.bright.value = 0;
    this.raise(0);
    s.wake();
  }
  /** On to the end, quickly rather than all at once. */
  skip() {
    this.hurry = true;
    this.stage.wake();
  }
  private raise(dt: number) {
    if (this.clock === null || !this.site) return;
    const s = this.stage;
    this.clock = Math.max(0, this.clock + dt * (this.hurry ? 7 : 1));
    const t = this.clock;
    const over = t >= SECS;
    const o = s.opts.orbit;
    const f = frame(t, { az: o.az, el: o.el, dist: o.dist, y: o.target.y });
    s.pose(f.view.az, f.view.el, f.view.dist, f.view.y);
    const m = this.marks;
    m.rise.value = over ? DONE : f.rise;
    m.lights.value = over ? DONE : f.lights;
    m.site.value = f.site;
    // The home that was lit in Blender takes its place once the lights around it are on.
    const home = f.lights > HOMES + 2;
    for (const p of [...this.homeParts(), this.own]) p.visible = home;
    m.own.value = home ? this.now : -9;
    this.glow!.visible = f.lights > 1;
    for (const { place, full } of this.wood) {
      const grown = 1 - f.site;
      const ground = (s.opts.ground ?? 0) - 0.1;
      for (let i = 0; i < full.length; i += 4) (place.array[i + 1] = ground + (full[i + 1] - ground) * grown, place.array[i + 3] = full[i + 3] * grown);
      place.needsUpdate = true;
    }
    this.site.group.visible = !over;
    if (!over) this.site.set(f, s.camera);
    const now = { floors: poured(f.rise), says: says(t) };
    const key = over ? "over" : now.floors + now.says;
    if (key !== this.told) ((this.told = key), this.tell.onRise(over ? null : now));
    if (over) this.clock = null;
    s.wake();
  }

  dispose() {
    this.site?.dispose();
    this.water?.dispose();
    for (const c of this.cubes.values()) c.dispose();
    this.stage.dispose();
  }

  /** Sets the home into the tower at its height. */
  private put() {
    const y = levelY(this.now);
    for (const o of [...this.homeParts(), this.own]) o.position.y = y;
    this.marks.own.value = this.now;
    this.room.at.value.copy(at(2.5, -5, y + 1.7));
    this.room.lo.value.copy(at(WEST, 0, y));
    this.room.hi.value.copy(at(EAST, SOUTH, y + 3));
    this.bath.at.value.copy(at(2.6, 6.6, y + 1.55));
    this.bath.lo.value.copy(at(BATH.x0, BATH.y1, y));
    this.bath.hi.value.copy(at(BATH.x1, BATH.y0, y + 3));
  }
  /** New pictures of the rooms, for the glass and the brass to reflect. */
  private probe() {
    const s = this.stage;
    const y = levelY(this.now);
    const glass = ["glass_home", "glass_bath", "glass_mirror"].map((n) => s.parts.get(n)!);
    for (const g of glass) g.visible = false;
    // The bathroom looks the same from every floor, so its pictures are taken once and go up and down with it.
    const once = this.cubes.has(this.bath);
    for (const r of once ? [this.room] : [this.room, this.bath]) {
      const cube = this.cubes.get(r) ?? new THREE.WebGLCubeRenderTarget(s.phone ? 384 : 768, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      this.cubes.set(r, cube);
      const cam = new THREE.CubeCamera(0.05, 60, cube);
      cam.position.copy(r.at.value);
      cam.update(s.renderer, s.scene);
      r.cube.value = cube.texture;
    }
    s.probe("in", at(2.5, -5, y + 1.5), at(WEST, 0, y), at(EAST, SOUTH, y + 3));
    s.probe("suite", at(-5, 4.6, y + 1.5), at(WEST, 9.95, y), at(-0.6, 0.25, y + 3));
    s[once ? "moveProbe" : "probe"]("bath", at(2.6, 6.6, y + 1.55), at(BATH.x0, BATH.y1, y), at(BATH.x1, BATH.y0, y + 3));
    for (const g of glass) g.visible = true;
    s.wake();
  }

  // ---- choosing a home

  /** Picks a level. From outside it lights up; from inside the room rides there, with you in it. */
  pick(level: number) {
    if (this.rising) return;
    const l = THREE.MathUtils.clamp(Math.round(level), 1, HOMES);
    if (l === this.level) return;
    this.play(false);
    const s = this.stage;
    if (s.mode === "rail") s.rail?.set(s.rail.s);
    this.level = l;
    this.marks.pick.value = l;
    this.tell.onLevel(l);
    if (this.outside) {
      this.now = l;
      this.put();
      this.stale = true;
      this.rail = this.trip = undefined;
    } else this.riding = true;
    s.wake();
  }
  private stale = false;
  private riding = false;
  private speed = 0;
  private get outside() {
    return this.stage.mode === "orbit" || this.near > 6;
  }
  private ride(dt: number) {
    if (!this.riding) return;
    const s = this.stage;
    if (s.mode === "fly") return;
    if (s.mode === "rail") {
      // Off the walk and on to your feet, then up.
      s.rail?.set(s.rail.s);
      s.wake();
      return;
    }
    const gap = this.level - this.now;
    const was = this.now;
    if (s.still || Math.abs(gap) < 0.002) this.now = this.level;
    else {
      const want = Math.sign(gap) * Math.min(7, Math.sqrt(2 * 5 * Math.abs(gap)));
      this.speed += THREE.MathUtils.clamp(want - this.speed, -9 * dt, 7 * dt);
      const by = this.speed * dt;
      this.now = Math.abs(by) >= Math.abs(gap) ? this.level : this.now + by;
    }
    s.lift((this.now - was) * STOREY);
    this.put();
    if (this.now === this.level) {
      this.riding = false;
      this.speed = 0;
      this.arrive(true);
      this.rail = undefined;
      this.probe();
    }
    s.wake();
  }

  // ---- the walk

  private rail?: Rail;
  private view(p: (typeof PLACES)[number]): View {
    const y = levelY(this.now);
    return { pos: at(p.pos[0], p.pos[1], y + (p.pos[2] ?? EYE)), look: at(p.look[0], p.look[1], y + p.look[2]), fov: p.fov };
  }
  private lay() {
    const s = this.stage;
    const y = levelY(this.now);
    const home = s.orbitView();
    const here = s.mode === "orbit" ? s.camera.position.clone() : null;
    const fromEnd = this.at === STOPS.length - 1;
    // The flight in is hundreds of metres, and more on a phone. It should still only take a few swipes.
    const FAR = 3.4 / Math.max(60, (here ?? home.pos).distanceTo(at(-62, -24, y + 13)));
    const out = (pos: THREE.Vector3, look = home.look, pace = FAR): Key => ({ pos, look, fov: 40, out: true, pace });
    const last = home.pos.clone();
    last.applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.75);
    last.y = 26;
    const first = here && !fromEnd ? here : home.pos;
    const end = here && fromEnd ? here : last;
    // Round the tower to its west side, never through it.
    const round = (from: THREE.Vector3, to: number) => {
      const az = Math.atan2(from.x, from.z);
      const turn = Math.atan2(Math.sin(to - az), Math.cos(to - az));
      const n = Math.max(0, Math.ceil(Math.abs(turn) / 0.5) - 1);
      return Array.from({ length: n }, (_, k) => {
        const f = (k + 1) / (n + 1);
        const r = Math.hypot(from.x, from.z) * (1 - 0.35 * f);
        return out(new THREE.Vector3(Math.sin(az + turn * f) * r, from.y + (y + 9 - from.y) * f * 0.7, Math.cos(az + turn * f) * r), home.look.clone().setY(home.look.y + (y - home.look.y) * f * 0.6));
      });
    };
    const k = (x: number, z: number, look: [number, number, number], fov = 66, h = EYE): Key => ({ pos: at(x, z, y + h), look: at(look[0], look[1], y + look[2]), fov });
    const [terrace, living, dining, kitchen, bedroom, bathroom, pool] = PLACES.map((p): Key => ({ ...this.view(p), fov: p.fov, stop: true }));
    this.rail = new Rail([
      { ...out(first), stop: true },
      ...round(first, -1.25),
      { pos: at(-62, -24, y + 13), look: at(-4, -3, y + 1), fov: 46, out: true, pace: 0.045 },
      { pos: at(-24, -12.6, y + 2.5), look: at(-4, -4, y + 1), fov: 60, out: true, pace: 0.2 },
      terrace,
      k(-8.9, -5.4, [0, -4.6, 1.2], 69),
      k(-6.4, -6.0, [1, -5, 1.2], 70),
      k(-5.2, -6.9, [1, -4.6, 1.2], 71),
      k(-4.0, -8.4, [0, -3.4, 1.2], 72),
      k(-2.0, -8.75, [-1.0, -2, 1.25], 72),
      living,
      k(2.6, -5.6, [4.6, -2, 1.3]),
      dining,
      k(2.5, -6.6, [9, -7.4, 1.2]),
      k(4.6, -8.7, [11, -7.4, 1.2]),
      kitchen,
      k(8.6, -2.0, [3, -3.2, 1.2]),
      k(3.0, -1.7, [-4, -2.6, 1.2]),
      k(-3.2, -1.7, [-8.5, -1.4, 1.2]),
      k(-7.2, -1.3, [-7.0, 5, 1.2]),
      bedroom,
      // Round the foot of the bed and in past the bath, then back the same way.
      k(-5.2, 5.4, [-1.0, 7.9, 1.3]),
      k(-3.6, 7.6, [0.6, 8.0, 1.3]),
      k(-0.5, 7.92, [4.6, 7.0, 1.15]),
      k(0.6, 6.9, [5.2, 5.7, 1.1]),
      bathroom,
      k(0.45, 6.6, [-0.4, 8.6, 1.3]),
      k(-0.5, 7.92, [-4.5, 7.6, 1.3]),
      k(-4.2, 7.3, [-10, 6.6, 1.1]),
      k(-7.4, 6.35, [-14, 5.4, 0.8]),
      pool,
      // Out over the rail, under the floor above, and only then up.
      { pos: at(-17.4, -11.6, y + 2.0), look: at(-10, 4, y + 0.6), fov: 60, pace: 0.35 },
      { pos: at(-25, -19, y + 2.4), look: at(-8, 0, y + 0.8), fov: 56, out: true, pace: 0.12 },
      { pos: at(-52, -44, y * 0.8 + 6), look: at(0, 0, y * 0.75 + 12), fov: 46, out: true, pace: 0.045 },
      ...round(end, -0.95).reverse(),
      { ...out(end), stop: true },
    ]);
    this.rail.set(fromEnd ? this.rail.length : this.rail.stops[this.at]);
    return this.rail;
  }
  /**
   * A walk of its own for when you ask for a place by name: the shortest way there from where you are, not the whole
   * tour in between. The tour takes over again once you have arrived.
   */
  private trip?: { rail: Rail; from: number; to: number };
  private plan(n: number) {
    const s = this.stage;
    const y = levelY(this.now);
    const c = s.camera.position.clone();
    const dir = s.camera.getWorldDirection(new THREE.Vector3());
    const home = s.orbitView();
    const indoors = s.mode !== "orbit" && Math.abs(c.y - y - EYE) < 1.5 && inside(c.x, -c.z);
    const place = PLACES[n - 1];
    const keys: Key[] = [];
    const floor = (x: number, z: number, look: THREE.Vector3): Key => ({ pos: at(x, z, y + EYE), look, fov: 68 });
    let [x, z] = [c.x, -c.z];
    if (indoors) keys.push({ pos: c, look: c.clone().addScaledVector(dir, 3), fov: 68 });
    else {
      // In over the rail at whichever end of the terrace is nearer to where you are going.
      const north = place?.name === "Poolside" ? 1 : -1;
      const far = Math.hypot(c.x, c.z);
      const pace = 3.4 / Math.max(60, c.distanceTo(at(-62, -24, y + 13)));
      const look = s.mode === "orbit" ? home.look : c.clone().addScaledVector(dir, 20);
      keys.push({ pos: c, look, fov: 40, out: true, pace });
      if (far > 75) {
        const az = Math.atan2(c.x, c.z);
        const turn = Math.atan2(Math.sin(-1.57 - north * 0.32 - az), Math.cos(-1.57 - north * 0.32 - az));
        const m = Math.max(0, Math.ceil(Math.abs(turn) / 0.5) - 1);
        for (let k = 1; k <= m; k++) {
          const f = k / (m + 1);
          const d = far * (1 - 0.35 * f);
          keys.push({ pos: new THREE.Vector3(Math.sin(az + turn * f) * d, c.y + (y + 9 - c.y) * f * 0.7, Math.cos(az + turn * f) * d), look: home.look.clone().setY(home.look.y + (y - home.look.y) * f * 0.6), fov: 40, out: true, pace });
        }
        keys.push({ pos: at(-62, 24 * north, y + 13), look: at(-4, 3 * north, y + 1), fov: 46, out: true, pace: 0.045 });
      }
      if (far > 32) keys.push({ pos: at(-24, 12.6 * north, y + 2.5), look: at(-6, 3 * north, y + 1), fov: 60, out: true, pace: 0.2 });
      [x, z] = north > 0 ? [-10.4, 7.7] : [-10.6, -6.4];
      if (place.name !== "Poolside" && place.name !== "Terrace") keys.push(floor(x, z, at(-3, -4.6, y + 1.3)));
    }
    const last: Key = place ? { ...this.view(place), fov: place.fov, stop: true } : floor(-10.6, -6.4, at(-16, -10, y + 1.2));
    const [tx, tz] = [last.pos.x, -last.pos.z];
    const way = indoors || keys[keys.length - 1].fov === 68 ? route([x, z], [tx, tz], this.file.SOLID) : [];
    // Looks where it is going, then round to the view as it gets there. A step or two needs no looking.
    const total = way.length * 0.8;
    way.slice(1, -1).forEach(([px, pz], i) => {
      const left = (way.length - 2 - i) * 0.8;
      if (total < 3.5 || left < 1.7) return;
      const [ax, az] = way[Math.min(way.length - 1, i + 4)];
      keys.push(floor(px, pz, at(px + (ax - px) * 1.5, pz + (az - pz) * 1.5, y + 1.4)));
    });
    keys.push(last);
    if (!place) {
      const end = home.pos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.75).setY(26);
      const pace = 3.4 / Math.max(60, end.distanceTo(at(-62, -24, y + 13)));
      keys.push(
        { pos: at(-17.4, -11.6, y + 2.0), look: at(-10, 4, y + 0.6), fov: 60, pace: 0.35 },
        { pos: at(-25, -19, y + 2.4), look: at(-8, 0, y + 0.8), fov: 56, out: true, pace: 0.12 },
        { pos: at(-52, -44, y * 0.8 + 6), look: at(0, 0, y * 0.75 + 12), fov: 46, out: true, pace: 0.045 },
        { pos: end, look: home.look, fov: 40, out: true, stop: true, pace },
      );
    }
    return keys;
  }
  /** Off the short way and back on the tour, at whichever end of it you are. */
  private arrive(now = false) {
    const t = this.trip;
    if (!t) return;
    const [start, end] = [t.rail.s < 0.01, t.rail.s > t.rail.length - 0.01];
    if (!now && (this.stage.mode === "rail" || !(start || end))) return;
    this.trip = this.rail = undefined;
    const i = t.rail.s < t.rail.length / 2 ? t.from : t.to;
    if (i !== this.at) this.tell.onStop((this.at = i));
  }
  private ready() {
    this.ring.visible = false;
    this.hoverAt(null);
    if (this.stale) ((this.stale = false), this.probe());
  }
  private aboard(by = 1) {
    const s = this.stage;
    if (s.mode === "fly" || this.riding) return null;
    this.ready();
    this.arrive();
    if (this.trip) return (s.board(this.trip.rail), this.trip.rail);
    if (s.mode === "stand" && this.strayed) {
      // Wandered off the tour: on to the next place, or back to the last, from right here.
      this.strayed = false;
      const to = Math.max(1, this.at + (by < 0 ? -1 : 1));
      const keys = this.plan(to);
      // Scrolling back goes backwards along it, so it starts from the far end.
      const rail = new Rail(by < 0 ? keys.reverse() : keys);
      if (by < 0) rail.set(rail.length);
      this.trip = by < 0 ? { rail, from: to, to: this.at } : { rail, from: this.at, to };
      s.board(this.trip.rail);
      return this.trip.rail;
    }
    if (s.mode === "orbit" || !this.rail) this.lay();
    s.board(this.rail!);
    return this.rail!;
  }
  private along() {
    const r = this.rail;
    if (!r || this.trip || this.stage.mode !== "rail") return;
    const gap = (i: number) => Math.abs(r.stops[i] - r.s);
    let best = this.at;
    r.stops.forEach((_, i) => gap(i) < gap(best) - 0.3 && (best = i));
    if (best !== this.at) this.tell.onStop((this.at = best));
  }
  private pull(share: number | null) {
    // While it goes up, a swipe moves the building work along, or back.
    if (this.clock !== null) return void (this.clock += (share ?? 0) * SWIPE * 0.7);
    if (share === null) return (this.trip?.rail ?? this.rail)?.release();
    this.aboard(share)?.push(share * SWIPE, true);
  }
  private wheel(px: number) {
    if (this.clock !== null) return void (this.clock += px * 0.004);
    this.aboard(px)?.push(px * WHEEL, false);
  }
  go(i: number) {
    if (this.rising) return;
    this.play(false);
    const n = THREE.MathUtils.clamp(i, 0, STOPS.length - 1);
    this.strayed = false;
    const s = this.stage;
    // Asked for in the middle of a lift ride or a flight: next.
    if (s.mode === "fly" || this.riding) return void (this.next = n);
    this.next = undefined;
    this.ready();
    const last = STOPS.length - 1;
    if (n === 0 && s.mode !== "orbit") return this.leave();
    if (s.mode === "orbit" && (n === 0 || n === last)) {
      // Round the outside, not in through one end of the home and out of the other.
      const home = s.orbitView();
      const to = n ? { ...home, pos: home.pos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.75).setY(26) } : home;
      this.rail = this.trip = undefined;
      this.tell.onStop((this.at = n));
      return s.flyTo(to, [], 3, "orbit");
    }
    const place = PLACES[n - 1];
    if (place && s.mode === "stand") {
      const v = this.view(place);
      const d = s.camera.getWorldDirection(new THREE.Vector3());
      if (s.camera.position.distanceTo(v.pos) < 0.05 && d.dot(v.look.sub(v.pos).normalize()) > 0.9995) return void this.tell.onStop((this.at = n));
    }
    const from = s.mode === "rail" && this.trip ? this.trip.from : this.at;
    const rail = new Rail(this.plan(n));
    this.rail = undefined;
    this.trip = { rail, from, to: n };
    this.tell.onStop((this.at = n));
    s.board(rail);
    rail.glide(rail.length, Math.max(5, rail.length / 3.2));
    s.wake();
  }
  private next?: number;
  visit(name: string) {
    this.go(STOPS.indexOf(name));
  }
  step(by: number) {
    this.go(this.at + by);
  }
  /** Into the home that is picked out. */
  enter(level = this.level) {
    this.pick(level);
    this.visit("Living room");
  }
  /** Back outside. Straight up and away, not all the way back through the rooms. */
  leave() {
    const s = this.stage;
    this.play(false);
    this.next = undefined;
    this.strayed = false;
    if (s.mode === "orbit" || s.mode === "fly" || this.riding) return;
    const y = levelY(this.now);
    const away = at(-46, -34, y + 14);
    const pos = s.camera.position;
    const via: View[] = [];
    if (inBath(pos.x, -pos.z)) via.push({ pos: at(-0.5, 7.9, y + EYE), look: at(-6, 7, y + 1.4) }, { pos: at(-7.6, 6.35, y + 1.7), look: at(-14, 5, y + 1.3) });
    if (inRoom(pos.x, -pos.z) || inSuite(pos.x, -pos.z) || inBath(pos.x, -pos.z)) via.push({ pos: at(-10.4, -pos.z > 0 ? 3 : -5.6, y + 2), look: at(-3, -4, y + 1.2) });
    this.trip = this.rail = undefined;
    this.at = 0;
    this.tell.onStop(0);
    via.push({ pos: at(-21, -10, y + 2.2), look: at(-3, -4, y + 1) });
    s.flyTo(s.orbitView(), [...via, { pos: away, look: at(0, -2, y) }], 4.2, "orbit");
  }

  private playing = false;
  private rest = 0;
  play(on: boolean) {
    if (this.playing === on || (on && this.rising)) return;
    this.playing = on;
    this.tell.onPlay(on);
    this.rest = 0;
    if (on) this.setOff();
    else if (this.stage.mode === "rail") this.stage.rail?.push(0, false);
    this.stage.wake();
  }
  private setOff() {
    if (this.at === STOPS.length - 1 && this.stage.mode === "orbit") {
      this.at = 0;
      this.tell.onStop(0);
      return this.stage.flyTo(this.stage.orbitView(), [], 3, "orbit");
    }
    const r = this.aboard();
    r?.glide(r.length, 1.55);
  }
  private show(dt: number) {
    if (!this.playing) return;
    const s = this.stage;
    s.wake();
    if (s.mode === "rail" || s.mode === "fly") return;
    s.drift(dt);
    if ((this.rest += dt) < 2.5) return;
    this.rest = 0;
    this.setOff();
  }

  private hung = 0;
  /** Nobody stops halfway through the air: carries on the way you were going, unless you had hardly set off. */
  private settle(dt: number) {
    const s = this.stage;
    const c = s.camera.position;
    const over = this.trip && !inside(c.x, -c.z);
    if (s.mode !== "stand" || this.riding || this.playing || this.next !== undefined || (this.near < 6 && !over)) return void (this.hung = 0);
    s.wake();
    if ((this.hung += dt) < 0.5) return;
    this.hung = 0;
    if (this.trip) {
      const t = this.trip.rail;
      s.board(t);
      return t.glide(t.s < t.length * 0.2 ? 0 : t.length, 4);
    }
    const r = this.rail;
    if (!r) return s.flyTo(s.orbitView(), [], 2.5, "orbit");
    const [first, last] = [r.stops[1], r.stops[r.stops.length - 2]];
    s.board(r);
    r.glide(r.s < first * 0.22 ? 0 : r.s < first ? first : r.s < last + (r.length - last) * 0.3 ? last : r.length, 4);
  }

  // ---- pointing at things

  /** The level under the pointer. */
  private hit(ray: THREE.Ray) {
    const p = ray.intersectBox(new THREE.Box3(at(-17, 11.5, levelY(1) - 0.7), at(17, -11.5, levelY(HOMES) + 3)), new THREE.Vector3());
    return p ? THREE.MathUtils.clamp(Math.floor((p.y + 0.7 - levelY(0)) / STOREY), 1, HOMES) : null;
  }
  private hoverAt(level: number | null) {
    if (level === this.over) return;
    this.over = level;
    this.marks.pick.value = level ?? this.level;
    this.tell.onOver(level);
    this.stage.wake();
  }
  private floor(ray: THREE.Ray) {
    const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -levelY(this.now)), new THREE.Vector3());
    return p && this.can(p.x, -p.z) ? { x: p.x, y: -p.z } : null;
  }
  private area(x: number, y: number, by = 0) {
    return inRoom(x, y, by) ? "room" : inSuite(x, y, by) ? "suite" : inBath(x, y, by) ? "bath" : onTerrace(x, y, by) ? "terrace" : null;
  }
  private can(x: number, y: number) {
    return !!this.area(x, y, 0.45) && !this.file.SOLID.some((q) => x > q[0] - 0.12 && x < q[2] + 0.12 && y > q[1] - 0.12 && y < q[3] + 0.12);
  }
  private hover(ray: THREE.Ray | null) {
    const s = this.stage;
    const el = s.renderer.domElement;
    if (this.rising) return void (el.style.cursor = "default");
    if (s.mode === "orbit") {
      const l = ray && this.hit(ray);
      this.hoverAt(l);
      el.style.cursor = l ? "pointer" : "grab";
      return;
    }
    const f = ray && s.mode === "stand" && !this.riding ? this.floor(ray) : null;
    const was = this.ring.visible;
    this.ring.visible = !!f;
    if (f) this.ring.position.copy(at(f.x, f.y, levelY(this.now) + 0.03));
    el.style.cursor = f ? "pointer" : "grab";
    if (was || f) s.wake();
  }
  private tap(ray: THREE.Ray) {
    const s = this.stage;
    if (this.rising) return;
    if (s.mode === "orbit") {
      const l = this.hit(ray);
      if (l) this.enter(l);
      return;
    }
    if (s.mode !== "stand" || this.riding) return;
    const f = this.floor(ray);
    if (!f) return;
    const p = s.standing;
    // In a straight line within one room. Another room is a walk, round the corners.
    const [from, to] = [this.area(p.x, -p.z), this.area(f.x, f.y)];
    if (from === to) return s.walkTo(at(f.x, f.y, levelY(this.now) + EYE));
    this.visit(to === "suite" ? "Bedroom" : to === "bath" ? "Bathroom" : to === "room" ? "Living room" : f.y > 0 ? "Poolside" : "Terrace");
  }
  /** Keys held down, by where they are on the keyboard, so it works on any layout. */
  private held = new Set<string>();
  private going = new THREE.Vector2();
  private strayed = false;
  /** W, A, S and D or the arrows. From outside, W flies in and A and D go round. */
  key(code: string, again = false) {
    const s = this.stage;
    if (this.rising) return /^(Escape|Space|Enter|Key[WASD]|Arrow|Page)/.test(code) && (this.skip(), true);
    if (code === "Escape" && s.mode !== "orbit") return (this.leave(), true);
    if (code === "PageDown" || code === "PageUp") return (this.step(code === "PageDown" ? 1 : -1), true);
    if (code.startsWith("Shift")) return (this.held.add("Shift"), false);
    if (!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(code)) return false;
    this.play(false);
    if (s.mode === "orbit" && !again && (code === "KeyW" || code === "ArrowUp")) this.enter();
    this.held.add(code);
    this.idle = 0;
    s.wake();
    return true;
  }
  letGo(code?: string) {
    if (!code) this.held.clear();
    else this.held.delete(code.startsWith("Shift") ? "Shift" : code);
  }
  private walk(dt: number) {
    const s = this.stage;
    const on = (...k: string[]) => (k.some((c) => this.held.has(c)) ? 1 : 0);
    const turn = on("ArrowLeft") - on("ArrowRight");
    const ahead = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown");
    const side = on("KeyD") - on("KeyA");
    if (s.mode === "orbit") {
      if (turn || side) s.spin((side - turn) * dt * 0.9);
      return void this.going.set(0, 0);
    }
    const c = s.camera.position;
    const y = levelY(this.now);
    if (s.mode === "rail" && (ahead || side || turn) && Math.abs(c.y - y - EYE) < 0.12 && inside(c.x, -c.z)) {
      // Taking over in the middle of a walk: off it, and on your own feet from the next frame.
      s.rail?.set(s.rail.s);
      this.rail = this.trip = undefined;
      this.strayed = true;
      return;
    }
    if (s.mode !== "stand" || this.riding || !inside(c.x, -c.z)) return void this.going.set(0, 0);
    if (turn) s.turn(turn * dt * 1.7);
    // Up to speed and to a stop within a step, not all at once.
    const pace = (on("Shift") ? RUN : PACE) / Math.max(1, Math.hypot(ahead, side));
    const k = 1 - Math.exp(-dt * 11);
    this.going.x += (side * pace - this.going.x) * k;
    this.going.y += (ahead * pace - this.going.y) * k;
    if (this.going.length() < 0.02) return void this.going.set(0, 0);
    const [sin, cos] = [Math.sin(s.facing), Math.cos(s.facing)];
    const [dx, dy] = [(cos * this.going.x - sin * this.going.y) * dt, (sin * this.going.x + cos * this.going.y) * dt];
    const p = s.standing;
    // Small steps, so a slow frame can't jump you over a chair.
    let q: [number, number] = [p.x, -p.z];
    const n = Math.ceil(Math.hypot(dx, dy) / 0.05);
    for (let i = 0; i < n; i++) q = stroll(q, [dx / n, dy / n], this.file.SOLID);
    s.walkBy(q[0] - p.x, -q[1] - p.z);
    this.rail = this.trip = undefined;
    this.strayed = true;
    const area = this.area(q[0], q[1]);
    const name = area === "suite" ? "Bedroom" : area === "bath" ? "Bathroom" : area === "terrace" ? (q[1] > 0.6 ? "Poolside" : "Terrace") : area === "room" ? (q[0] < 2.6 ? "Living room" : q[0] < 8.5 ? "Dining room" : "Kitchen") : null;
    const i = name ? STOPS.indexOf(name) : this.at;
    if (i !== this.at) this.tell.onStop((this.at = i));
  }

  /** Where the labels go: the level picked out, or the rooms you can walk to from here. */
  labels(): { x: number; y: number; name: string }[] {
    const s = this.stage;
    if (s.mode !== "stand" || this.riding) return [];
    const y = levelY(this.now);
    const d = s.camera.getWorldDirection(new THREE.Vector3());
    return (DOORS[STOPS[this.at]] ?? []).flatMap(([name, x, n]) => {
      const p = at(x, n, y + 0.05);
      const to = p.clone().sub(s.camera.position);
      if (to.length() < 1.6 || to.normalize().dot(d) < 0.35) return [];
      const q = s.toScreen(p);
      return q ? [{ ...q, name }] : [];
    });
  }
  /** Where you are on the plan, and which way you are facing in degrees clockwise from north. Null when you aren't in the home. */
  spot() {
    const s = this.stage;
    const c = s.camera.position;
    if (s.mode === "orbit" || !inside(c.x, -c.z) || Math.abs(c.y - levelY(this.now) - EYE) > 1.6) return null;
    const d = s.camera.getWorldDirection(new THREE.Vector3());
    return { x: c.x, y: -c.z, turn: THREE.MathUtils.radToDeg(Math.atan2(d.x, -d.z)) };
  }
  /** The edge of the level picked out, on the side you are looking from. */
  tag() {
    const s = this.stage;
    if (s.mode !== "orbit" || this.rising) return null;
    const l = this.over ?? this.level;
    const c = s.camera.position;
    const a = Math.atan2(c.x, c.z);
    // On a narrow screen the floors are listed on the right, so the name goes on the left.
    const side = s.camera.aspect < 0.8 ? -15 : 15;
    const p = new THREE.Vector3(Math.cos(a) * side + Math.sin(a) * 9, levelY(l) + 1.4, -Math.sin(a) * side + Math.cos(a) * 9);
    const q = s.toScreen(p);
    return q && { ...q, home: home(l) };
  }

  private moving = false;
  private idle = 0;
  onLabels?: () => void;
  private frame(dt: number) {
    if (!this.water) return;
    const s = this.stage;
    this.raise(dt);
    this.arrive();
    this.along();
    this.show(dt);
    this.walk(dt);
    this.ride(dt);
    this.settle(dt);
    if (this.next !== undefined && !this.riding && s.mode !== "fly") this.go(this.next);
    if (!s.still) this.u.time.value += dt;
    const c = s.camera.position;
    const y = levelY(this.now);
    const inside = c.y > y - 0.5 && c.y < y + 3 && (inRoom(c.x, -c.z) || inSuite(c.x, -c.z)) ? 1 : 0;
    this.room.inside.value += (inside - this.room.inside.value) * (1 - Math.exp(-dt * 5));
    this.bath.inside.value = c.y > y - 0.5 && c.y < y + 3 && (inBath(c.x, -c.z, -0.3) || inSuite(c.x, -c.z)) ? 1 : 0;
    const lit = s.mode === "orbit" && !this.rising ? 1 : 0;
    this.marks.bright.value += (lit - this.marks.bright.value) * (1 - Math.exp(-dt * 6));
    const moving = s.mode === "rail" || s.mode === "fly" || this.riding;
    if (moving !== this.moving) this.tell.onMoving((this.moving = moving));
    this.onLabels?.();
    // Water, fire and pool keep moving. A phone that nobody has touched for a minute rests, to save its battery.
    this.idle = moving || this.playing ? 0 : this.idle + dt;
    if (!s.still && (!s.phone || this.idle < 60)) s.wake();
  }
}
