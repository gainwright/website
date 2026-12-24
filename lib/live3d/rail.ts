import * as THREE from "three";

/** A place on the way, and where it looks. `out` marks the ones outside. */
export type Key = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; out?: boolean; stop?: boolean; /** How much scrolling a metre here is worth, for long flights. 1 unless told. */ pace?: number };
/** x, y, z, yaw, pitch, field of view, and how far it is outside. */
export type Pose = [number, number, number, number, number, number, number];

/** What a full turn of the head is worth, in metres: turning takes as much scrolling as walking. */
const TURN = 1.5;
const STEP = 0.05;
/** How far ahead a swipe can pull. It caps the speed, so a flurry of swipes is a brisk walk and not a spin. */
const LEAD = 3.2;
const N = 7;

/**
 * One continuous walk through some places, moved along by scrolling. There is only ever one spring pulling it, whoever
 * is asking, so a new swipe adds to the last one and nothing can snatch the camera back.
 */
export class Rail {
  readonly length: number;
  /** How far along each stop is. */
  readonly stops: number[] = [];
  s = 0;
  private v = 0;
  private to = 0;
  private stiff = 5;
  private aim?: { to: number; rate: number };
  private held = false;
  private poses: Float32Array;

  constructor(keys: Key[]) {
    const line = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, "centripetal");
    let yaw = 0;
    const turns = keys.map((k, i) => {
      const d = k.look.clone().sub(k.pos).normalize();
      const y = Math.atan2(-d.x, -d.z);
      yaw = i ? yaw + Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)) : y;
      return [yaw, Math.asin(d.y), k.fov, k.out ? 1 : 0];
    });
    // Finely along the way first, then evenly by how much the picture moves.
    const fine: { p: Pose; s: number }[] = [];
    const each = 60;
    const last = keys.length - 1;
    for (let i = 0; i <= last * each; i++) {
      const k = Math.min(last - 1, Math.floor(i / each));
      const f = i / each - k;
      const q = line.getPoint(i / (last * each));
      const p = [q.x, q.y, q.z, ...turns[k].map((a, j) => a + (turns[k + 1][j] - a) * f)] as Pose;
      const was = fine[i - 1];
      const pace = (keys[k].pace ?? 1) + ((keys[k + 1].pace ?? 1) - (keys[k].pace ?? 1)) * f;
      const s = was ? was.s + pace * Math.hypot(p[0] - was.p[0], p[1] - was.p[1], p[2] - was.p[2]) + TURN * Math.hypot(p[3] - was.p[3], p[4] - was.p[4]) : 0;
      fine.push({ p, s });
      if (i % each === 0 && keys[i / each].stop) this.stops.push(s);
    }
    this.length = fine[fine.length - 1].s;
    const n = Math.max(2, Math.ceil(this.length / STEP) + 1);
    const even = new Float32Array(n * N);
    for (let i = 0, j = 0; i < n; i++) {
      const s = (i / (n - 1)) * this.length;
      while (j < fine.length - 2 && fine[j + 1].s < s) j++;
      const [a, b] = [fine[j], fine[j + 1]];
      const f = b.s > a.s ? THREE.MathUtils.clamp((s - a.s) / (b.s - a.s), 0, 1) : 0;
      for (let c = 0; c < N; c++) even[i * N + c] = a.p[c] + (b.p[c] - a.p[c]) * f;
    }
    // Rounds off the corners. A turn starts early and ends late instead of all at once.
    this.poses = even;
    for (let pass = 0; pass < 3; pass++) {
      const next = new Float32Array(n * N);
      for (let c = 0; c < N; c++) {
        const wide = c < 3 ? 9 : 20;
        const sum = new Float64Array(n + 1);
        for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + this.poses[i * N + c];
        for (let i = 0; i < n; i++) {
          const r = Math.min(wide, i, n - 1 - i);
          next[i * N + c] = (sum[i + r + 1] - sum[i - r]) / (2 * r + 1);
        }
      }
      this.poses = next;
    }
  }

  pose(s = this.s): Pose {
    const n = this.poses.length / N;
    const x = THREE.MathUtils.clamp(s / this.length, 0, 1) * (n - 1);
    const i = Math.min(n - 2, Math.floor(x));
    return Array.from({ length: N }, (_, c) => this.poses[i * N + c] + (this.poses[(i + 1) * N + c] - this.poses[i * N + c]) * (x - i)) as Pose;
  }
  private clamp(s: number) {
    return THREE.MathUtils.clamp(s, 0, this.length);
  }
  /** Puts it somewhere without going there. */
  set(s: number) {
    this.s = this.to = this.clamp(s);
    this.v = 0;
    this.aim = undefined;
    this.held = false;
  }
  /** Moves it along by hand. `held` is a finger that is still down; a wheel isn't. */
  push(by: number, held: boolean) {
    // Someone has taken over from a longer journey: carry on from here, not from where that was heading.
    if (this.aim) this.to = this.s + this.v / this.stiff;
    this.aim = undefined;
    this.held = held;
    // Scrolling back answers at once, whatever is left of going forward.
    if (by * (this.to - this.s) < 0) this.to = this.s;
    this.to = this.clamp(THREE.MathUtils.clamp(this.to + by, this.s - LEAD, this.s + LEAD));
    this.stiff = held ? 7 : 5;
  }
  /** Let go: it coasts, further the faster it was going. */
  release() {
    if (!this.held) return;
    this.held = false;
    const far = this.s + THREE.MathUtils.clamp(this.v * 0.45, -LEAD, LEAD);
    this.to = this.clamp(this.v > 0 ? Math.max(this.to, far) : Math.min(this.to, far));
    this.stiff = 4;
  }
  /** Goes somewhere by itself, at so much a second. */
  glide(to: number, rate: number) {
    this.aim = { to: this.clamp(to), rate };
    this.to = this.s;
    this.held = false;
    this.stiff = 3.5;
  }
  /** Moves on. True until it has come to rest. */
  step(dt: number) {
    if (this.aim) {
      const gap = this.aim.to - this.to;
      const most = this.aim.rate * dt;
      this.to += THREE.MathUtils.clamp(gap, -most, most);
      if (Math.abs(gap) <= most) this.aim = undefined;
    }
    // A spring that never overshoots, worked out exactly, so a slow frame can't upset it.
    const w = this.stiff;
    const x = this.s - this.to;
    const c = this.v + w * x;
    const e = Math.exp(-w * dt);
    this.s = this.clamp(this.to + (x + c * dt) * e);
    this.v = (this.v - w * c * dt) * e;
    if (this.held || this.aim || Math.abs(this.v) > 0.02 || Math.abs(this.s - this.to) > 0.004) return true;
    this.s = this.to;
    this.v = 0;
    return false;
  }
}
