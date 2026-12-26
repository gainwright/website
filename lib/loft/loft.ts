import * as THREE from "three";
import { Rail, type Key } from "@/lib/live3d/rail";
import { Stage, at, type View } from "@/lib/live3d/stage";
import { melt } from "@/lib/live3d/surface";
import { floorPaint, person } from "./figure";
import { START, TODAY, hasDormer, type Choice, type Cover } from "./options";
import { HOUSE, clear, floorOf, headroom, ridge, walk, type HouseId, type LoftId, type Pt, type Solid } from "./plan";

const BASE = "/scenes/loft/";
const G = -0.12;
const AZ = THREE.MathUtils.degToRad(238);
const EL = THREE.MathUtils.degToRad(47);
/** The photographs on the roofs and the dormers, the metres each covers, and the colour of the ridge that goes with it. */
const SKIN: Record<Cover | "zinc" | "cedar", [string, number, number[]?]> = { slate: ["slate", 1.5, [0.17, 0.175, 0.185]], clay: ["clay", 1.7, [0.33, 0.115, 0.06]], concrete: ["concrete", 2.3, [0.22, 0.2, 0.185]], zinc: ["zinc_seam", 0.43], cedar: ["cedar", 1.5] };
/** How far to turn up the daylight in each loft, as an eye would: the smaller its windows, the more. */
const LIT: Record<string, number> = { terrace_light: 4.1, terrace_dormer: 5.0, terrace_mansard: 7.6, semi_light: 4.5, semi_dormer: 6.4, semi_hip: 4.7, detached_light: 4.7, detached_dormer: 5.9, detached_hip: 4.0 };
/** The model gives roofs and dormers one tile every this many metres. */
const TILE = 1.5;
const ALWAYS = ["ground", "row", "far", "street_props", "body_terrace", "body_semi", "body_detached", "glass_row", "glass_body", "glass_far"];

type File = { TREES: [number, number, number, number][]; SOLID: Record<string, Solid[]> };
type Stop = { id: "street" | "off" | "room" | "back"; name: string };
export type Here = { x: number; y: number; high: number };
type Tell = { onStop: (i: number) => void; onBusy: (b: boolean) => void; onPlay: (on: boolean) => void; onTouch: () => void; onHere: (h: Here | null) => void };
const SWIPE = 8;
const WHEEL = 0.016;

/** The street, and the loft you are trying on one of its houses. */
export class Loft {
  readonly stage: Stage;
  choice: Choice = { ...START };
  /** What was asked for last. The street catches up with it when the parts are here and the roof is up. */
  want: Choice = { ...START };
  /** How tall you are. Your eyes are a little lower. */
  tall = 1.75;
  /** Where a label over the little person goes, when the roof is off. */
  onLabels?: () => void;
  private melts = new Map<string, { value: number }>();
  private me = person();
  private spot: Pt = [2, 4];
  private paint = floorPaint();
  private floor: THREE.Mesh;
  private ring: THREE.Mesh;
  private turn = 0;
  private at = 0;
  private rail?: Rail;
  private open: [number, number, number, number] = [0, 0, 0, 0];
  private path: Pt[] = [];
  private gone = false;

  constructor(
    host: HTMLElement,
    private tell: Tell,
  ) {
    const q = this.house;
    this.stage = new Stage(host, {
      base: BASE,
      first: (p) => this.wanted().includes(p),
      zoneOf: (p) => (p.startsWith("in_") ? "in" : "out"),
      sun: at(Math.sin(AZ) * Math.cos(EL), Math.cos(AZ) * Math.cos(EL), Math.sin(EL)),
      middle: at(0, 6, 0),
      ground: G,
      skyRadius: 150,
      film: { glow: 0.3, from: 0.93, darks: new THREE.Vector3(0, 0.003, 0.012), lights: new THREE.Vector3(0.016, 0.008, -0.01), punch: 0.1, edge: 0.12 },
      coat: { door_d: 0.9, door_s: 0.9, door_t: 0.9, bin_b: 0.3, bin_g: 0.3, upvc: 0.25, teal_t: 0.8, cer: 0.6 },
      bumps: ["cover", "cheek"],
      worn: { grass: [0.5, 3.2], road: [0.3, 4], pave: [0.26, 1.7], drive: [0.3, 2.6], patio: [0.26, 1.9], redb: [0.24, 2.2], warmb: [0.24, 2.2], stock: [0.24, 2.2], render: [0.12, 2.4], cover: [0.3, 2.1], clay: [0.3, 2.1], slate: [0.26, 2.1], fence: [0.35, 1.7], chip: [0.2, 1.1], hedge: [0.4, 0.5] },
      floor: { on: { lfloor: { gloss: 0.42, blur: 2.8 }, tile_w: { gloss: 0.5, blur: 2.2 } }, at: () => (this.stage.mode !== "orbit" && this.stage.camera.position.distanceTo(this.middle) < 6.5 ? floorOf(this.choice.house) : null), hide: () => [this.floor, this.ring] },
      wide: 9,
      shift: (a) => (a > 1.1 ? [0.05, -0.12] : [0, -0.1]),
      // Inside a loft you are as high up as you are outside, so what decides is where you are.
      reach: { far: 900, near: () => (this.stage.mode === "stand" || this.stage.camera.position.distanceTo(this.middle) < 6.5 ? 0.06 : 0.8) },
      orbit: { target: at(q.x + q.w / 2, 3.4, 4.5), dist: 23.5, min: 8, max: 25, far: 25, tall: 62, az: -0.36, el: 0.07, low: (az) => 0.05 + 0.43 * THREE.MathUtils.smoothstep(Math.abs(Math.sin(az)), 0.72, 0.97), high: 1.3 },
      meltOf: (p) => this.meltOf(p),
      orbitAt: (s) => [1, (this.rail?.stops.length ?? 0) - 1].some((i) => Math.abs(s - (this.rail?.stops[i] ?? -9)) < 0.4),
      onTap: (r) => this.tap(r),
      onHover: (r) => this.hover(r),
      onFrame: (dt) => this.frame(dt),
      onPull: (share) => this.pull(share),
      onWheel: (px) => this.wheel(px),
      onTouch: () => (this.play(false), this.tell.onTouch()),
    });
    this.stage.zone("in").tint.value.set(1, 0.95, 0.87);
    this.stage.roofRise = 5;
    this.stage.roofSecs = 0.9;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.visible = false;
    this.ring.renderOrder = 8;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, -0.5), this.paint.material);
    this.floor.renderOrder = 6;
    this.floor.visible = this.me.group.visible = false;
    this.stage.scene.add(this.ring, this.floor, this.me.group);
  }
  private get middle() {
    const q = this.house;
    return at(q.x + q.w / 2, q.d / 2, floorOf(this.choice.house) + 1);
  }
  private get file() {
    return this.stage.file as unknown as File;
  }
  private get house() {
    return HOUSE[this.choice.house];
  }
  private get solid() {
    return this.file.SOLID[`${this.choice.house}_${this.choice.loft}`] ?? [];
  }
  private meltOf(part: string) {
    let m = this.melts.get(part);
    if (!m) this.melts.set(part, (m = { value: 1 }));
    return m;
  }
  /** Everything on show for a choice. The other two houses stay as they are. */
  private wanted(c = this.choice) {
    const k = `${c.house}_${c.loft}`;
    const list = [...ALWAYS, ...(Object.keys(HOUSE) as HouseId[]).map((h) => `roof_${h}_${h === c.house ? c.loft : "now"}`), `glass_${k}`, `glass_in_${k}`, `in_${k}`, `in_${k}_props`];
    const have = this.stage?.file?.parts;
    return have ? list.filter((p) => p in have) : list;
  }

  async start(onProgress: (s: number) => void) {
    const s = this.stage;
    await s.start((p) => onProgress(p * 0.8));
    await s.trees(this.file.TREES.map(([x, y, size, kind]) => ({ x, y, size, kind })).concat(beyond()));
    await s.field("grass", 1.75, 2.6, [70, 130]);
    await this.dress();
    this.light(true);
    // The old loft takes no pictures of itself, so what those need can wait for the first new one.
    await s.warm((p) => onProgress(0.8 + 0.18 * p), false);
    this.fit();
    this.near(0);
    await s.warm(() => {}, false);
    // Let everything come to rest before anyone sees it, the trees that step aside above all.
    for (let i = 0; i < 60; i++) s.step(0.05);
    onProgress(1);
    if (!this.gone) s.go();
  }
  dispose() {
    this.gone = true;
    this.stage.dispose();
  }

  // ---- changing the house and the loft

  async set(change: Partial<Choice>) {
    this.play(false);
    const next = (this.want = { ...this.want, ...change });
    const turn = ++this.turn;
    this.tell.onBusy(true);
    try {
      const s = this.stage;
      await Promise.all([...this.wanted(next).map((p) => s.need(p)), ...skins(next).map((k) => this.skin(k))]);
      await s.warm(() => {});
      if (turn !== this.turn || this.gone) return;
      const was = this.choice;
      const moved = next.house !== was.house;
      const swap = moved || next.loft !== was.loft;
      // The old roof goes up before the new one comes down.
      if (swap && !moved) {
        s.roofTo = 1;
        this.busy = true;
        s.wake();
        while (s.roof < 1 && turn === this.turn && !this.gone) await new Promise((r) => setTimeout(r, 30));
      }
      if (turn !== this.turn || this.gone) return;
      const last = this.at === this.stops().length - 1;
      this.choice = next;
      if (last) this.at = this.stops().length - 1;
      await this.dress();
      if (!swap) return;
      this.fit();
      this.rail = undefined;
      if (moved) {
        this.busy = false;
        this.near(0);
        s.roof = s.roofTo = 0;
        this.settle();
        s.flyTo(s.orbitView(), [], Math.min(2.2, 1 + Math.abs(HOUSE[next.house].x - HOUSE[was.house].x) / 30), "orbit");
      } else if (s.mode === "stand" || s.mode === "rail") {
        const stops = this.stops();
        this.near(Math.min(Math.max(this.at, 2), stops.length - 2));
        s.place(this.lay());
      } else this.near(this.at);
      this.busy = false;
      s.wake();
    } finally {
      if (turn === this.turn) {
        this.busy = false;
        this.tell.onBusy(false);
      }
    }
  }
  private busy = false;

  private skin(k: keyof typeof SKIN) {
    const d = this.stage.file.mats[SKIN[k][0]];
    return Promise.all([this.stage.tex(d.map!, true), d.nor && this.stage.bumpy("cover") ? this.stage.tex(d.nor, false) : null, this.stage.tex(d.arm!, false)]);
  }
  /** Lays the chosen covering on the roof and hangs the chosen walls on its dormer. The other houses keep what they have. */
  private async dress() {
    const s = this.stage;
    for (const h of Object.keys(HOUSE) as HouseId[]) {
      const mine = h === this.choice.house;
      const cover = mine ? this.choice.cover : TODAY[h];
      const root = s.parts.get(`roof_${h}_${mine ? this.choice.loft : "now"}`);
      const on: Record<string, keyof typeof SKIN> = { cover, cheek: mine && this.choice.walls !== "match" ? this.choice.walls : cover };
      const done = new Set<THREE.Material>();
      const list: THREE.MeshStandardMaterial[] = [];
      root?.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m && !done.has(m)) (done.add(m), list.push(m));
      });
      for (const m of list) {
        if (m.name === "ridge") m.color.setRGB(...(SKIN[cover][2] as [number, number, number]));
        const k = on[m.name];
        if (!k) continue;
        const [map, nor, arm] = await this.skin(k);
        const look = s.file.mats[SKIN[k][0]];
        const cut = (t: THREE.Texture) => {
          const c = t.clone();
          c.repeat.setScalar(TILE / SKIN[k][1]);
          c.needsUpdate = true;
          return c;
        };
        [m.map, m.roughnessMap].forEach((t) => t?.userData.cut && t.dispose());
        m.map = cut(map!);
        m.map.userData.cut = true;
        if (m.normalMap && nor) m.normalMap = cut(nor);
        m.roughnessMap = cut(arm!);
        m.roughnessMap.userData.cut = true;
        m.color.setRGB(...(look.color as [number, number, number]));
        m.roughness = look.rough;
        m.metalness = look.metal;
        m.envMap = s.sheen;
      }
    }
    s.wake();
  }

  /** Shows the parts for this choice and sets the paint and the little person on its floor. */
  private fit() {
    const s = this.stage;
    const on = this.wanted();
    const { house: h, loft: t } = this.choice;
    for (const [n, o] of s.parts) if (n in s.file.parts) o.visible = on.includes(n);
    // Only this house's roof comes off.
    s.lifts.length = 0;
    for (const [n, o] of s.parts) {
      const mine = n.includes(`_${h}_${t}`);
      o.traverse((q) => {
        if (!q.name.startsWith("lift") || (q.parent && q.parent.name.startsWith("lift"))) return;
        q.userData.y ??= q.position.y;
        if (mine) s.lifts.push(q);
        else ((q.position.y = q.userData.y), (q.visible = true));
      });
      if (!mine) this.meltOf(n).value = 1;
    }
    this.settle();
    const q = this.house;
    const [x0, y0, z] = [q.x, 0, floorOf(h)];
    const W = Math.round(q.w * 20);
    const H = Math.round(q.d * 20);
    const data = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data[(j * W + i) * 4] = Math.round(100 * Math.min(2.55, headroom(h, t, (i + 0.5) / 20, (j + 0.5) / 20)));
    const map = new THREE.DataTexture(data, W, H);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    this.paint.uniforms.high.value?.dispose();
    this.paint.uniforms.high.value = map;
    this.floor.position.copy(at(x0, y0, z + (t === "now" ? 0.05 : 0.018)));
    this.floor.scale.set(q.w, 1, q.d);
    this.paint.uniforms.you.value = this.tall;
    // The person waits in the roomiest clear place near the middle.
    if (!clear(h, t, ...this.spot, this.solid) || headroom(h, t, ...this.spot) < this.tall) this.spot = this.roomy();
    this.stand();
    if (t !== "now") s.probe("in", at(q.x + q.w * 0.5, q.d * 0.58, z + 1.4), at(q.x + 0.15, q.d - 0.6, z), at(q.x + q.w - 0.15, 1.6, z + 2.4));
  }
  /** Puts the roof where it should be without waiting for a frame. */
  private settle() {
    const s = this.stage;
    for (const o of s.lifts) {
      o.position.y = o.userData.y + s.roof * s.roofRise;
      o.visible = s.roof < 0.99;
    }
    if (s.roof === 0) melt.value = 1;
    this.fade();
  }
  private lit = 2;
  private fade() {
    // With the roof on, a loft has the light its windows let in. With it off, the sun falls straight in.
    const z = this.stage.zone("in");
    const open = 1 - melt.value;
    z.lamp.value = open;
    z.gain.value = this.lit + (1.1 - this.lit) * open;
    const { house: h, loft: t } = this.choice;
    for (const n of [`roof_${h}_${t}`, `in_${h}_${t}`]) this.meltOf(n).value = melt.value;
  }
  private roomy(): Pt {
    const { house: h, loft: t } = this.choice;
    const q = HOUSE[h];
    let best: Pt = [q.w / 2, q.d / 2];
    let score = -Infinity;
    for (let x = 0.5; x < q.w; x += 0.15)
      for (let y = 1; y < q.d - 0.5; y += 0.15) {
        if (![[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([i, j]) => clear(h, t, x + i, y + j, this.solid))) continue;
        const v = Math.min(headroom(h, t, x, y), 2.4) * 4 - Math.hypot(x - q.w * 0.6, y - q.d * 0.58);
        if (v > score) [best, score] = [[x, y], v];
      }
    return best;
  }
  /** Stands the little person on its spot. */
  private stand() {
    const { house: h, loft: t } = this.choice;
    this.me.tall(this.tall);
    this.me.group.position.copy(at(this.house.x + this.spot[0], this.spot[1], floorOf(h) + (t === "now" ? 0.035 : 0)));
    this.tell.onHere({ x: this.spot[0], y: this.spot[1], high: headroom(h, t, ...this.spot) });
    this.stage.wake();
  }
  /** Where the little person's head is on the screen. */
  head() {
    if (this.stops()[this.at].id !== "off" || this.stage.roof < 0.8 || this.stage.mode === "fly") return null;
    return this.stage.toScreen(this.me.group.position.clone().setY(this.me.group.position.y + this.tall + 0.12));
  }

  /** You, this tall. */
  grow(m: number) {
    this.tall = m;
    this.paint.uniforms.you.value = m;
    this.stand();
    const s = this.stage;
    if (s.mode === "stand") this.lastHere = "";
    // The walk is at your own eye level.
    if (this.rail && s.mode !== "rail") this.rail = undefined;
    s.wake();
  }
  private eye(x: number, y: number) {
    const { house: h, loft: t } = this.choice;
    return floorOf(h) + Math.max(0.75, Math.min(this.tall - 0.11, headroom(h, t, x, y) - 0.1));
  }

  private light(now = false) {
    const s = this.stage;
    const id = this.stops()[this.at].id;
    const room = id === "room";
    const raw = this.choice.loft === "now";
    s.gain("out", room ? 1.35 : id === "back" ? 1.6 : 1.08, now);
    s.gain("sky", room ? 1.15 : 1, now);
    this.lit = raw ? 6 : (LIT[`${this.choice.house}_${this.choice.loft}`] ?? 3.5) * (room ? 1 : 0.75);
  }

  // ---- the places, and the one walk through them

  stops(): Stop[] {
    const { house: h, loft: t } = this.choice;
    const rooms: Stop[] = t === "now" ? [{ id: "room", name: "Up in the loft" }] : [{ id: "room", name: "Inside the loft" }, ...(t === "hip" ? [{ id: "room", name: "Shower room" } as Stop] : []), { id: "room", name: h !== "terrace" && t === "light" ? "Looking back" : "By the window" }];
    return [{ id: "street", name: "From the street" }, { id: "off", name: "With the roof off" }, ...rooms, { id: "back", name: "From the garden" }];
  }
  /** Where to stand for each stop inside, and what to look at: x, y, then x, y and height. */
  private places(): { p: Pt; l: [number, number, number]; fov: number; way?: Pt[] }[] {
    const { house: h, loft: t } = this.choice;
    const k = `${h}_${t}`;
    const now = { terrace: [{ p: [3.3, 5.0], l: [1.2, 2.6, 0.7], fov: 74 }], semi: [{ p: [4.3, 5.3], l: [1.6, 2.9, 0.7], fov: 74 }], detached: [{ p: [6.6, 5.2], l: [3.2, 3.2, 0.7], fov: 74 }] } as Record<HouseId, { p: Pt; l: [number, number, number]; fov: number }[]>;
    if (t === "now") return now[h];
    // A phone held upright sees too little of a small room to take in both sides, so it gets the window.
    const thin = this.stage.camera.aspect < 0.8;
    const all: Record<string, { p: Pt; l: [number, number, number]; fov: number; way?: Pt[] }[]> = {
      terrace_light: [{ p: [3.5, 4.0], l: [1.3, 6.4, 0.9], fov: 74 }, { p: [3.7, 4.95], l: [1.5, 2.0, 0.8], fov: 74 }],
      terrace_dormer: [{ p: [3.7, 3.6], l: [2.3, 7.9, 1.15], fov: 76 }, { p: [3.7, 6.5], l: [1.8, 1.9, 0.75], fov: 76 }],
      terrace_mansard: [{ p: [3.7, 3.2], l: [2.0, 7.8, 1.0], fov: 76 }, { p: [3.9, 6.6], l: [1.7, 1.0, 0.95], fov: 76 }],
      semi_light: [{ p: [1.5, 4.0], l: [3.4, 6.8, 0.9], fov: 74 }, { p: [1.5, 4.75], l: [3.6, 2.0, 0.85], fov: 74 }],
      semi_dormer: [{ p: [1.55, 4.0], l: [1.7, 8.0, 1.2], fov: 76 }, { p: [1.0, 6.3], l: [3.3, 2.0, 0.85], fov: 76 }],
      semi_hip: [{ p: [1.5, 3.4], l: [2.9, 8.0, 1.1], fov: 76 }, { p: [4.72, 5.35], l: [thin ? 4.98 : 5.35, 7.4, 0.85], fov: 80, way: [[3.7, 5.4]] }, { p: [1.6, 6.6], l: [4.2, 1.8, 0.85], fov: 76, way: [[3.7, 5.4]] }],
      detached_light: [{ p: [6.0, 4.9], l: [2.9, 2.3, 0.8], fov: 74 }, { p: [4.2, 4.6], l: [7.6, 3.6, 0.85], fov: 74 }],
      detached_dormer: [{ p: [4.5, 4.55], l: [5.3, 8.0, 1.2], fov: 76 }, { p: [5.3, 6.4], l: [3.0, 2.0, 0.8], fov: 76 }],
      detached_hip: [{ p: [7.3, 4.9], l: [2.0, 2.6, 0.75], fov: 76 }, { p: [8.6, 5.15], l: [9.15, 7.4, 0.8], fov: 80, way: [[7.6, 4.2], [8.5, 4.25]] }, { p: [1.0, 5.0], l: [6.6, 3.0, 0.95], fov: 76, way: [[8.5, 4.25], [7.4, 4.25], [5.6, 4.95]] }],
    };
    return all[k];
  }
  private eyeAt(p: Pt) {
    return at(this.house.x + p[0], p[1], this.eye(...p));
  }
  /** Where you turn round the house from, for each of the views from outside. */
  private outside(id: Stop["id"], az?: number): View {
    const s = this.stage;
    const q = this.house;
    const o = s.opts.orbit;
    const x = q.x + q.w / 2;
    const z = floorOf(this.choice.house);
    const wide = q.w > 8 ? 1.12 : 1;
    if (id === "off") {
      o.target.copy(at(x, q.d / 2 + 0.1, z + 0.5));
      Object.assign(o, { az: az ?? -0.42, el: 0.86, dist: 14 * wide, min: 6 });
    } else if (id === "back") {
      o.target.copy(at(x, q.d - 1.5, 4.9));
      Object.assign(o, { az: az ?? Math.PI - 0.42, el: 0.24, dist: 15.5 * wide, min: 8 });
    } else {
      o.target.copy(at(x, 3.4, 4.7));
      Object.assign(o, { az: az ?? -0.36, el: 0.06, dist: 23.5, min: 8 });
    }
    return s.orbitView();
  }
  private lay() {
    const s = this.stage;
    const stops = this.stops();
    const id = stops[this.at].id;
    const here = s.mode === "orbit" ? { pos: s.camera.position.clone(), look: s.camera.position.clone().addScaledVector(s.camera.getWorldDirection(new THREE.Vector3()), s.camera.position.distanceTo(s.opts.orbit.target)) } : null;
    const az = here ? Math.atan2(here.pos.x - here.look.x, here.pos.z - here.look.z) : undefined;
    const out = (v: { pos: THREE.Vector3; look: THREE.Vector3 }, stop = false): Key => ({ pos: v.pos, look: v.look, fov: 60, out: true, stop, pace: 0.55 });
    // The roof comes off on whichever side you are looking from, so there is no need to go round first.
    const front = id === "street" || id === "off" ? az : undefined;
    const street = out(id === "street" && here ? here : this.outside("street", front !== undefined && Math.abs(front) < 1.2 ? front : undefined), true);
    const off = out(id === "off" && here ? here : this.outside("off", front), true);
    const garden = this.outside("back");
    const back = out(id === "back" && here ? here : garden, true);
    const rooms = this.places().flatMap((r): Key[] => {
      const look = at(this.house.x + r.l[0], r.l[1], floorOf(this.choice.house) + r.l[2]);
      return [...(r.way ?? []).map((w): Key => ({ pos: this.eyeAt(w), look, fov: 72 })), { pos: this.eyeAt(r.p), look, fov: r.fov, stop: true }];
    });
    const q = this.house;
    const last = rooms[rooms.length - 1];
    const first = rooms[0];
    const z = floorOf(this.choice.house);
    const mid = at(q.x + q.w / 2, q.d / 2, z + 0.6);
    // Straight down through where the roof was, and straight up and back out the same way.
    const drop: Key = { pos: first.pos.clone().lerp(off.pos, 0.3).setY(z + 3.6), look: first.look.clone().lerp(mid, 0.35), fov: 66, out: false };
    const rise: Key = { pos: last.pos.clone().lerp(back.pos, 0.16).setY(z + 3.9), look: last.look.clone().lerp(mid, 0.5), fov: 64, out: false };
    const round: Key[] = [];
    if (id === "back" && here) {
      // From wherever you have wandered to, over the top of the roof and never through it.
      const a = Math.atan2(garden.pos.x - garden.look.x, garden.pos.z - garden.look.z);
      const gap = Math.atan2(Math.sin(az! - a), Math.cos(az! - a));
      if (Math.abs(gap) > 0.9) round.push(out({ pos: garden.look.clone().add(new THREE.Vector3(Math.sin(a + gap * 0.7) * 7, 10, Math.cos(a + gap * 0.7) * 7)), look: garden.look }));
    }
    this.rail = new Rail([street, off, drop, ...rooms, rise, ...round, back]);
    this.rail.set(this.rail.stops[this.at]);
    // Where along it the camera goes in under the roof, and comes out again.
    const r = this.rail;
    const n = r.stops.length;
    const under = (p: number) => r.pose(p)[1] < z + 2.35;
    let [a, b] = [r.stops[2], r.stops[n - 2]];
    while (a > r.stops[1] && under(a)) a -= 0.05;
    while (b < r.stops[n - 1] && under(b)) b += 0.05;
    this.open = [r.stops[1], a, b, r.stops[n - 1]];
    this.outside(stops[this.at].id, az);
    return r;
  }
  /** How far off the roof should be, from how far along the walk you are. */
  private lid() {
    const r = this.rail;
    if (this.busy) return 1;
    if (!r || this.stage.mode !== "rail") return this.stops()[this.at].id === "off" ? 1 : 0;
    const [off, a, b, end] = this.open;
    const s = r.s;
    const n = r.stops.length;
    const go = (from: number, to: number) => THREE.MathUtils.smoothstep(s, from, to);
    if (s < a) return go(off * 0.25, off * 0.8);
    if (s < b) return Math.max(1 - go(a, a + (r.stops[2] - a) * 0.9 + 0.01), go(r.stops[n - 2] + 0.05, b - 0.05));
    return 1 - go(b + (end - b) * 0.45, b + (end - b) * 0.85);
  }
  private aboard() {
    const s = this.stage;
    if (s.mode === "fly") return null;
    this.ring.visible = false;
    this.path = [];
    if (s.mode === "orbit" || !this.rail) this.lay();
    s.board(this.rail!);
    return this.rail!;
  }
  private near(i: number) {
    this.at = i;
    const id = this.stops()[i].id;
    if (this.stage.mode !== "orbit" || i === 0) this.outside(id);
    this.light();
    this.lastHere = "";
    if (id === "off") this.stand();
    else if (id !== "room") this.tell.onHere(null);
    this.tell.onStop(i);
  }
  private along() {
    const r = this.rail;
    if (!r || this.stage.mode !== "rail") return;
    const gap = (i: number) => Math.abs(r.stops[i] - r.s);
    let best = Math.min(this.at, r.stops.length - 1);
    r.stops.forEach((_, i) => gap(i) < gap(best) - 0.3 && (best = i));
    if (best !== this.at) this.near(best);
  }
  private pull(share: number | null) {
    if (share === null) return this.rail?.release();
    this.aboard()?.push(share * SWIPE, true);
  }
  private wheel(px: number) {
    this.aboard()?.push(px * WHEEL, false);
  }
  go(i: number) {
    const r = this.aboard();
    if (!r || i < 0 || i >= r.stops.length) return;
    r.glide(r.stops[i], Math.max(3.6, Math.abs(r.stops[i] - r.s) / 2.8));
    this.stage.wake();
  }
  visit(i: number) {
    this.play(false);
    this.go(i);
  }
  /** Moves the picture into the space the controls leave. */
  tuck(away: boolean) {
    this.stage.aside = away ? 0.35 : 1;
    this.stage.wake();
  }

  // ---- showing itself round

  private playing = false;
  private rest = 0;
  play(on: boolean) {
    if (this.playing === on) return;
    this.playing = on;
    this.rest = 0;
    this.tell.onPlay(on);
    if (on) this.setOff();
    else if (this.stage.mode === "rail") this.rail?.push(0, false);
    this.stage.wake();
  }
  private setOff() {
    if (this.at === this.stops().length - 1) {
      if (this.stage.mode !== "orbit") return;
      this.near(0);
      const over: View = { pos: at(this.house.x + this.house.w / 2 - 5, 3, 21), look: at(this.house.x + this.house.w / 2, 3.4, 5) };
      return this.stage.flyTo(this.outside("street"), [over], 3, "orbit");
    }
    const r = this.aboard();
    r?.glide(r.stops[this.at + 1], 1.9);
  }
  private show(dt: number) {
    if (!this.playing) return;
    const s = this.stage;
    s.wake();
    if (s.mode === "rail" || s.mode === "fly") return;
    s.drift(dt);
    if ((this.rest += dt) < 1.6) return;
    this.rest = 0;
    this.setOff();
  }

  // ---- pointing at things

  private ground(ray: THREE.Ray): Pt | null {
    const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorOf(this.choice.house)), new THREE.Vector3());
    if (!p) return null;
    const q: Pt = [p.x - this.house.x, -p.z];
    return clear(this.choice.house, this.choice.loft, ...q, this.solid) ? q : null;
  }
  /** Which house a ray meets first. */
  private hit(ray: THREE.Ray): HouseId | null {
    let best: HouseId | null = null;
    let far = Infinity;
    for (const h of Object.keys(HOUSE) as HouseId[]) {
      const q = HOUSE[h];
      const p = ray.intersectBox(new THREE.Box3(at(q.x, q.d, 0), at(q.x + q.w, -0.6, q.eaves + ridge(h) * 0.85)), new THREE.Vector3());
      const d = p ? p.distanceTo(ray.origin) : Infinity;
      if (d < far) [best, far] = [h, d];
    }
    return best;
  }
  private hover(ray: THREE.Ray | null) {
    const s = this.stage;
    const id = this.stops()[this.at].id;
    const f = ray && ((s.mode === "stand" && id === "room") || (s.mode === "orbit" && id === "off")) ? this.ground(ray) : null;
    const was = this.ring.visible;
    this.ring.visible = !!f;
    if (f) this.ring.position.copy(at(this.house.x + f[0], f[1], floorOf(this.choice.house) + 0.03));
    s.renderer.domElement.style.cursor = f || (ray && s.mode === "orbit" && id !== "off" && this.hit(ray)) ? "pointer" : "grab";
    if (was || f) s.wake();
  }
  onHouse?: (h: HouseId) => void;
  private tap(ray: THREE.Ray) {
    const s = this.stage;
    const id = this.stops()[this.at].id;
    if (s.mode === "orbit" && id === "off") {
      const f = this.ground(ray);
      if (f) ((this.spot = f), this.stand());
      return;
    }
    if (s.mode === "orbit") {
      const h = this.hit(ray);
      if (h === this.choice.house) return this.go(id === "back" ? this.at - 1 : 1);
      if (h) this.onHouse?.(h);
      return;
    }
    if (s.mode !== "stand" || id !== "room") return;
    const f = this.ground(ray);
    if (f) this.walkTo(f);
  }
  private walkTo(to: Pt) {
    const p = this.stage.standing;
    this.path = walk(this.choice.house, this.choice.loft, [p.x - this.house.x, -p.z], to, this.solid);
    if (this.stage.still && this.path.length) this.path = [this.path[this.path.length - 1]];
    this.stage.wake();
  }
  key(k: string) {
    const s = this.stage;
    if (k === "Escape" && this.at) return (this.visit(0), true);
    if (k === "PageDown" || k === "PageUp") return (this.visit(this.at + (k === "PageDown" ? 1 : -1)), true);
    if (s.mode !== "stand") return false;
    this.play(false);
    if (k === "ArrowLeft" || k === "ArrowRight") return (s.turn(k === "ArrowLeft" ? 0.26 : -0.26), true);
    const step = k === "ArrowUp" ? 0.4 : k === "ArrowDown" ? -0.4 : 0;
    if (!step) return false;
    const p = s.standing;
    const f: Pt = [p.x - Math.sin(s.facing) * step - this.house.x, -(p.z - Math.cos(s.facing) * step)];
    if (clear(this.choice.house, this.choice.loft, ...f, this.solid)) this.path = [f];
    s.wake();
    return true;
  }

  private lastHere = "";
  private frame(dt: number) {
    const s = this.stage;
    this.along();
    this.show(dt);
    const lid = this.lid();
    if (Math.abs(lid - s.roofTo) > 0.001) ((s.roofTo = lid), s.wake());
    this.fade();
    // The bare bulb hangs just outside a sloping end, so what is in the old loft shows only with the roof off or from inside.
    if (this.choice.loft === "now") {
      const old = s.parts.get(`in_${this.choice.house}_now_props`);
      if (old) old.visible = s.roof > 0.02 || s.mode === "stand" || s.camera.position.distanceTo(this.middle) < 6.5;
    }
    const id = this.stops()[this.at].id;
    this.me.group.visible = s.roof > 0.55 && id !== "room" && s.mode !== "fly";
    const on = id === "room" ? 0.55 : 1;
    const u = this.paint.uniforms.on;
    const want = (id === "room" || s.roof > 0.5) && this.marks ? on : 0;
    if (Math.abs(u.value - want) > 0.004) ((u.value += (want - u.value) * (1 - Math.exp(-dt * 5))), s.wake());
    else u.value = want;
    this.floor.visible = u.value > 0.004;
    if (s.mode === "stand" && id === "room") {
      const c = s.camera.position;
      const [x, y] = [c.x - this.house.x, -c.z];
      if (this.path.length) {
        const n = this.path[0];
        s.walkTo(at(this.house.x + n[0], n[1], s.standing.y));
        if (Math.hypot(n[0] - x, n[1] - y) < (this.path.length > 1 ? 0.28 : 0.04)) this.path.shift();
        s.wake();
      }
      // Your head goes down as the ceiling does.
      s.standing.y = this.eye(x, y);
      this.here(x, y);
    } else if (s.mode === "rail" && id === "room") this.here(s.camera.position.x - this.house.x, -s.camera.position.z);
    this.onLabels?.();
  }
  private here(x: number, y: number) {
    const high = headroom(this.choice.house, this.choice.loft, x, y);
    const say = high.toFixed(2);
    if (say === this.lastHere) return;
    this.lastHere = say;
    this.tell.onHere({ x, y, high });
  }
  private marks = true;
  mark(on: boolean) {
    this.marks = on;
    this.stage.wake();
  }

  /** A picture of the loft, for the enquiry. */
  picture() {
    this.stage.render();
    const from = this.stage.renderer.domElement;
    const c = document.createElement("canvas");
    [c.width, c.height] = [720, 420];
    const k = Math.max(c.width / from.width, c.height / from.height);
    c.getContext("2d")!.drawImage(from, (c.width - from.width * k) / 2, (c.height - from.height * k) * 0.42, from.width * k, from.height * k);
    return c.toDataURL("image/jpeg", 0.86);
  }
}

const skins = (c: Choice): (keyof typeof SKIN)[] => [c.cover, ...(hasDormer(c) && c.walls !== "match" ? [c.walls] : [])];
/** Trees past the last street. */
function beyond() {
  const n = 40;
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + rnd() * 0.8) / n) * Math.PI * 2;
    const r = 62 + rnd() * 26;
    return { x: Math.cos(a) * r, y: 8 + Math.sin(a) * r, size: 0.6 + rnd() * 0.4, kind: rnd() < 0.5 ? 0 : 1 };
  });
}
export type { LoftId };
