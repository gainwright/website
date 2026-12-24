import P from "./plan.json";

/**
 * The sums behind the lofts, from the same numbers the model is built from (docs/scenes/live-3d/loft.py reads plan.json too).
 * In a house, x runs along the street and y from the front wall to the back. Heights are above the loft floor, in metres.
 */
export type HouseId = "terrace" | "semi" | "detached";
export type LoftId = "now" | "light" | "dormer" | "mansard" | "hip";
type House = { x: number; w: number; d: number; eaves: number; pitch: number; hipL: boolean; hipR: boolean; stairs: number[] };
type Loft = { lights?: [string, number][]; dormer?: [number, number, number]; mansard?: number; gableL?: boolean; gableR?: boolean };

const B = P.build;
export const HOUSE = P.houses as Record<HouseId, House>;
export const loftsOf = (h: HouseId) => ["now", ...Object.keys(P.lofts[h])] as LoftId[];
const loft = (h: HouseId, t: LoftId): Loft => (t === "now" ? {} : ((P.lofts[h] as unknown as Record<string, Loft>)[t] ?? {}));
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);

/** What a mansard's walls stand in from the front and back, and its party walls from next door. */
const MANSARD = { foot: 0.4, side: 0.24, top: 2.78, out: 0.16 };

export const floorOf = (h: HouseId) => HOUSE[h].eaves + B.floor;
export const ridge = (h: HouseId) => (HOUSE[h].d / 2) * tan(HOUSE[h].pitch);

/** How high the ceiling is above one spot on the floor. Nought outside the room. */
export function headroom(h: HouseId, t: LoftId, x: number, y: number): number {
  const q = HOUSE[h];
  const l = loft(h, t);
  const k = tan(q.pitch);
  if (l.mansard) {
    if (x < MANSARD.side || x > q.w - MANSARD.side) return 0;
    return Math.max(0, Math.min(B.ceiling, (Math.min(y, q.d - y) - MANSARD.foot) * tan(l.mansard)));
  }
  const raw = t === "now";
  const under = raw ? 0.05 : B.floor + B.roof / Math.cos((q.pitch * Math.PI) / 180);
  const top = raw ? Infinity : B.ceiling;
  const side = raw ? 0.02 : B.side;
  if (x < side || x > q.w - side) return 0;
  const ends = Math.min(q.hipL && !l.gableL ? x * k - under : Infinity, q.hipR && !l.gableR ? (q.w - x) * k - under : Infinity);
  const front = y * k - under;
  let back = (q.d - y) * k - under;
  let sides = ends;
  if (l.dormer && y > q.d / 2 && x > l.dormer[0] + B.cheek && x < l.dormer[1] - B.cheek) {
    back = y < q.d - B.setback - B.wall ? B.ceiling : 0;
    sides = Infinity;
  }
  const v = Math.min(front, back, sides, top);
  return v < (raw ? 0.2 : B.knee - 0.001) ? 0 : v;
}

const CELL = 0.05;
function sum(h: HouseId, of: (x: number, y: number) => number) {
  const q = HOUSE[h];
  let s = 0;
  for (let x = CELL / 2; x < q.w; x += CELL) for (let y = CELL / 2; y < q.d; y += CELL) s += of(x, y);
  return s * CELL * CELL;
}
export const onStairs = (h: HouseId, x: number, y: number) => {
  const s = HOUSE[h].stairs;
  return x > s[0] && x < s[2] && y > s[1] && y < s[3];
};
/** Square metres of floor, and of floor where someone this tall can stand up straight. */
export function floorArea(h: HouseId, t: LoftId, tall: number) {
  const hole = t !== "now";
  const count = (least: number) => sum(h, (x, y) => (!(hole && onStairs(h, x, y)) && headroom(h, t, x, y) >= least ? 1 : 0));
  return { all: count(0.01), stand: count(tall) };
}

/** Cubic metres the loft adds outside the shape of the old roof, which is what the planning limit counts. */
export function added(h: HouseId, t: LoftId) {
  const q = HOUSE[h];
  const l = loft(h, t);
  const k = tan(q.pitch);
  const slopes = (x: number, y: number, left: boolean, right: boolean) => Math.min(y * k, (q.d - y) * k, left ? x * k : Infinity, right ? (q.w - x) * k : Infinity);
  return sum(h, (x, y) => {
    const old = slopes(x, y, q.hipL, q.hipR);
    let now = slopes(x, y, q.hipL && !l.gableL, q.hipR && !l.gableR);
    if (l.dormer && y > q.d / 2 && y < q.d - B.setback && x > l.dormer[0] && x < l.dormer[1]) now = Math.max(now, ridge(h) - l.dormer[2]);
    if (l.mansard) now = Math.max(0, Math.min(MANSARD.top, (Math.min(y, q.d - y) - MANSARD.out) * tan(l.mansard)));
    return Math.max(0, now - old);
  });
}
/** What can be added in England without a planning application: less on a terrace. */
export const limit = (h: HouseId) => (h === "terrace" ? 40 : 50);

/** Whether a loft like this usually needs a planning application, in England, and why. From the Planning Portal's loft conversion page. */
export function planning(h: HouseId, t: LoftId, walls: string): { ok: "yes" | "ask" | "no" | null; why: string } {
  if (t === "now") return { ok: null, why: "" };
  if (loft(h, t).mansard) return { ok: "no", why: "It changes the slope that faces the road, so it needs planning permission." };
  const v = Math.round(added(h, t));
  if (v > limit(h)) return { ok: "no", why: `It adds ${v} m³, over the ${limit(h)} m³ limit, so it needs planning permission.` };
  if (loft(h, t).dormer && walls !== "match") return { ok: "ask", why: "The walls should look like the rest of the house, so ask the council first." };
  if (!v) return { ok: "yes", why: "It adds nothing outside the roof, so it usually needs no planning application." };
  return { ok: "yes", why: `It adds ${v} m³ and the limit is ${limit(h)} m³, so it usually needs no planning application.` };
}

// ---- walking about up there

export type Pt = [number, number];
export type Solid = [number, number, number, number];
/** Room to stand, or at least to crouch, and no furniture. */
export function clear(h: HouseId, t: LoftId, x: number, y: number, solid: Solid[]) {
  if (headroom(h, t, x, y) < 1.15 || (t !== "now" && onStairs(h, x, y))) return false;
  const e = 0.22;
  if ([[e, 0], [-e, 0], [0, e], [0, -e]].some(([i, j]) => headroom(h, t, x + i, y + j) < 0.9)) return false;
  return !solid.some((q) => x > q[0] - 0.08 && x < q[2] + 0.08 && y > q[1] - 0.08 && y < q[3] + 0.08);
}
/** The shortest way from one spot to another round the furniture, as corners to walk between. */
export function walk(h: HouseId, t: LoftId, from: Pt, to: Pt, solid: Solid[]): Pt[] {
  const c = 0.1;
  const W = Math.ceil(HOUSE[h].w / c);
  const H = Math.ceil(HOUSE[h].d / c);
  const spot = (i: number): Pt => [((i % W) + 0.5) * c, (Math.floor(i / W) + 0.5) * c];
  const open = Array.from({ length: W * H }, (_, i) => clear(h, t, ...spot(i), solid));
  const near = (p: Pt) => open.reduce((b, o, i) => (o && (b < 0 || Math.hypot(spot(i)[0] - p[0], spot(i)[1] - p[1]) < Math.hypot(spot(b)[0] - p[0], spot(b)[1] - p[1])) ? i : b), -1);
  const [a, b] = [near(from), near(to)];
  if (a < 0 || b < 0) return [];
  const far = new Float64Array(W * H).fill(Infinity);
  const back = new Int32Array(W * H).fill(-1);
  const rounds: number[][] = [[a]];
  far[a] = 0;
  for (let r = 0; r < rounds.length && r <= far[b]; r++)
    for (const i of rounds[r] ?? []) {
      if (Math.floor(far[i]) !== r) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = (i % W) + dx;
        const n = i + dx + dy * W;
        if (x < 0 || x >= W || n < 0 || n >= open.length || !open[n]) continue;
        const d = far[i] + Math.hypot(dx, dy);
        if (d < far[n] - 1e-9) ((far[n] = d), (back[n] = i), (rounds[Math.floor(d)] ??= []).push(n));
      }
    }
  if (far[b] === Infinity) return [];
  const steps: Pt[] = [];
  for (let i = b; i >= 0; i = back[i]) steps.unshift(spot(i));
  const straight = (p: Pt, q: Pt) => {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.04);
    for (let i = 1; i < n; i++) if (!clear(h, t, p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, solid)) return false;
    return true;
  };
  const out: Pt[] = [];
  for (let i = 0; i < steps.length - 1; ) {
    let j = steps.length - 1;
    while (j > i + 1 && !straight(steps[i], steps[j])) j--;
    out.push(steps[(i = j)]);
  }
  return out;
}
