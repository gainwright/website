import { CRANE, TARGET, onCrane } from "./plan";

export type Hold = { slew: -1 | 0 | 1; hook: -1 | 0 | 1 };
const REST = 29;
/** The lowest the hook can go here without what hangs from it touching something. */
export function floor(x: number, y: number) {
  if (Math.abs(x) < 6.4 && y > 0.6 && y < 11) return 29;
  if (Math.hypot(x - TARGET.x, y - TARGET.y) < 0.85) return TARGET.hook;
  if (Math.abs(x) < 18.5 && Math.abs(y) < 12) return 24.4;
  return 4.6;
}

/** The crane, and the load swinging under it. Kept apart from the drawing so that it can be tested. */
export class Crane {
  turn: number = CRANE.start;
  hook = REST;
  hold: Hold = { slew: 0, hook: 0 };
  /** Where the load hangs, and how fast it swings. */
  x = 0;
  y = 0;
  private vx = 0;
  private vy = 0;
  private spin = 0;
  private wind = 0;
  /** Seconds since the first pull on a stick, and what it took to land the load. */
  clock = 0;
  landed: number | null = null;
  constructor() {
    [this.x, this.y] = this.anchor;
  }
  /** The point on the jib that the ropes come down from. */
  get anchor(): [number, number] {
    const [x, y] = onCrane([CRANE.reach, 0, 0], this.turn);
    return [x, y];
  }
  /** How far off the timbers the load is. */
  get off() {
    return Math.hypot(this.x - TARGET.x, this.y - TARGET.y);
  }
  get swing() {
    const [ax, ay] = this.anchor;
    return Math.hypot(this.x - ax, this.y - ay);
  }
  reset() {
    this.turn = CRANE.start;
    this.hook = REST;
    [this.x, this.y] = this.anchor;
    this.vx = this.vy = this.spin = this.wind = this.clock = 0;
    this.landed = null;
    this.hold = { slew: 0, hook: 0 };
  }
  /** Moves on. True while anything is moving. */
  step(dt: number) {
    if (this.landed !== null) return false;
    const { slew, hook } = this.hold;
    if (slew || hook || this.clock) this.clock += dt;
    // A tower crane is slow to start and slow to stop.
    const want = slew * 0.085;
    this.spin += Math.max(-0.07 * dt, Math.min(0.07 * dt, want - this.spin));
    const next = Math.max(CRANE.low, Math.min(CRANE.high, this.turn + this.spin * dt));
    if (next === this.turn && Math.abs(this.spin) > 1e-6) this.spin = 0;
    this.turn = next;
    const lift = hook * 1.9;
    this.wind += Math.max(-2.4 * dt, Math.min(2.4 * dt, lift - this.wind));
    const low = floor(this.x, this.y);
    this.hook = Math.min(REST + 1.5, this.hook + this.wind * dt);
    // It winds itself up out of the way of whatever it is about to reach.
    if (this.hook < low) ((this.hook = Math.min(low, this.hook + 5 * dt)), (this.wind = Math.max(0, this.wind)));
    const [ax, ay] = this.anchor;
    const rope = CRANE.top + 1.8 - this.hook + 2.3;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      this.vx += (-(9.81 / rope) * (this.x - ax) - 0.42 * this.vx) * h;
      this.vy += (-(9.81 / rope) * (this.y - ay) - 0.42 * this.vy) * h;
      this.x += this.vx * h;
      this.y += this.vy * h;
    }
    if (this.hook <= TARGET.hook + 0.03 && this.off < 0.85) {
      this.landed = this.clock;
      this.vx = this.vy = this.spin = this.wind = 0;
      this.hold = { slew: 0, hook: 0 };
    }
    return !!(slew || hook) || Math.abs(this.spin) > 1e-4 || Math.abs(this.wind) > 1e-3 || Math.hypot(this.vx, this.vy) > 0.004 || this.swing > 0.01;
  }
}
