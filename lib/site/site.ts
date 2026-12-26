import * as THREE from "three";
import { Rail, type Key } from "@/lib/live3d/rail";
import { Stage, at, type View } from "@/lib/live3d/stage";
import { Crane, type Hold } from "./crane";
import { JOBS, placed, type Job, type Note } from "./jobs";
import { every, fly, long } from "./path";
import { CRANE, type P3 } from "./plan";
import { dot, thin } from "./thin";
import { Traffic } from "./traffic";
import { trees, world, type Shared } from "./world";

const SWIPE = 10;
const WHEEL = 0.018;
/** How much scrolling a flight between two jobs is worth, however far it is. */
const LEG = 5.5;
/** Outside, the jobs, and outside again at the end. */
export const LAST = JOBS.length + 1;
type Tell = { onStop: (i: number) => void; onPlay: (on: boolean) => void; onMoving: (on: boolean) => void; onLand: (seconds: number) => void };
export type Pin = { x: number; y: number; name: string; id: number };

const v = (p: P3) => at(p[0], p[1], p[2]);
const back = (p: THREE.Vector3): P3 => [p.x, -p.z, p.y];

export class Site {
  readonly stage: Stage;
  readonly crane = new Crane();
  private u: Shared = { cloud: { value: null as unknown as THREE.Texture }, time: { value: 0 } };
  private top = new THREE.Group();
  private load?: THREE.Object3D;
  private ropes: THREE.Mesh[] = [];
  private at = 0;
  private lit = false;
  private traffic?: Traffic;

  constructor(
    host: HTMLElement,
    private tell: Tell,
  ) {
    this.stage = new Stage(host, {
      base: "/scenes/site-jobs/",
      zoneOf: (p) => (/^office/.test(p) ? "office" : /^l3/.test(p) ? "third" : "out"),
      sun: at(-0.42, -0.8, 0.85),
      middle: at(0, 0, 0),
      skyRadius: 100,
      bare: true,
      film: { glow: 0.32, from: 0.94, darks: new THREE.Vector3(0, 0.004, 0.014), lights: new THREE.Vector3(0.018, 0.008, -0.012), punch: 0.1, edge: 0.12 },
      coat: { cat: 0.55, haty: 0.8, hatb: 0.8, hatw: 0.8, site_van: 0.9, site_pickup: 0.9, bluem: 0.4, crane_w: 0.3, mug: 0.6 },
      worn: { mud: [0.42, 5], gravel: [0.3, 4], road: [0.3, 5], conc_f: [0.26, 2.6], conc: [0.2, 3], brick: [0.24, 2.6], cabin: [0.12, 2], hoard: [0.14, 3], ply: [0.3, 1.8], board: [0.3, 1.6], phen: [0.3, 2.2], cat: [0.2, 0.9], tc: [0.2, 2] },
      // Rain in the night: puddles in the mud and on the road, and the office floor has been mopped.
      floor: { on: { mud: { gloss: 0.1, blur: 2.4, wet: { value: 0.75 } }, gravel: { gloss: 0.1, blur: 2.4, wet: { value: 0.6 } }, road: { gloss: 0.12, blur: 2.4, wet: { value: 0.6 } }, floor_o: { gloss: 0.42, blur: 2.6 } }, at: () => this.level() },
      reach: { far: 6000, near: () => (this.stage.mode === "orbit" ? 2 : this.close() ? 0.06 : 0.3) },
      // The trees here are too low to hide anything, so none has to step aside.
      wide: 0.01,
      shift: (a) => (a > 1.1 ? [0.07, 0.02] : [0, -0.07]),
      orbit: { target: at(-1, -7, 17), dist: 96, min: 55, max: 130, far: 158, az: -0.3, el: 0.16, low: 0.07, high: 1.0, tall: 58 },
      onTap: (r) => this.tap(r),
      onHover: () => void (this.stage.renderer.domElement.style.cursor = "grab"),
      onFrame: (dt) => this.frame(dt),
      onPull: (share) => this.pull(share),
      onWheel: (px) => this.aboard()?.push(px * WHEEL, false),
      onTouch: () => ((this.idle = 0), this.play(false)),
    });
  }
  /** The floor to show things in: the office's when you are in it, and the ground when you can see the puddles. */
  private level() {
    const p = this.stage.camera.position;
    // From right across the road the puddles are a few dots each, and the whole town would be drawn twice for them.
    if (this.stage.mode === "orbit") return null;
    if (p.x > -14 && p.x < -2 && p.z > 23 && p.z < 29 && p.y > 3 && p.y < 5.6) return 3.05;
    return p.y < 9 || p.y > 22 ? 0 : null;
  }
  /** Whether something could be right in front of your nose. */
  private close() {
    const p = this.stage.camera.position;
    return JOBS.some((j) => v(placed(j, this.crane.turn).pos).distanceTo(p) < 4);
  }

  async start(onProgress: (s: number) => void) {
    const s = this.stage;
    await s.start((p) => onProgress(p * 0.8));
    const cloud = (await s.tex("yard_cloud", false)).clone();
    cloud.flipY = true;
    cloud.wrapT = THREE.ClampToEdgeWrapping;
    cloud.needsUpdate = true;
    this.u.cloud.value = cloud;
    s.scene.add(world(this.u, s.phone));
    const [models, paint, mask] = await Promise.all([s.raw("cars"), s.tex("cars", true), s.tex("cars_mask", false)]);
    this.traffic = new Traffic(this.u, s.phone, models, paint, mask);
    s.scene.add(this.traffic.group);
    await s.trees(trees());
    // The top of the crane turns on the mast, and takes its cab with it.
    this.top.position.copy(at(CRANE.x, CRANE.y, 0));
    this.top.add(s.parts.get("slew_props")!, s.parts.get("glass_cab")!);
    s.scene.add(this.top);
    this.load = s.parts.get("load_props")!;
    const file = s.file as unknown as { THIN: Record<string, number> };
    for (const [name, r] of Object.entries(file.THIN)) for (const m of s.mats.get(name) ?? []) thin(m, r);
    const rope = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.055, 0.065) });
    thin(rope, 0.014);
    for (const side of [-0.3, 0.3]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6, 1, true), rope);
      m.frustumCulled = false;
      m.userData.side = side;
      this.ropes.push(m);
      s.scene.add(m);
    }
    for (const [z, g] of [["out", 1.55], ["third", 1.5], ["office", 1.75]] as const) s.gain(z, g, true);
    this.hang();
    await s.warm((p) => onProgress(0.8 + 0.18 * p));
    s.probe("office", at(-7.5, -26, 4.7), at(-13.9, -23.1, 3.05), at(-2.1, -28.9, 5.55));
    this.lit = true;
    onProgress(1);
    s.go();
  }
  dispose() {
    this.stage.dispose();
  }

  /** Puts the crane, its ropes and its load where they have got to. */
  private hang() {
    const c = this.crane;
    this.top.rotation.y = c.turn;
    const hook = at(c.x, c.y, c.hook);
    this.load!.position.copy(hook);
    this.load!.rotation.y = c.turn;
    const [ax, ay] = c.anchor;
    for (const m of this.ropes) {
      const k = m.userData.side as number;
      const [dx, dy] = [Math.cos(c.turn) * k, Math.sin(c.turn) * k];
      const a = at(ax + dx, ay + dy, CRANE.jib);
      const b = at(c.x + dx, c.y + dy, c.hook + 1.35);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.scale.y = a.distanceTo(b);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.sub(b).normalize());
    }
  }

  // ---- getting about

  private rail?: Rail;
  /** A flight of its own for when you ask for a job by name: straight there from where you are. */
  private trip?: { rail: Rail; from: number; to: number };
  private job(i: number): Job | undefined {
    const j = JOBS[i - 1];
    return j && placed(j, this.crane.turn);
  }
  private end(): View {
    const h = this.stage.orbitView();
    const pos = h.pos.clone().sub(h.look).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.85).add(h.look);
    return { ...h, pos: pos.setY(Math.min(pos.y, 26)) };
  }
  private stop(i: number): Key {
    const j = this.job(i);
    // On a tall screen the sticks are along the bottom, so the operator looks further down.
    const dip = j?.turns && this.stage.camera.aspect < 0.8 ? 4 : 0;
    if (j) return { pos: v(j.pos), look: v([j.look[0], j.look[1], j.look[2] - dip]), fov: j.fov, stop: true };
    const e = i ? this.end() : this.stage.orbitView();
    return { pos: e.pos, look: e.look, fov: 40, out: true, stop: true };
  }
  /** The keys between two places, without the places themselves. */
  private leg(from: P3, way: P3[], to: Key, b: Job | undefined): Key[] {
    const end = back(to.pos);
    const [out, inn] = [way, b ? [...b.way].reverse() : []];
    const [p, q] = [out[out.length - 1] ?? from, inn[0] ?? end];
    const line = [...out.slice(0, -1), ...fly(p, q, this.crane.turn), ...inn.slice(1)].filter((x, i, l) => !i || Math.hypot(x[0] - l[i - 1][0], x[1] - l[i - 1][1], x[2] - l[i - 1][2]) > 0.3);
    const whole = [from, ...line, end];
    const far = long(whole);
    const pace = Math.min(1, LEG / far);
    const pts = every(line, Math.max(1.4, far / 14));
    const target = b ? v(b.look) : to.look;
    return pts.flatMap((x, i): Key[] => {
      const pos = v(x);
      if (pos.distanceTo(to.pos) < 0.5 || pos.distanceTo(v(from)) < 0.5) return [];
      const ahead = v(pts[Math.min(pts.length - 1, i + 2)] ?? end).sub(pos);
      if (ahead.length() < 0.01) ahead.copy(to.pos).sub(pos);
      const left = to.pos.distanceTo(pos);
      // Looks at where it is going, and round to the view as it gets there.
      const see = b ? to.pos.clone().sub(pos).normalize().multiplyScalar(left < 6 ? 0.6 : 1.2).add(ahead.normalize().multiplyScalar(0.5)).add(target.clone().sub(pos).normalize().multiplyScalar(left < 6 ? 1 : 0.35)) : target.clone().sub(pos);
      if (see.length() < 0.05) see.copy(target).sub(pos);
      see.normalize();
      see.y = THREE.MathUtils.clamp(see.y, -0.7, 0.55);
      return [{ pos, look: pos.clone().addScaledVector(see, 10), fov: b && left < 9 ? 64 : 52, pace, out: !b && left < far * 0.25 }];
    });
  }
  private lay() {
    const keys: Key[] = [];
    for (let i = 0; i <= LAST; i++) {
      const k = this.stop(i);
      if (i) keys.push(...this.leg(back(keys[keys.length - 1].pos), this.job(i - 1)?.way ?? [], k, this.job(i)));
      keys.push(k);
    }
    this.rail = new Rail(keys);
    this.rail.set(this.rail.stops[this.at]);
    return this.rail;
  }
  private plan(n: number) {
    const s = this.stage;
    const c = s.camera.position.clone();
    const dir = s.camera.getWorldDirection(new THREE.Vector3());
    const here = this.job(this.at);
    const inside = here && s.mode !== "orbit" && v(here.pos).distanceTo(c) < 3;
    const out = s.mode === "orbit";
    const first: Key = { pos: c, look: out ? s.orbitView().look : c.clone().addScaledVector(dir, 6), fov: out ? 40 : (here?.fov ?? 60), out };
    const to = this.stop(n);
    return new Rail([first, ...this.leg(back(c), inside ? here.way : [], to, this.job(n)), to]);
  }
  /** Off the short way and back on the tour, at whichever end of it you are. */
  private arrive() {
    const t = this.trip;
    if (!t || this.stage.mode === "rail") return;
    const [start, end] = [t.rail.s < 0.01, t.rail.s > t.rail.length - 0.01];
    if (!(start || end)) return;
    this.trip = this.rail = undefined;
    const i = end ? t.to : t.from;
    if (i !== this.at) this.tell.onStop((this.at = i));
  }
  private aboard() {
    const s = this.stage;
    if (s.mode === "fly" || !this.lit) return null;
    this.let();
    this.arrive();
    if (this.trip) return (s.board(this.trip.rail), this.trip.rail);
    if (s.mode === "orbit" || !this.rail || this.turned !== this.crane.turn) {
      const still = s.mode === "orbit" ? undefined : this.rail;
      this.lay();
      if (s.mode === "orbit" || !still) this.near();
      this.turned = this.crane.turn;
    }
    s.board(this.rail!);
    return this.rail!;
  }
  private turned = NaN;
  /** Outside, wherever you have turned to is where the tour starts from. */
  private near() {
    this.rail!.set(this.rail!.stops[this.at]);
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
    if (share === null) return (this.trip?.rail ?? this.rail)?.release();
    this.aboard()?.push(share * SWIPE, true);
  }
  go(i: number) {
    this.play(false);
    if (!this.lit) return;
    const n = THREE.MathUtils.clamp(i, 0, LAST);
    const s = this.stage;
    if (s.mode === "fly") return void (this.next = n);
    this.next = undefined;
    this.let();
    if (s.mode === "orbit" && (n === 0 || n === LAST)) {
      this.rail = this.trip = undefined;
      this.tell.onStop((this.at = n));
      return s.flyTo(n ? this.end() : s.orbitView(), [], 3, "orbit");
    }
    const from = s.mode === "rail" && this.trip ? this.trip.from : this.at;
    const rail = this.plan(n);
    this.rail = undefined;
    this.trip = { rail, from, to: n };
    this.tell.onStop((this.at = n));
    s.board(rail);
    rail.glide(rail.length, rail.length / 3.3);
    s.wake();
  }
  private next?: number;
  step(by: number) {
    this.go(this.at + by);
  }
  leave() {
    if (this.stage.mode !== "orbit" || this.at) this.go(0);
  }

  private playing = false;
  private rest = 0;
  play(on: boolean) {
    if (this.playing === on) return;
    this.playing = on;
    this.tell.onPlay(on);
    this.rest = 0;
    if (on) this.setOff();
    else if (this.stage.mode === "rail") this.stage.rail?.push(0, false);
    this.stage.wake();
  }
  private setOff() {
    if (this.at === LAST && this.stage.mode === "orbit") {
      this.tell.onStop((this.at = 0));
      return this.stage.flyTo(this.stage.orbitView(), [], 3, "orbit");
    }
    const r = this.aboard();
    if (!r) return;
    // One job at a time, with a look round at each.
    const to = r === this.rail ? (r.stops.find((q) => q > r.s + 0.05) ?? r.length) : r.length;
    r.glide(to, 1.9);
  }
  private show(dt: number) {
    if (!this.playing) return;
    const s = this.stage;
    s.wake();
    if (s.mode === "rail" || s.mode === "fly") return;
    s.drift(dt);
    if ((this.rest += dt) < 3.6) return;
    this.rest = 0;
    this.setOff();
  }
  private hung = 0;
  /** Nobody stops halfway through the air: carries on the way you were going, unless you had hardly set off. */
  private settle(dt: number) {
    const s = this.stage;
    const c = s.camera.position;
    const j = this.job(this.at);
    if (s.mode !== "stand" || this.playing || this.next !== undefined || (!this.trip && j && v(j.pos).distanceTo(c) < 1.2)) return void (this.hung = 0);
    s.wake();
    if ((this.hung += dt) < 0.5) return;
    this.hung = 0;
    if (this.trip) {
      const t = this.trip.rail;
      s.board(t);
      return t.glide(t.s < t.length * 0.2 ? 0 : t.length, 4);
    }
    const r = this.rail;
    if (!r) return this.go(this.at);
    const best = r.stops.reduce((a, b) => (Math.abs(b - r.s) < Math.abs(a - r.s) ? b : a));
    s.board(r);
    r.glide(best, 4);
  }

  // ---- the crane

  get driving() {
    return this.at === JOBS.length && this.stage.mode === "stand";
  }
  /** As good as arrived: the last few centimetres are the spring settling, and nobody should have to wait for them. */
  private there() {
    const r = this.trip?.rail ?? this.rail;
    return !!r && (this.trip ? Math.abs(r.s - (this.at === this.trip.to ? r.length : 0)) : Math.abs(r.s - r.stops[this.at])) < 0.12;
  }
  /** Leans on a stick, or lets go of it. */
  hold(h: Partial<Hold>) {
    if (this.at === JOBS.length && this.stage.mode === "rail" && this.there()) {
      const r = this.trip?.rail ?? this.rail!;
      r.set(this.trip ? r.length : r.stops[this.at]);
      this.stage.step(0);
    }
    if (this.crane.landed !== null || (!this.driving && (h.slew || h.hook))) return;
    Object.assign(this.crane.hold, h);
    this.idle = 0;
    this.play(false);
    this.stage.wake();
  }
  private let() {
    this.crane.hold = { slew: 0, hook: 0 };
  }
  again() {
    const was = this.crane.turn;
    this.crane.reset();
    this.carry(was);
    this.hang();
    this.stage.wake();
  }
  /** Takes whoever is in the cab round with it. */
  private carry(was: number) {
    if (!this.driving || was === this.crane.turn) return;
    const j = JOBS[JOBS.length - 1];
    this.stage.carry(v(placed(j, this.crane.turn).pos).sub(v(placed(j, was).pos)), this.crane.turn - was);
  }
  private work(dt: number) {
    const c = this.crane;
    const [was, done] = [c.turn, c.landed];
    const busy = c.step(dt);
    this.carry(was);
    this.hang();
    if (busy) this.stage.wake();
    if (done === null && c.landed !== null) this.tell.onLand(c.landed);
  }

  // ---- pointing at things

  private tap(ray: THREE.Ray) {
    if (this.stage.mode !== "orbit") return;
    let best = 0;
    let gap = 5;
    JOBS.forEach((_, i) => {
      const d = ray.distanceToPoint(v(this.job(i + 1)!.mark));
      if (d < gap) [best, gap] = [i + 1, d];
    });
    if (best) this.go(best);
  }
  key(k: string) {
    const s = this.stage;
    if (k === "Escape" && s.mode !== "orbit") return (this.leave(), true);
    if (k === "PageDown" || k === "PageUp") return (this.step(k === "PageDown" ? 1 : -1), true);
    if (s.mode !== "stand" || this.driving) return false;
    if (k === "ArrowLeft" || k === "ArrowRight") return (this.play(false), s.turn(k === "ArrowLeft" ? 0.26 : -0.26), true);
    return false;
  }
  /** Where the labels go: the jobs, from outside, or the things to point out where you are. */
  pins(): Pin[] {
    const s = this.stage;
    if (!this.lit || (s.mode !== "stand" && s.mode !== "orbit" && !this.there())) return [];
    const out = s.mode === "orbit";
    if (!out && this.trip && !this.there()) return [];
    const list: { name: string; at: P3 }[] = out ? JOBS.map((_, i) => ({ name: s.host.clientWidth < 600 ? JOBS[i].short : JOBS[i].name, at: this.job(i + 1)!.mark })) : (this.job(this.at)?.notes ?? []);
    const d = s.camera.getWorldDirection(new THREE.Vector3());
    return list.flatMap((n, id) => {
      const p = v(n.at);
      if (p.clone().sub(s.camera.position).normalize().dot(d) < 0.3) return [];
      const q = s.toScreen(p);
      return q ? [{ ...q, name: n.name, id }] : [];
    });
  }
  note(id: number): Note | undefined {
    return JOBS[this.at - 1]?.notes[id];
  }

  private moving = false;
  private idle = 0;
  onPins?: () => void;
  private frame(dt: number) {
    if (!this.lit) return;
    const s = this.stage;
    const high = s.renderer.domElement.height;
    dot.value = (2 * Math.tan(THREE.MathUtils.degToRad(s.camera.fov / 2))) / high;
    this.arrive();
    this.along();
    this.show(dt);
    this.work(dt);
    this.settle(dt);
    if (this.next !== undefined && s.mode !== "fly") this.go(this.next);
    if (!s.still) this.u.time.value += dt;
    const moving = (s.mode === "rail" && !this.there()) || s.mode === "fly";
    if (moving !== this.moving) this.tell.onMoving((this.moving = moving));
    this.traffic?.place(s.camera);
    this.onPins?.();
    // The traffic keeps moving. A phone that nobody has touched for a minute rests, to save its battery.
    this.idle = moving || this.playing ? 0 : this.idle + dt;
    if (!s.still && (!s.phone || this.idle < 60)) s.wake();
  }
}
