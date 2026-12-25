import * as THREE from "three";

/**
 * The plan of one floor, in Blender's metres: x east, y north. The same numbers are at the top of
 * docs/scenes/live-3d/tower.py, so the home that was lit there fits the tower that is drawn here.
 */
export const WEST = -8.5;
export const EAST = 15.6;
export const SOUTH = -10.1;
export const NORTH = 10.1;
export type Pt = [number, number];

export function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(a0 + ((a1 - a0) * i) / n);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}
/** Edge of the floor slab, all the way round. */
export const slab = (n = 12): Pt[] => [...arc(-11, -5.5, 6, 180, 270, n), ...arc(11, -5.5, 6, 270, 360, n), ...arc(11, 5.5, 6, 0, 90, n), ...arc(-11, 5.5, 6, 90, 180, n)];
/** The outside walls: glass from the north west corner round to the east, then the north side. */
export const walls: Pt[] = [[WEST, NORTH], [WEST, 0.1], [WEST, SOUTH + 5], ...arc(WEST + 5, SOUTH + 5, 5, 180, 270, 6).slice(1), ...arc(EAST - 5, SOUTH + 5, 5, 270, 360, 6), [EAST, 0], [EAST, NORTH]];
/** How many of those stretches belong to the home you can walk round. */
export const OWN = walls.length - 2;
/** The pool, and how far its edge comes out: x0, y0, x1, y1. */
export const POOL = { x0: -15.9, y0: -6.4, x1: -13.1, y1: 5.4, edge: 0.3, top: 0.45, water: 0.37 };

/** Inside the glass of the big room. */
export function inRoom(x: number, y: number, by = 0) {
  if (x < WEST + by || x > EAST - by || y < SOUTH + by || y > -by) return false;
  const corner = (cx: number, side: number) => (x - cx) * side > 0 && y < SOUTH + 5 && Math.hypot(x - cx, y - (SOUTH + 5)) > 5 - by;
  return !corner(WEST + 5, -1) && !corner(EAST - 5, 1);
}
export const inSuite = (x: number, y: number, by = 0) => x > WEST + by && x < -0.6 - by && y > 0.25 + by && y < 9.95 - by;
/** The bathroom off the bedroom, its window on the north side, and the middle of its rain shower. */
export const BATH = { x0: -0.35, y0: 3.85, x1: 5.25, y1: 9.95, window: [0.95, 3.15], shower: [4.38, 8.72, 2.32] } as const;
export const inBath = (x: number, y: number, by = 0) => x > BATH.x0 + by && x < BATH.x1 - by && y > BATH.y0 + by && y < BATH.y1 - by;
export function onTerrace(x: number, y: number, by = 0) {
  if (x > WEST - by || x < -17 + by || Math.abs(y) > 11.5 - by) return false;
  return !(x < -11 && Math.abs(y) > 5.5 && Math.hypot(x + 11, Math.abs(y) - 5.5) > 6 - by);
}
