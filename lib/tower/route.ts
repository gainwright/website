import { inBath, inRoom, inSuite, onTerrace, WEST, type Pt } from "./plan";

/** Things to walk round: x0, y0, x1, y1. */
export type Solid = [number, number, number, number];

/** Ways between the parts of the home, as x0, y0, x1, y1: living room to terrace, bedroom to terrace, living room to bedroom, and bedroom to bathroom. */
const WAYS: Solid[] = [
  [WEST - 0.6, -4.78, WEST + 0.6, -3.87],
  [WEST - 0.6, 5.92, WEST + 0.6, 6.78],
  [-7.78, -0.6, -6.92, 0.9],
  [-1.1, 7.6, 0.15, 8.25],
];
const CELL = 0.15;
const X0 = -17;
const Y0 = -11.5;
const W = Math.ceil(33 / CELL);
const H = Math.ceil(23 / CELL);

export const inside = (x: number, y: number, by = 0) => inRoom(x, y, by) || inSuite(x, y, by) || inBath(x, y, by) || onTerrace(x, y, by);
/** Whether there is room to stand here. */
export function clear(x: number, y: number, solid: Solid[]) {
  if (WAYS.some((q) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3])) return true;
  return inside(x, y, 0.4) && !solid.some((q) => x > q[0] - 0.12 && x < q[2] + 0.12 && y > q[1] - 0.12 && y < q[3] + 0.12);
}
function straight(a: Pt, b: Pt, solid: Solid[]) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
  for (let i = 1; i < n; i++) if (!clear(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, solid)) return false;
  return true;
}
export const long = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** The shortest walk from one spot to another, round the furniture and through the doors, as a point every so often. */
export function route(from: Pt, to: Pt, solid: Solid[]): Pt[] {
  const spot = (c: number): Pt => [X0 + (c % W) * CELL, Y0 + Math.floor(c / W) * CELL];
  const open = new Uint8Array(W * H);
  for (let c = 0; c < open.length; c++) open[c] = clear(...spot(c), solid) ? 1 : 0;
  const nearest = (p: Pt) => {
    let best = -1;
    let gap = Infinity;
    for (let c = 0; c < open.length; c++) {
      if (!open[c]) continue;
      const q = spot(c);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < gap) [best, gap] = [c, d];
    }
    return best;
  };
  const [a, b] = [nearest(from), nearest(to)];
  // Outwards from the start, in rounds of about a cell, until it gets there.
  const far = new Float64Array(W * H).fill(Infinity);
  const back = new Int32Array(W * H).fill(-1);
  const rounds: number[][] = [[a]];
  far[a] = 0;
  for (let r = 0; r < rounds.length && r <= far[b]; r++)
    for (const c of rounds[r] ?? []) {
      if (Math.floor(far[c]) !== r) continue;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = (c % W) + i;
        const n = c + i + j * W;
        if (x < 0 || x >= W || n < 0 || n >= open.length || !open[n]) continue;
        const d = far[c] + Math.hypot(i, j);
        if (d < far[n] - 1e-9) ((far[n] = d), (back[n] = c), (rounds[Math.floor(d)] ??= []).push(n));
      }
    }
  const steps: Pt[] = [];
  for (let c = b; c >= 0; c = back[c]) steps.unshift(spot(c));
  steps[0] = from;
  if (steps.length > 1) steps[steps.length - 1] = to;
  else steps.push(to);
  // Pulled tight, so it cuts straight across where it can.
  const tight: Pt[] = [steps[0]];
  for (let i = 0; i < steps.length - 1; ) {
    let j = steps.length - 1;
    while (j > i + 1 && !straight(steps[i], steps[j], solid)) j--;
    tight.push(steps[(i = j)]);
  }
  return tight.flatMap((p, i) => {
    if (!i) return [p];
    const q = tight[i - 1];
    const n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.8));
    return Array.from({ length: n }, (_, k): Pt => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]);
  });
}

/**
 * One small step of a walk by hand, going as far as the walls and the furniture let you: straight on, or else along
 * whatever is in the way, or else sideways to a doorway you only just missed.
 */
export function stroll([x, y]: Pt, [dx, dy]: Pt, solid: Solid[]): Pt {
  const free = (a: number, b: number) => clear(a, b, solid);
  // Somewhere tight that a tour stopped: let them out.
  if (!free(x, y)) return inside(x + dx, y + dy) ? [x + dx, y + dy] : [x, y];
  for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [i, j] = [(dx * c - dy * s) * c, (dx * s + dy * c) * c];
    if (free(x + i, y + j)) return [x + i, y + j];
  }
  const by = Math.hypot(dx, dy);
  if (!by) return [x, y];
  const [ux, uy] = [dx / by, dy / by];
  for (let d = 0.1; d <= 0.6; d += 0.1)
    for (const k of [d, -d]) {
      const [px, py] = [x - uy * k, y + ux * k];
      const t = (Math.sign(k) * by) / 2;
      if (free(px, py) && free(px + ux * 0.2, py + uy * 0.2) && free(x - uy * t, y + ux * t)) return [x - uy * t, y + ux * t];
    }
  return [x, y];
}
