import * as THREE from "three";
import { Stage, at, type View } from "@/lib/live3d/stage";
import { ballMaterial } from "@/lib/live3d/extras";
import { ARMCHAIRS, EYE, ROOMS, type Room, type Spot } from "./places";

type Tell = {
  onWhere: (w: { room: Room; spot: string } | null) => void;
  onFlying: (f: boolean) => void;
  onRoof: (off: boolean) => void;
  onScore: (s: { in: number; of: number }) => void;
};
const BASE = "/scenes/school/";
/** Furniture heavy enough to have a lighter copy, made by docs/scenes/live-3d/scripts/lite.mjs. */
const LITE = ["classroom_props", "ext_props", "lab_props", "library_props", "lobby_props"];
const ZONES = ["classroom", "lab", "library", "hall", "lobby"];
/** How bright each zone is, seen from outside, with the roof off, and from inside a room. */
const LIGHT = { out: { out: 1.15, sky: 1, room: 2.1 }, open: { out: 1.1, sky: 1, room: 2.6 }, in: { out: 1.55, sky: 1.35, room: 3 } };
/** Room for one label, above another. */
const PIN = 38;
const view = (s: Spot): View => ({ pos: at(...s.at), look: at(...s.look), fov: s.fov });
type Seat = { x: number; y: number; name: string; look: [number, number, number]; eye: number; room: string };

/** A belt of trees at the edge of the grounds, between the lawn and the field in the sky picture. */
function farTrees() {
  const n = 120;
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + rnd() * 0.8) / n) * Math.PI * 2;
    const r = 96 + rnd() * rnd() * 40;
    return { x: 18 + Math.cos(a) * r, y: 8 + Math.sin(a) * r, size: 0.6 + rnd() * 0.5, kind: rnd() < 0.5 ? 0 : 1 };
  });
}

/** The school: flying into rooms, sitting at desks and shooting hoops. */
export class Tour {
  readonly stage: Stage;
  private room: Room | null = null;
  private seats: Seat[] = [];
  private ring: THREE.Mesh;
  private pinEls: { el: HTMLElement; p: THREE.Vector3 }[];
  private ball?: THREE.Mesh;
  private toss?: { from: THREE.Vector3; v: THREE.Vector3; t: number; good: boolean; hoop: THREE.Vector3; through: boolean; rolls: boolean };
  private tally = { in: 0, of: 0 };

  constructor(
    host: HTMLElement,
    pins: HTMLElement,
    private tell: Tell,
  ) {
    const az = THREE.MathUtils.degToRad(238);
    const el = THREE.MathUtils.degToRad(36);
    this.stage = new Stage(host, {
      base: BASE,
      lite: LITE,
      zoneOf: (p) => ZONES.find((z) => p.startsWith(z)) ?? "out",
      sun: at(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)),
      middle: at(18, 8),
      skyRadius: 150,
      wide: 34,
      shift: (a) => (a > 1.45 ? [0.1, 0] : a > 1 ? [0, 0.1] : a < 0.8 ? [0, 0.07] : [0, 0]),
      lawn: [19, -8, 52, 72],
      orbit: { target: at(18.5, 8, 1.2), dist: 56, min: 16, max: 74, az: 0.62, el: 0.36 },
      onTap: (r) => this.tap(r),
      onHover: (r) => this.hover(r),
      onFrame: (dt) => this.frame(dt),
      onMode: () => this.tell.onFlying(false),
    });
    this.pinEls = ROOMS.map((r) => ({ el: pins.querySelector<HTMLElement>(`[data-pin="${r.id}"]`)!, p: at(...r.pin) }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: true }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 6;
    this.stage.scene.add(this.ring);
  }

  async start(onProgress: (s: number) => void) {
    const s = this.stage;
    await s.start((q) => onProgress(q * 0.75));
    const f = s.file as unknown as { TREES: [number, number, number, number][]; SEATS: Record<string, number[][]>; HOOPS: number[][] };
    await s.trees([...f.TREES.map(([x, y, size, kind]) => ({ x, y, size, kind })), ...farTrees()]);
    await s.field("grass", 1.92, 2.6, [112, 142]);
    for (const r of ROOMS)
      if (r.seats) for (const [x, y, row, n] of f.SEATS[r.id] ?? []) this.seats.push({ x, y, name: r.seats.label(row, n), look: r.seats.look, eye: r.seats.eye, room: r.id });
    for (const a of ARMCHAIRS) this.seats.push({ x: a.at[0], y: a.at[1], name: "An armchair", look: a.look, eye: 1.08, room: "library" });
    await s.warm((q) => onProgress(0.75 + 0.15 * q));
    for (const [i, r] of ROOMS.entries()) {
      s.probe(r.id, at(...r.probe), at(r.box[0], r.box[4], r.box[2]), at(r.box[3], r.box[1], r.box[5]));
      onProgress(0.9 + (0.08 * (i + 1)) / ROOMS.length);
      await s.breath();
    }
    await this.pump();
    // Again, now that the rooms have their own reflections.
    await s.warm(() => {});
    this.light(true);
    onProgress(1);
    s.go();
  }
  dispose() {
    this.stage.dispose();
  }

  private light(now = false) {
    const l = LIGHT[this.room ? "in" : this.stage.roofTo ? "open" : "out"];
    this.stage.gain("out", l.out, now);
    this.stage.gain("sky", l.sky, now);
    for (const z of ZONES) this.stage.gain(z, l.room, now);
  }

  lid(off: boolean) {
    if (this.room) return;
    this.stage.roofTo = off ? 1 : 0;
    this.tell.onRoof(off);
    this.light();
    this.stage.wake();
  }

  enter(id: string) {
    const r = ROOMS.find((q) => q.id === id)!;
    if (this.room === r) return;
    this.show(null);
    const via: View[] = [];
    // Up and out of the room you're in, then down into the next.
    if (this.room) via.push({ pos: at(...this.room.above), look: at(this.room.pin[0], this.room.pin[1], 1) });
    via.push({ pos: at(...r.above), look: at(r.pin[0], r.pin[1], 1) });
    const s = this.stage;
    s.roofTo = 1;
    this.room = r;
    this.light();
    this.tell.onFlying(true);
    this.tell.onWhere({ room: r, spot: r.spots[0].name });
    s.flyTo(view(r.spots[0]), via, via.length > 1 ? 4.2 : 3.4, "stand", () => {
      s.roofTo = 0;
      this.tell.onRoof(false);
      this.show(r);
      void full.then((put) => this.room === r && put && ((this.close = put), put(true)));
    });
    // Fetched on the way down, and put in place on arrival.
    const full = s.full(LITE.filter((p) => p.startsWith(r.id) || (r.id === "lobby" && p.startsWith("library")))).catch(() => null);
  }
  /** Swaps the room you're in back to its light copy. */
  private close?: (on: boolean) => void;
  leave() {
    const s = this.stage;
    if (!this.room) return;
    const r = this.room;
    this.show(null);
    this.room = null;
    s.roofTo = 1;
    this.tell.onRoof(true);
    this.light();
    this.tell.onFlying(true);
    this.tell.onWhere(null);
    s.flyTo(s.orbitView(), [{ pos: at(...r.above), look: at(r.pin[0], r.pin[1], 1) }], 3.2, "orbit");
  }
  /** Only the room you're in and what you can see from it. */
  private show(r: Room | null) {
    this.close?.(false);
    this.close = undefined;
    for (const [n, o] of this.stage.parts) {
      const z = ZONES.find((q) => n.startsWith(q));
      o.visible = !r || !z || z === r.id || z === "lobby" || r.id === "lobby";
    }
    this.ring.visible = false;
  }

  spot(name: string) {
    const s = this.room?.spots.find((q) => q.name === name);
    if (s) this.move(view(s), name, 1.7);
  }
  private move(v: View, name: string, secs: number) {
    if (this.stage.mode === "fly") return;
    this.tell.onWhere({ room: this.room!, spot: name });
    this.ring.visible = false;
    this.stage.flyTo(v, [], secs, "stand");
  }

  private floor(ray: THREE.Ray) {
    const p = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (!p || !this.room) return null;
    const [x, y] = [p.x, -p.z];
    const w = this.room.walk;
    if (x < w[0] || x > w[2] || y < w[1] || y > w[3] || this.room.solid.some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3])) return null;
    return { x, y };
  }
  private seat(ray: THREE.Ray) {
    let best: Seat | null = null;
    let d = 0.42;
    let far = Infinity;
    const p = new THREE.Vector3();
    for (const s of this.seats) {
      if (s.room !== this.room?.id) continue;
      p.set(s.x, 0.55, -s.y);
      const gap = ray.distanceToPoint(p);
      const along = p.distanceTo(ray.origin);
      if (along > 0.8 && gap < 0.42 && (gap < d - 0.12 || along < far)) ((best = s), (d = gap), (far = along));
    }
    return best;
  }
  private hover(ray: THREE.Ray | null) {
    const s = this.stage;
    const c = s.renderer.domElement.style;
    const was = this.ring.visible;
    this.ring.visible = false;
    c.cursor = s.mode === "fly" ? "default" : "grab";
    if (ray && s.mode === "stand") {
      const seat = this.seat(ray);
      const f = seat ?? this.floor(ray);
      if (f) {
        this.ring.visible = true;
        this.ring.position.set(f.x, seat ? 0.02 : 0.015, -f.y);
        this.ring.scale.setScalar(seat ? 1.35 : 1);
        c.cursor = "pointer";
      }
    }
    if (was || this.ring.visible) s.wake();
  }
  private tap(ray: THREE.Ray) {
    const s = this.stage;
    if (s.mode === "orbit") {
      // Tapping the building itself works as well as tapping a label.
      const hit = ROOMS.map((r) => ({ r, p: ray.intersectBox(new THREE.Box3(at(r.box[0], r.box[4], r.box[2]), at(r.box[3], r.box[1], r.box[5])), new THREE.Vector3()) }))
        .filter((q) => q.p)
        .sort((a, b) => a.p!.distanceTo(ray.origin) - b.p!.distanceTo(ray.origin))[0];
      if (hit) this.enter(hit.r.id);
      return;
    }
    if (s.mode !== "stand") return;
    const seat = this.seat(ray);
    if (seat) return this.move({ pos: at(seat.x, seat.y, seat.eye), look: at(...seat.look), fov: 60 }, seat.name, 1.5);
    const f = this.floor(ray);
    if (f) s.walkTo(at(f.x, f.y, EYE));
  }

  key(k: string) {
    const s = this.stage;
    if (k === "Escape" && this.room) return (this.leave(), true);
    if (s.mode !== "stand") return false;
    if (k === "ArrowLeft" || k === "ArrowRight") return (s.turn(k === "ArrowLeft" ? 0.26 : -0.26), true);
    const step = k === "ArrowUp" || k === "w" ? 0.7 : k === "ArrowDown" || k === "s" ? -0.7 : 0;
    if (!step) return false;
    const p = s.standing;
    const to = { x: p.x - Math.sin(s.facing) * step, y: -(p.z - Math.cos(s.facing) * step) };
    const r = this.room!;
    const w = r.walk;
    const ok = to.x > w[0] && to.x < w[2] && to.y > w[1] && to.y < w[3] && !r.solid.some((q) => to.x > q[0] && to.x < q[2] && to.y > q[1] && to.y < q[3]);
    if (ok) s.walkTo(at(to.x, to.y, EYE));
    return true;
  }

  // ---- basketball

  /** Gets the ball ready before it is wanted, so the first shot doesn't stutter. */
  private async pump() {
    const map = await new THREE.TextureLoader().loadAsync(`${BASE}tex/ball.webp`);
    map.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.121, 40, 28), ballMaterial(map));
    this.ball.visible = false;
    this.stage.scene.add(this.ball);
    this.stage.renderer.initTexture(map);
  }
  shoot() {
    const s = this.stage;
    if (this.toss && !this.toss.through) return;
    if (s.mode !== "stand") return;
    if (!this.ball) return;
    const cam = s.camera;
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const hoops = (s.file as unknown as { HOOPS: [number, number, number][] }).HOOPS.map((h) => at(...h));
    const hoop = hoops.sort((a, b) => b.clone().sub(cam.position).normalize().dot(dir) - a.clone().sub(cam.position).normalize().dot(dir))[0];
    const from = cam.position.clone().addScaledVector(dir, 0.5);
    from.y -= 0.28;
    const gap = Math.hypot(hoop.x - from.x, hoop.z - from.z);
    // The further out you are, the more you miss.
    const good = Math.random() < THREE.MathUtils.clamp(1.02 - gap * 0.055, 0.22, 0.85);
    const aim = hoop.clone();
    if (!good) aim.add(new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * 0.24, 0.02, (Math.random() < 0.5 ? -1 : 1) * 0.2));
    const T = 0.75 + gap * 0.055;
    const v = aim.sub(from).divideScalar(T);
    v.y += 0.5 * 9.8 * T;
    this.toss = { from, v, t: 0, good, hoop, through: false, rolls: false };
    this.ball.position.copy(from);
    this.ball.visible = true;
    s.wake();
  }
  private fly(dt: number) {
    const q = this.toss;
    if (!q || !this.ball) return;
    const b = this.ball.position;
    q.t += dt;
    q.v.y -= 9.8 * dt;
    b.addScaledVector(q.v, dt);
    this.ball.rotation.x -= dt * 7;
    this.ball.rotation.z += dt * 1.5;
    if (!q.through && q.v.y < 0 && b.y < q.hoop.y) {
      q.through = true;
      this.tally.of++;
      if (q.good) {
        this.tally.in++;
        // The net takes the pace off it.
        q.v.set(q.v.x * 0.08, -2.2, q.v.z * 0.08);
        b.x = q.hoop.x;
        b.z = q.hoop.z;
      } else q.v.set(-q.v.x * 0.45, 1.6, q.v.z + (Math.random() - 0.5) * 2.5);
      this.tell.onScore({ ...this.tally });
    }
    if (b.y < 0.121) {
      b.y = 0.121;
      q.v.set(q.v.x * 0.86, Math.abs(q.v.y) * 0.68, q.v.z * 0.86);
      if (q.v.y < 0.7) q.v.y = 0;
    }
    if (b.x < 14.8 || b.x > 36.4) ((q.v.x *= -0.6), (b.x = THREE.MathUtils.clamp(b.x, 14.8, 36.4)));
    if (-b.z < 11.9 || -b.z > 24.5) ((q.v.z *= -0.6), (b.z = THREE.MathUtils.clamp(b.z, -24.5, -11.9)));
    if (q.t > 5) this.toss = undefined;
    this.stage.wake();
  }

  private frame(dt: number) {
    this.fly(dt);
    const show = !this.room && this.stage.mode !== "fly";
    const lift = this.stage.roof < 0.5 ? 1.4 : 0;
    const put: { x: number; y: number; w: number }[] = [];
    // Nearest the bottom first. One that would cover another goes on a taller stalk.
    const seen = this.pinEls.map(({ el, p }) => ({ el, q: show ? this.stage.toScreen(p.clone().setY(p.y + lift * (1 - this.stage.roof * 2))) : null }));
    for (const { el, q } of seen.sort((a, b) => (b.q?.y ?? 0) - (a.q?.y ?? 0))) {
      el.style.opacity = q ? "1" : "0";
      el.style.pointerEvents = q ? "auto" : "none";
      if (!q) continue;
      const w = el.offsetWidth;
      let up = 0;
      for (let i = 0; i < put.length; i++) {
        const o = put[i];
        if (Math.abs(o.x - q.x) < (o.w + w) / 2 + 4 && Math.abs(o.y - (q.y - up)) < PIN) ((up = q.y - o.y + PIN), (i = -1));
      }
      put.push({ x: q.x, y: q.y - up, w });
      el.style.setProperty("--up", `${up.toFixed(1)}px`);
      el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
