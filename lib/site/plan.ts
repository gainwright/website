/** Where things stand, in metres: x east, y north, z up. docs/scenes/live-3d/yard.py has the same numbers. */
export type P3 = [number, number, number];

/** Inside the hoarding: x0, y0, x1, y1. */
export const YARD = [-34, -36, 34, 18] as const;
/** `top` is where it turns on the mast, `jib` where the ropes come down from. */
export const CRANE = { x: 20, y: -2, top: 36, jib: 41.4, reach: 19.4, start: (206 * Math.PI) / 180, low: (128 * Math.PI) / 180, high: (250 * Math.PI) / 180 };
/** Where the load goes: two timbers on the top deck. */
export const TARGET = { x: CRANE.x + CRANE.reach * Math.cos((184 * Math.PI) / 180), y: CRANE.y + CRANE.reach * Math.sin((184 * Math.PI) / 180), hook: 23.08 };

/** From the crane's own way of looking at things, along its jib, to the site's. */
export function onCrane([x, y, z]: P3, turn: number): P3 {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [CRANE.x + x * c - y * s, CRANE.y + x * s + y * c, z];
}
const DIG = { x: 12.5, y: -22.6, turn: (10 * Math.PI) / 180 };
/** The same for the digger. */
export function onDigger([x, y, z]: P3): P3 {
  const [c, s] = [Math.cos(DIG.turn), Math.sin(DIG.turn)];
  return [DIG.x + x * c - y * s, DIG.y + x * s + y * c, z];
}
