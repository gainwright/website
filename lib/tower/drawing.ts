import { BATH, EAST, NORTH, POOL, SOUTH, WEST, arc, slab, type Pt } from "./plan";

/** One floor as a drawing, from the same numbers as the rooms themselves. In metres, x east and y down the page. */
export const BOX = [-17.7, -12.2, 35.4, 24.4] as const;

const path = (p: Pt[], close = true) => `M${p.map(([x, y]) => `${+x.toFixed(2)} ${+(-y).toFixed(2)}`).join("L")}${close ? "Z" : ""}`;
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const oval = (x: number, y: number, a: number, b: number, n = 28): Pt[] => arc(0, 0, 1, 0, 360 - 360 / n, n - 1).map(([c, s]) => [x + c * a, y + s * b]);
/** Keeps what is on one side of a line across the plan: x (0) or y (1), above or below a value. */
function cut(p: Pt[], axis: 0 | 1, at: number, above: boolean): Pt[] {
  const keep = (q: Pt) => (above ? q[axis] >= at : q[axis] <= at);
  return p.flatMap((a, i): Pt[] => {
    const b = p[(i + 1) % p.length];
    const out: Pt[] = keep(a) ? [a] : [];
    if (keep(a) !== keep(b)) {
      const t = (at - a[axis]) / (b[axis] - a[axis]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  });
}
/** Square metres inside an outline. */
export const area = (p: Pt[]) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2;

/** The big room along the south side. */
const big: Pt[] = [[WEST, 0], ...arc(WEST + 5, SOUTH + 5, 5, 180, 270, 12), ...arc(EAST - 5, SOUTH + 5, 5, 270, 360, 12), [EAST, 0]];
const suite = rect(WEST, 0.25, -0.6, 9.95);
const hall = rect(2.4, 0.25, 5.4, 3.6);
const bath = rect(BATH.x0, BATH.y0, BATH.x1, BATH.y1);
const edge = slab(14);
const deck = cut(edge, 0, WEST, false);
const pool = rect(POOL.x0, POOL.y0, POOL.x1, POOL.y1);
/** The floor is rounded off at the corners, so the back wall stops short of this one. */
const CORNER: Pt[] = [[EAST, 9.2], [14.6, NORTH]];
/** Where the living room is taken to end and the dining room begin, and the same for the kitchen. */
const [DINE, COOK] = [2.4, 9];

export type Room = { name: string; shape: string; size: number; label: Pt };
const room = (name: string, p: Pt[], label: Pt, less = 0): Room => ({ name, shape: path(p), size: Math.round(area(p) - less), label });
const wet = area(rect(POOL.x0 - POOL.edge, POOL.y0 - POOL.edge, POOL.x1 + POOL.edge, POOL.y1 + POOL.edge));
/** What you can walk to, in the order the tour takes them. The terrace and the poolside are one space, sized together. */
export const ROOMS: Room[] = [
  room("Terrace", cut(deck, 1, 0.6, false), [-10.68, -5.75]),
  room("Living room", cut(big, 0, DINE, false), [-2.35, -1.15]),
  room("Dining room", cut(cut(big, 0, DINE, true), 0, COOK, false), [5.75, -2.4]),
  room("Kitchen", cut(big, 0, COOK, true), [12.3, -2.4]),
  room("Bedroom", suite, [-4.7, 2.2]),
  room("Bathroom", bath, [2.15, 6.5]),
  room("Poolside", cut(deck, 1, 0.6, true), [-11.8, 6.7]),
];
export const SIZES = { inside: Math.round(area(big) + area(suite) + area(hall) + area(bath)), outside: Math.round(area(deck) - wet), pool: `${(POOL.y1 - POOL.y0).toFixed(1)} by ${(POOL.x1 - POOL.x0).toFixed(1)} m` };
export const sizeOf = (r: Room) => (r.name === "Terrace" || r.name === "Poolside" ? null : r.size);

/** Everything drawn that isn't a room you tap, bottom first: what it is, and its shape. */
export const LINES: { kind: "slab" | "rest" | "pool" | "rug" | "thing" | "wall" | "glass" | "door"; d: string }[] = [
  { kind: "slab", d: path(edge) },
  { kind: "rest", d: path([[5.4, 0.25], [EAST, 0.25], ...CORNER, [5.4, NORTH]]) + path(rect(-0.4, 0.25, 2.3, 3.7)) },
  { kind: "pool", d: path(pool) },
  { kind: "rug", d: path(rect(-5, -6.7, 0.6, -2.2)) + path(rect(3.5, -6.8, 8.5, -3.6)) + path(rect(-4.6, 3.1, -1.4, 7.3)) },
  // Sofas, armchairs and low tables.
  { kind: "thing", d: path(rect(-4.15, -7.35, -0.45, -6.35)) + path(rect(-4.15, -7.35, -0.45, -7.08)) + path(rect(0.5, -5.6, 1.55, -3.1)) + path(rect(1.28, -5.6, 1.55, -3.1)) },
  { kind: "thing", d: path(oval(-5.05, -3.55, 0.44, 0.44)) + path(oval(-5.05, -5.05, 0.44, 0.44)) + path(oval(-2.4, -4.55, 0.64, 0.44)) + path(oval(-1.35, -4, 0.32, 0.32)) },
  // Dining table and its eight chairs.
  { kind: "thing", d: path(oval(6, -5.2, 1.75, 0.61, 40)) + [-1.05, 0, 1.05].map((x) => path(rect(5.76 + x, -6.3, 6.24 + x, -5.88)) + path(rect(5.76 + x, -4.52, 6.24 + x, -4.1))).join("") + path(rect(3.75, -5.44, 4.15, -4.96)) + path(rect(7.85, -5.44, 8.25, -4.96)) },
  // Kitchen: the tall run along the wall, the island and its stools. A cabinet by the dining table.
  { kind: "thing", d: path(rect(9.1, -0.66, 15.3, 0)) + path(rect(10.4, -5.3, 14, -4.1)) + [0, 1, 2, 3].map((i) => path(oval(10.95 + i * 0.84, -5.62, 0.21, 0.21, 16))).join("") + path(rect(5.3, -0.5, 7.7, 0)) },
  // Bed, pillows, bench, bedside tables and a chair.
  { kind: "thing", d: path(rect(-2.93, 4.22, -0.78, 6.18)) + path(rect(-1.35, 4.36, -0.85, 5.08)) + path(rect(-1.35, 5.32, -0.85, 6.04)) + path(rect(-3.48, 4.45, -3.05, 5.95)) + path(rect(-1.1, 3.5, -0.77, 4.06)) + path(rect(-1.1, 6.34, -0.77, 6.9)) + path(oval(-6.9, 8.55, 0.44, 0.44)) },
  // The bath, the toilet, the two basins and the shower.
  { kind: "thing", d: path(oval(2.05, 8.92, 0.88, 0.41, 40)) + path(oval(2.05, 8.92, 0.74, 0.29, 40)) + path(rect(-0.35, 9.75, 0.67, 9.95)) + path(oval(0.16, 9.47, 0.19, 0.28)) + path(rect(0.67, 9.02, 0.77, 9.95)) + path(rect(4.69, 4.42, 5.25, 7.12)) + path(oval(4.95, 5.06, 0.19, 0.24)) + path(oval(4.95, 6.48, 0.19, 0.24)) + path(oval(BATH.shower[0], BATH.shower[1], 0.2, 0.2)) },
  // Four lifts and a stair, where the front door is.
  { kind: "thing", d: [0, 1, 2, 3].map((i) => path(rect(7.2 + (i % 2) * 2.3, 1.1 + Math.floor(i / 2) * 2.4, 9.2 + (i % 2) * 2.3, 3.1 + Math.floor(i / 2) * 2.4)) + path([[7.2 + (i % 2) * 2.3, 1.1 + Math.floor(i / 2) * 2.4], [9.2 + (i % 2) * 2.3, 3.1 + Math.floor(i / 2) * 2.4]], false) + path([[9.2 + (i % 2) * 2.3, 1.1 + Math.floor(i / 2) * 2.4], [7.2 + (i % 2) * 2.3, 3.1 + Math.floor(i / 2) * 2.4]], false)).join("") + path(rect(12.4, 1.1, 14.8, 5.5)) + Array.from({ length: 10 }, (_, i) => path([[12.4, 1.5 + i * 0.4], [14.8, 1.5 + i * 0.4]], false)).join("") },
  // Out on the terrace: a sofa, a fire bowl and two loungers.
  { kind: "thing", d: path(rect(-12.5, -10.35, -9.9, -9.33)) + path(oval(-11.2, -8.1, 0.5, 0.5)) + path(rect(-11.72, -3.68, -9.68, -2.92)) + path(rect(-11.72, -2.08, -9.68, -1.32)) },
  // The fireplace, then the walls, with the doorways left open.
  { kind: "wall", d: path(rect(-5.6, -0.22, -3.9, 0)) + path(rect(-3.9, 0, 0.3, 0.12)) + path(rect(0.3, -0.22, 2.2, 0)) },
  { kind: "wall", d: path(rect(WEST, 0, -8.2, 0.25)) + path(rect(-6.5, 0, 3, 0.25)) + path(rect(4.5, 0, EAST, 0.25)) + path(rect(-0.6, 0.25, -0.35, 7.45)) + path(rect(-0.6, 8.4, -0.35, NORTH)) + path(rect(-0.35, 3.6, 2.4, 3.85)) + path(rect(5.25, 3.6, 5.5, NORTH)) + path(rect(WEST, 9.95, BATH.window[0], NORTH + 0.1)) + path(rect(BATH.window[1], 9.95, CORNER[1][0], NORTH + 0.1)) + path(rect(2.2, 0.25, 2.4, 3.8)) + path(rect(5.4, 0.25, 5.6, 1.4)) + path(rect(5.4, 2.4, 5.6, 3.8)) + path(rect(2.4, 3.6, 5.4, 3.85)) },
  { kind: "glass", d: path([[WEST, 0.25], [WEST, -3.7]], false) + path([[WEST, -4.95], ...arc(WEST + 5, SOUTH + 5, 5, 180, 270, 12), ...arc(EAST - 5, SOUTH + 5, 5, 270, 360, 12), ...CORNER], false) + path([[WEST, 0.25], [WEST, 5.75]], false) + path([[WEST, 6.95], [WEST, 9.95]], false) + path([[BATH.window[0], 10.03], [BATH.window[1], 10.03]], false) + path([[3.45, 9.95], [3.45, 8.45]], false) + path([[3.45, 7.35], [BATH.x1, 7.35]], false) },
  { kind: "door", d: path([[WEST - 0.18, -4.95], [WEST - 0.18, -2.6]], false) + path([[WEST - 0.18, 6.95], [WEST - 0.18, 4.6]], false) + path([[5.5, 1.4], [5.5, 2.4]], false) },
];

export const INK: Record<(typeof LINES)[number]["kind"], { fill: string; stroke: string; width: number }> = {
  slab: { fill: "#1d2a40", stroke: "#8fa3c4", width: 0.08 },
  rest: { fill: "url(#tw-rest)", stroke: "none", width: 0 },
  pool: { fill: "#2f8fa8", stroke: "#9fe3ee", width: 0.07 },
  rug: { fill: "#ffffff0f", stroke: "none", width: 0 },
  thing: { fill: "#24334d", stroke: "#a9b9d4", width: 0.06 },
  wall: { fill: "#f4efe6", stroke: "none", width: 0 },
  glass: { fill: "none", stroke: "#cfe0f7", width: 0.13 },
  door: { fill: "none", stroke: "#ffc988", width: 0.1 },
};
export const REST: { words: string[]; at: Pt } = { words: ["Lifts and stairs"], at: [10.7, 7.1] };
