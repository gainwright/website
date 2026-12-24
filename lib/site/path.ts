import { CRANE, type P3 } from "./plan";

/** Things to fly round: x0, y0, z0, x1, y1, z1. */
type Box = [number, number, number, number, number, number];
const BOXES: Box[] = [
  [-15.2, -9.2, -1, 15.2, 9.2, 20.4], // the building
  [-16.9, -10.9, -1, -4.7, 9.2, 20.4], // the scaffold, up to its top boards
  [-5.1, 2.2, 20, 5.1, 9.2, 25.6], // the core
  [18.9, -3.1, -1, 21.1, -0.9, 36], // the mast
  [-14.2, -29.2, -1, -0.5, -22.8, 5.9], // the office
  [10.8, -26.3, -1, 14.7, -20.2, 3.2], // the digger
  [10.8, -21.6, -1, 13.3, -13.6, 6.4], // and its arm
  [-29.6, -20, -1, -23, -13.6, 2.1], // the van and the pickup
];
const X = [-46, 46];
const Y = [-48, 30];
const Z = [1, 49];
const CELL = 2;
const N = [X, Y, Z].map(([a, b]) => Math.round((b - a) / CELL) + 1);

/** Whether a point is clear of everything by so much. The jib is where the crane is pointing. */
export function open([x, y, z]: P3, by: number, turn: number) {
  if (z < 0.6) return false;
  for (const b of BOXES) if (x > b[0] - by && x < b[3] + by && y > b[1] - by && y < b[4] + by && z > b[2] - by && z < b[5] + by) return false;
  const [dx, dy] = [x - CRANE.x, y - CRANE.y];
  const along = dx * Math.cos(turn) + dy * Math.sin(turn);
  const side = dy * Math.cos(turn) - dx * Math.sin(turn);
  const off = Math.abs(side);
  const near = (x0: number, x1: number, wide: number, z0: number, z1: number) => along > x0 - by && along < x1 + by && off < wide + by && z > z0 - by && z < z1 + by;
  // The jib, the blocks and the winch behind it, and the point its ties hang from. Then the walkway round the top, and the cab.
  if (near(0, 37.4, 0.9, 41.2, 44.2) || near(-14.4, 0, 1.3, 39.9, 44) || near(-1.3, 1.3, 1.3, 36, 48.5) || near(-3, 3, 3, 35.2, 37.6)) return false;
  if (along > 0 - by && along < 3.4 + by && side < -1.3 + by && side > -4.2 - by && z > 36.8 - by && z < 40 + by) return false;
  return true;
}
const gap = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const part = (a: P3, b: P3, f: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
export function straight(a: P3, b: P3, by: number, turn: number) {
  const n = Math.max(1, Math.ceil(gap(a, b) / 0.4));
  for (let i = 0; i <= n; i++) if (!open(part(a, b, i / n), by, turn)) return false;
  return true;
}
export const long = (p: P3[]) => p.slice(1).reduce((s, q, i) => s + gap(q, p[i]), 0);

/**
 * The shortest flight from one spot in open air to another, round the building, the crane and the rest. A straight line
 * when there is one. Otherwise a search over a coarse grid of the air above the site, pulled tight afterwards.
 */
export function fly(from: P3, to: P3, turn: number): P3[] {
  const by = 1.1;
  if (straight(from, to, by, turn)) return [from, to];
  const spot = (c: number): P3 => [X[0] + (c % N[0]) * CELL, Y[0] + (Math.floor(c / N[0]) % N[1]) * CELL, Z[0] + Math.floor(c / (N[0] * N[1])) * CELL];
  const total = N[0] * N[1] * N[2];
  const free = new Uint8Array(total);
  for (let c = 0; c < total; c++) free[c] = open(spot(c), by, turn) ? 1 : 0;
  /** The nearest spot on the grid that can be seen from here. */
  const nearest = (p: P3) => {
    const near: [number, number][] = [];
    for (let c = 0; c < total; c++) if (free[c]) near.push([gap(spot(c), p), c]);
    near.sort((a, b) => a[0] - b[0]);
    return (near.slice(0, 400).find(([, c]) => straight(p, spot(c), 0.5, turn)) ?? near[0])[1];
  };
  const [a, b] = [nearest(from), nearest(to)];
  const goal = spot(b);
  const far = new Float64Array(total).fill(Infinity);
  const back = new Int32Array(total).fill(-1);
  const rounds: number[][] = [];
  const push = (c: number) => (rounds[Math.floor(far[c] + gap(spot(c), goal))] ??= []).push(c);
  far[a] = 0;
  push(a);
  for (let r = 0; r < rounds.length && far[b] === Infinity; r++)
    for (let q = 0; q < (rounds[r]?.length ?? 0); q++) {
      const c = rounds[r][q];
      const [i, j, k] = [c % N[0], Math.floor(c / N[0]) % N[1], Math.floor(c / (N[0] * N[1]))];
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++)
          for (let w = -1; w <= 1; w++) {
            const [x, y, z] = [i + u, j + v, k + w];
            if (!(u || v || w) || x < 0 || y < 0 || z < 0 || x >= N[0] || y >= N[1] || z >= N[2]) continue;
            const n = x + y * N[0] + z * N[0] * N[1];
            const d = far[c] + CELL * Math.hypot(u, v, w);
            if (free[n] && d < far[n] - 1e-9) ((far[n] = d), (back[n] = c), push(n));
          }
    }
  const steps: P3[] = [];
  for (let c = b; c >= 0; c = back[c]) steps.unshift(spot(c));
  steps.unshift(from);
  steps.push(to);
  const tight: P3[] = [from];
  for (let i = 0; i < steps.length - 1; ) {
    let j = steps.length - 1;
    while (j > i + 1 && !straight(steps[i], steps[j], 0.9, turn)) j--;
    tight.push(steps[(i = j)]);
  }
  return tight;
}

/** Points along a flight, close enough together to look ahead from each. */
export function every(p: P3[], step: number): P3[] {
  return p.flatMap((q, i) => {
    if (!i) return [q];
    const n = Math.max(1, Math.round(gap(p[i - 1], q) / step));
    return Array.from({ length: n }, (_, k) => part(p[i - 1], q, (k + 1) / n));
  });
}
