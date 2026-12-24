import * as THREE from "three";
import { Stage, at, type View } from "@/lib/live3d/stage";
import { baked } from "@/lib/live3d/surface";
import { bladeMaterial, glassMaterial } from "@/lib/live3d/extras";
import { Doors } from "./doors";
import { START, type Choice } from "./options";

const BASE = "/scenes/garden-rooms/";
const EYE = 1.6;
const G = -0.32;
const DEEP = 0.18;
/** The photographs that dress the walls. Light doesn't change with them, so they swap straight over. */
const CLAD = { cedar: ["clad", 1.5], black: ["clad_black", 1.3], sage: ["clad_sage", 1.35], silver: ["clad_silver", 1.5] } as const;

type Dims = { w: number; d: number; open: [number, number]; slim: [number, number] };
type Seat = [number, number, number, [number, number, number], string];
type File = { TREES: [number, number, number, number][]; SEATS_OUT: Record<string, Seat[]>; SOLID: Record<string, [number, number, number, number][]>; DIMS: Record<string, Dims> };
type Tell = { onInside: (spot: string | null) => void; onBusy: (b: boolean) => void; onDoors: (open: boolean) => void; onEvening: (on: boolean) => void; onStop: (i: number) => void; onPlay: (on: boolean) => void; onTouch: () => void };
type Stop = { name: string; v: View; land: "stand" | "orbit" };

/** The garden, with the room you've chosen in it. */
export class Garden {
  readonly stage: Stage;
  choice: Choice = { ...START };
  evening = false;
  private doors!: Doors;
  private ajar = 0;
  private ajarTo = 0;
  private inside = false;
  private blades?: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private ring: THREE.Mesh;
  private turn = 0;

  constructor(
    host: HTMLElement,
    private tell: Tell,
  ) {
    const az = THREE.MathUtils.degToRad(238);
    const el = THREE.MathUtils.degToRad(36);
    this.stage = new Stage(host, {
      base: BASE,
      first: (p) => this.wanted().includes(p),
      zoneOf: (p) => (p.startsWith("in_") ? "in" : "out"),
      sun: at(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)),
      middle: at(0, -2, 0),
      ground: G,
      skyRadius: 120,
      wide: 7,
      shift: (a) => (a > 1.1 ? [-0.125, 0] : [0, -0.15]),
      orbit: { target: at(0, -0.4, 0.75), dist: 11.2, min: 5.5, max: 12.6, far: 12.8, tall: 66, az: -0.42, el: 0.2, low: 0.05, high: 1.3 },
      onTap: (r) => this.tap(r),
      onHover: (r) => this.hover(r),
      onFrame: (dt) => this.frame(dt),
      onPull: (share, speed) => this.pull(share, speed),
      onWheel: (px) => this.wheel(px),
      onTouch: () => (this.play(false), this.tell.onTouch()),
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 6;
    this.stage.scene.add(this.ring);
  }
  private get file() {
    return this.stage.file as unknown as File;
  }
  private get dims() {
    return this.file.DIMS[this.choice.size];
  }
  private wanted(c = this.choice) {
    return ["garden", "garden_props", `lawn_${c.size}`, `out_${c.size}`, `glass_${c.size}`, `deck_${c.size}_props`, `in_${c.size}_${c.use}`, `in_${c.size}_${c.use}_props`];
  }

  async start(onProgress: (s: number) => void) {
    const s = this.stage;
    await s.start((p) => onProgress(p * 0.8));
    const metal = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.035, 0.037, 0.04), roughness: 0.42, metalness: 0.4 });
    baked(metal, s.zone("out"), 1.6, { lamp: 0.25 });
    this.doors = new Doors(metal, glassMaterial(s.flatSky, s.file.sky.max, s.skyGain));
    s.scene.add(this.doors.group);
    // For the reflections in the doors' frames.
    metal.envMap = s.sheen;
    await s.trees(this.file.TREES.map(([x, y, size, kind]) => ({ x, y, size, kind })).concat(beyond()));
    await s.field("grass", 1.6, 2.6, [70, 112]);
    await this.dress();
    await this.grow();
    this.light(true);
    await s.warm((p) => onProgress(0.8 + 0.18 * p));
    this.fit();
    await s.warm(() => {});
    onProgress(1);
    s.go();
  }
  dispose() {
    this.stage.dispose();
  }

  /** Changes the room. Anything not fetched yet is fetched first, so nothing is ever half there. */
  async set(change: Partial<Choice>) {
    this.play(false);
    const next = { ...this.choice, ...change };
    const turn = ++this.turn;
    this.tell.onBusy(true);
    try {
      await Promise.all([...this.wanted(next).map((p) => this.stage.need(p)), ...CLAD_MAPS(next, this.stage)]);
      await this.stage.warm(() => {});
      if (turn !== this.turn) return;
      const moved = next.size !== this.choice.size || next.use !== this.choice.use;
      this.choice = next;
      await this.dress();
      if (moved) {
        this.fit();
        this.lawnLight();
        if (this.inside) this.stand(0, 0.01);
      } else if (change.doors) this.fit(false);
      this.stage.wake();
    } finally {
      if (turn === this.turn) this.tell.onBusy(false);
    }
  }

  /** Puts the chosen boards on the walls. */
  private async dress() {
    const s = this.stage;
    const [name, tile] = CLAD[this.choice.clad];
    const look = s.file.mats[name];
    const [map, nor, arm] = await Promise.all(CLAD_MAPS(this.choice, s));
    for (const m of (s.mats.get("clad") ?? []) as THREE.MeshStandardMaterial[]) {
      const set = (t: THREE.Texture) => {
        const c = t.clone();
        c.repeat.setScalar(1.5 / tile);
        c.needsUpdate = true;
        return c;
      };
      m.map = set(map);
      if (m.normalMap && nor) m.normalMap = set(nor);
      m.roughnessMap = set(arm!);
      m.color.setRGB(...(look.color as [number, number, number]));
      m.roughness = look.rough;
    }
  }

  /** Shows the parts for this choice, hangs its doors and takes new reflections. */
  private fit(probe = true) {
    const s = this.stage;
    const on = this.wanted();
    for (const [n, o] of s.parts) if (n in s.file.parts) o.visible = on.includes(n);
    const d = this.dims;
    this.doors.build(this.choice.doors, d.open[0], d.open[1]);
    this.doors.open(ease(this.ajar));
    if (!probe) return;
    this.doors.group.visible = false;
    s.probe("in", at(d.w * 0.06, d.d * 0.45, 1.35), at(-d.w / 2 + DEEP, d.d - DEEP, 0), at(d.w / 2 - DEEP, DEEP, 2.3));
    this.doors.group.visible = true;
  }

  private light(now = false) {
    const s = this.stage;
    s.duskTo = this.evening ? 1 : 0;
    if (now) s.dusk = s.duskTo;
    const eve = this.evening;
    s.gain("out", eve ? 1.25 : this.inside ? 1.45 : 1.05, now);
    s.gain("sky", eve ? 2.4 : this.inside ? 1.3 : 1, now);
    s.gain("in", eve ? 1.5 : this.inside ? 3.7 : 2.5, now);
    s.lamp("out", eve ? 5.5 : 0.5, now);
    s.lamp("in", eve ? (this.inside ? 5 : 5.5) : 2.6, now);
  }
  dusk(on: boolean) {
    this.evening = on;
    this.light();
    this.stage.wake();
  }
  open(on: boolean) {
    this.ajarTo = on ? 1 : 0;
    this.tell.onDoors(on);
    this.stage.wake();
  }

  // ---- places to stand

  spots() {
    const d = this.dims;
    const x = d.w / 2;
    const seats = this.file.SEATS_OUT[`${this.choice.size}_${this.choice.use}`] ?? [];
    const mid = (d.open[0] + d.open[1]) / 2;
    const list: { name: string; v: View }[] = [
      { name: "Just inside", v: { pos: at(x - 0.5, 0.5, EYE), look: at(-x * 0.45, d.d, 0.75), fov: 74 } },
      ...seats.map(([sx, sy, eye, look, name]) => ({ name, v: { pos: at(sx, sy, eye), look: at(...look), fov: 70 } })),
      { name: "Looking out", v: { pos: at(mid + 0.5, this.choice.use === "snug" ? 1.35 : d.d - 1.0, EYE), look: at(mid - 0.2, -7, 0.8), fov: 72 } },
      { name: "On the deck", v: { pos: at(d.open[0] + 0.2, -2.35, EYE), look: at(mid + 0.4, d.d, 0.95), fov: 66 } },
    ];
    return list;
  }
  // ---- the walk: from the garden, in through the doors, and out again as it gets dark

  private at = 0;
  private walk?: { from: number; to: number; near: number; opened: boolean };
  /** Every place on the walk, in order. */
  stops(): Stop[] {
    const spots = this.spots();
    const deck = spots.pop()!;
    const from = this.stage.orbitView();
    const dark = from.pos.clone();
    dark.x = -dark.x;
    return [{ name: "In the garden", v: from, land: "orbit" }, ...[deck, ...spots].map((s) => ({ ...s, land: "stand" as const })), { name: "As it gets dark", v: { ...from, pos: dark }, land: "orbit" }];
  }
  /** The way between two stops. Going back is the same way in reverse. */
  private way(a: number, b: number): View[] {
    const stops = this.stops();
    const last = stops.length - 1;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    const d = this.dims;
    const mid = (d.open[0] + d.open[1]) / 2;
    // Round the outside, not through the walls, for someone who has wandered round the back.
    const round = (i: number): View[] => {
      const v = i === a ? { ...stops[i].v, pos: this.stage.camera.position.clone() } : stops[i].v;
      const [x, z] = [v.pos.x - v.look.x, v.pos.z - v.look.z];
      const az = Math.atan2(x, z);
      const n = Math.max(0, Math.ceil(Math.abs(az) / 0.6) - 1);
      return Array.from({ length: n }, (_, k) => {
        const turn = az * (1 - (k + 1) / (n + 1));
        const far = Math.hypot(x, z);
        return { look: v.look, pos: new THREE.Vector3(v.look.x + Math.sin(turn) * far, v.pos.y, v.look.z + Math.cos(turn) * far) };
      });
    };
    const via: View[] = [];
    if (lo === 0) via.push(...round(0));
    if (hi === last && lo < 2) via.push(...round(last).reverse());
    else if (hi === last) via.push({ pos: at(mid, -0.3, EYE), look: at(mid - 0.3, -7, 1) }, { pos: at(mid + 0.5, -3.6, 1.6), look: at(mid - 6, -3.2, 1.3) }, ...round(last).reverse());
    else if (hi > 1 && lo < 2) via.push(...(lo ? [] : [{ pos: at(mid, -3.6, 1.55), look: at(mid, 2, 1.1) }]), { pos: at(mid + 0.2, -0.2, EYE), look: at(mid - 0.4, 3, 1) });
    return a < b ? via : via.reverse();
  }
  private go(to: number, secs?: number) {
    const s = this.stage;
    const stops = this.stops();
    if (to < 0 || to >= stops.length || (to === this.at && !secs) || s.mode === "fly") return false;
    const from = this.at;
    const via = this.way(from, to);
    this.ring.visible = false;
    this.walk = { from, to, near: from, opened: this.ajarTo === 1 };
    s.ride(stops[to].v, via, secs ?? 1.7 + 0.55 * via.length, stops[to].land, () => this.land(to), () => this.land(from));
    return true;
  }
  private land(i: number) {
    const w = this.walk;
    this.walk = undefined;
    this.at = i;
    this.near(i, w?.from ?? i);
    if (i === 0) this.open(w?.from === 0 && w.opened);
    this.rest = 0;
  }
  /** The stop you are closest to sets the light. */
  private near(i: number, from: number) {
    const last = this.stops().length - 1;
    this.inside = i > 0 && i < last;
    if (i === last || from === last) {
      if (this.evening !== (i === last)) this.tell.onEvening((this.evening = i === last));
    }
    this.light();
    this.tell.onInside(this.inside ? this.stops()[i].name : null);
    this.tell.onStop(i);
  }
  private along() {
    const w = this.walk;
    const t = this.stage.riding;
    if (!w || t === null) return;
    const near = t > 0.5 ? w.to : w.from;
    if (near !== w.near) this.near((w.near = near), w.from === near ? w.to : w.from);
    const open = w.from === 0 ? w.opened || t > 0.12 : w.to !== 0 || t < 0.6;
    if (open !== (this.ajarTo === 1)) this.open(open);
  }

  private pull(share: number, speed?: number) {
    const s = this.stage;
    const way = share > 0 ? 1 : -1;
    // About half a screen of swiping for each move.
    if (speed === undefined) {
      if (!this.walk && !this.go(this.at + way)) return;
      const w = this.walk!;
      s.hold((share * Math.sign(w.to - w.from)) / 0.5);
      return;
    }
    const w = this.walk;
    if (!w) return;
    const on = speed * Math.sign(w.to - w.from);
    s.letGo(on > 0.25 || (on > -0.25 && (s.riding ?? 0) > 0.22) ? 1 : -1);
  }
  private rolled = 0;
  private rolledAt = 0;
  private wheeled = false;
  private wheel(px: number) {
    const now = performance.now();
    // One push of the wheel is one move, however long a trackpad carries on after it.
    if (now - this.rolledAt > 170) ((this.rolled = 0), (this.wheeled = false));
    this.rolledAt = now;
    this.rolled += px;
    if (!this.wheeled && Math.abs(this.rolled) > 24) this.wheeled = this.go(this.at + Math.sign(this.rolled));
  }

  // ---- showing itself round

  private playing = false;
  private rest = 0;
  play(on: boolean) {
    if (this.playing === on) return;
    this.playing = on;
    this.tell.onPlay(on);
    this.rest = 9;
    this.stage.wake();
  }
  private show(dt: number) {
    if (!this.playing) return;
    this.stage.wake();
    if (this.stage.mode === "fly") return;
    this.stage.drift(dt);
    if ((this.rest += dt) < 2.4) return;
    const to = this.at === this.stops().length - 1 ? 0 : this.at + 1;
    this.go(to, 2.6 + 0.6 * this.way(this.at, to).length);
  }

  stepIn() {
    if (!this.inside) this.visit("Just inside");
  }
  private stand(i: number, secs: number) {
    const s = this.spots()[i];
    this.walk = undefined;
    this.at = this.stops().findIndex((q) => q.name === s.name);
    this.tell.onInside(s.name);
    this.tell.onStop(this.at);
    this.stage.flyTo(s.v, [], secs, "stand");
  }
  visit(name: string) {
    this.play(false);
    this.go(this.stops().findIndex((q) => q.name === name));
  }
  leave() {
    this.play(false);
    if (this.inside) this.go(0);
  }
  /** Moves the picture into the space the controls leave. */
  tuck(away: boolean) {
    this.stage.aside = away ? 0.25 : 1;
    this.stage.wake();
  }

  private floor(ray: THREE.Ray) {
    const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!p) return null;
    return this.can(p.x, -p.z) ? { x: p.x, y: -p.z } : null;
  }
  /** Inside the walls, through the doors or on the deck, and not in the sofa. */
  private can(x: number, y: number) {
    const d = this.dims;
    const w = d.w / 2;
    const room = Math.abs(x) < w - 0.42 && y > 0.42 && y < d.d - 0.4 && !(this.file.SOLID[`${this.choice.size}_${this.choice.use}`] ?? []).some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]);
    const door = x > d.open[0] + 0.35 && x < d.open[1] - 0.35 && y > -0.5 && y <= 0.45;
    return room || door || (Math.abs(x) < w && y > -2.4 && y <= -0.5);
  }
  private hover(ray: THREE.Ray | null) {
    const s = this.stage;
    const f = ray && s.mode === "stand" ? this.floor(ray) : null;
    const was = this.ring.visible;
    this.ring.visible = !!f;
    if (f) this.ring.position.set(f.x, 0.02, -f.y);
    s.renderer.domElement.style.cursor = f || (ray && s.mode === "orbit" && this.hit(ray)) ? "pointer" : "grab";
    if (was || f) s.wake();
  }
  private hit(ray: THREE.Ray) {
    const d = this.dims;
    return ray.intersectBox(new THREE.Box3(at(-d.w / 2, d.d, 0), at(d.w / 2, -0.1, 2.6)), new THREE.Vector3());
  }
  private tap(ray: THREE.Ray) {
    const s = this.stage;
    if (s.mode === "orbit" && this.hit(ray)) return this.stepIn();
    if (s.mode !== "stand") return;
    const f = this.floor(ray);
    if (f) s.walkTo(at(f.x, f.y, EYE));
  }
  key(k: string) {
    const s = this.stage;
    if (k === "Escape" && this.inside) return (this.leave(), true);
    if (k === "PageDown" || k === "PageUp") return (this.play(false), this.go(this.at + (k === "PageDown" ? 1 : -1)), true);
    if (s.mode !== "stand") return false;
    this.play(false);
    if (k === "ArrowLeft" || k === "ArrowRight") return (s.turn(k === "ArrowLeft" ? 0.26 : -0.26), true);
    const step = k === "ArrowUp" ? 0.5 : k === "ArrowDown" ? -0.5 : 0;
    if (!step) return false;
    const p = s.standing;
    const [x, y] = [p.x - Math.sin(s.facing) * step, -(p.z - Math.cos(s.facing) * step)];
    if (this.can(x, y)) s.walkTo(at(x, y, EYE));
    return true;
  }

  private frame(dt: number) {
    this.along();
    this.show(dt);
    if (this.ajar === this.ajarTo || !this.doors) return;
    const s = this.stage;
    this.ajar = s.still ? this.ajarTo : THREE.MathUtils.clamp(this.ajar + Math.sign(this.ajarTo - this.ajar) * (dt / 1.5), 0, 1);
    this.doors.open(ease(this.ajar));
    s.wake();
  }

  // ---- grass you can see the blades of

  private async grow() {
    const s = this.stage;
    const n = s.phone ? 16000 : 60000;
    const d = this.file.DIMS.l;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const place = new Float32Array(n * 4);
    const kind = new Float32Array(n * 3);
    for (let i = 0; i < n; ) {
      const x = (rnd() - 0.5) * 12.6;
      const y = -12.9 + rnd() * 18;
      // Not on the path. Under the room and the deck it doesn't matter: they stand on it.
      if (Math.abs(x) < 0.66 && y < 0) continue;
      if (Math.abs(x) < d.w / 2 + 0.2 && y > -1.6 && y < d.d) continue;
      place.set([x, G, -y, rnd() * 6.283], i * 4);
      kind.set([0.028 + rnd() * 0.034, 0.0035 + rnd() * 0.003, 0.2 + rnd() * 0.7], i * 3);
      i++;
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.7, 0.55, 0, 0.7, 0.55, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    g.setAttribute("place", new THREE.InstancedBufferAttribute(place, 4));
    g.setAttribute("kind", new THREE.InstancedBufferAttribute(kind, 3));
    const info = s.file.parts[`lawn_${this.choice.size}`];
    this.blades = new THREE.Mesh(g, bladeMaterial([0.115, 0.155, 0.045], info.max ?? 1, info.lamp ?? 0, s.zone("out").gain, s.zone("out").lamp));
    this.blades.frustumCulled = false;
    s.scene.add(this.blades);
    s.parts.set("blades", this.blades);
    this.lawnLight();
  }
  /** Points the blades at the light under them, which differs with the size of the room. */
  private lawnLight() {
    const s = this.stage;
    const part = `lawn_${this.choice.size}`;
    let lawn: THREE.Mesh | undefined;
    s.parts.get(part)?.traverse((o) => ((o as THREE.Mesh).material as THREE.Material)?.name === "grass" && (lawn = o as THREE.Mesh));
    if (!lawn || !this.blades) return;
    const m = lawn.material as THREE.MeshStandardMaterial & { userData: { lampMap?: THREE.Texture } };
    const p = lawn.geometry.attributes.position;
    const q = lawn.geometry.attributes.uv1;
    const [a, b, c] = [0, 1, 2].map((i) => {
      const j = lawn!.geometry.index!.getX(i);
      return { w: new THREE.Vector3().fromBufferAttribute(p, j).applyMatrix4(lawn!.matrixWorld), t: new THREE.Vector2(q.getX(j), q.getY(j)) };
    });
    const from = new THREE.Matrix3().set(a.w.x, b.w.x, c.w.x, a.w.z, b.w.z, c.w.z, 1, 1, 1);
    const to = new THREE.Matrix3().set(a.t.x, b.t.x, c.t.x, a.t.y, b.t.y, c.t.y, 1, 1, 1);
    const u = this.blades.material.uniforms;
    u.spot.value.copy(to.multiply(from.invert()));
    u.light.value = m.lightMap;
    u.lampMap.value = m.userData.lampMap ?? null;
    u.top.value = s.file.parts[part].max ?? 1;
    u.lampTop.value = s.file.parts[part].lamp ?? 0;
  }
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const CLAD_MAPS = (c: Choice, s: Stage) => {
  const d = s.file.mats[CLAD[c.clad][0]];
  return [s.tex(d.map!, true), s.phone ? Promise.resolve(null as never) : s.tex(d.nor!, false), s.tex(d.arm!, false)];
};
/** Trees past the gardens. */
function beyond() {
  const n = 46;
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + rnd() * 0.8) / n) * Math.PI * 2;
    const r = 24 + rnd() * 26;
    return { x: Math.cos(a) * r, y: -3 + Math.sin(a) * r, size: 0.45 + rnd() * 0.35, kind: rnd() < 0.5 ? 0 : 1 };
  });
}
