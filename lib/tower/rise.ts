import { HOMES, levelY } from "./homes";

/**
 * The opening, in seconds: down through the cloud to an empty quay, the tower going up a floor at a time behind a
 * crane, and the lights coming on. All of it comes from the one clock, so it can be scrubbed either way.
 */
export const SECS = 12.4;
/** Every floor is in, glass and all, once `rise` gets here. */
export const TOPPED = HOMES + 8;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, t: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export type Frame = {
  /** How many floors of bare frame are up. Glass, pools and rails follow a few floors behind. */
  rise: number;
  /** How many floors have their lights on. */
  lights: number;
  /** The building site on the quay: 1 is mud and cabins, 0 is paving and trees. */
  site: number;
  /** How high the crane's jib is above the water, and how far round it has swung. */
  crane: number;
  swing: number;
  view: { az: number; el: number; dist: number; y: number };
};
/** The last view has to be the page's own first one, or it jumps as you take over. */
export function frame(t: number, end: { az: number; el: number; dist: number; y: number }): Frame {
  // Slow over the first few floors, then away.
  const up = clamp((t - 3.7) / 6.3);
  const rise = TOPPED * (up < 0.25 ? up * up * 2.29 : 0.143 + (up - 0.25) * 1.143);
  const down = smooth(0, 3.4, t);
  const away = smooth(4, 10, t);
  const near = { az: end.az - 0.75, el: 0.36, dist: 165, y: 16 };
  const high = { az: end.az - 1.25, el: 0.1, dist: 300, y: 250 };
  const at = (k: "az" | "el" | "dist" | "y") => mix(mix(high[k], near[k], down), end[k], away);
  const top = levelY(Math.min(rise, HOMES + 1)) + mix(22, 13, smooth(20, HOMES, rise));
  return {
    rise,
    lights: (HOMES + 4) * smooth(9.7, 12, t),
    site: 1 - smooth(9.6, 10.9, t),
    crane: mix(-30, top, smooth(2.2, 4.2, t) * (1 - smooth(9.9, 11.7, t))),
    swing: 2.6 + t * 0.32 + 0.5 * Math.sin(t * 1.3),
    view: { az: at("az"), el: at("el"), dist: at("dist"), y: at("y") },
  };
}
/** What to say as it goes. */
export const SAYS: [number, string][] = [
  [0, "Skerryvane"],
  [2.6, "An empty quay on the bay"],
  [4.9, "One home to each floor"],
  [9.9, "Then the lights come on"],
];
export const says = (t: number) => SAYS.reduce((a, [at, s]) => (t >= at ? s : a), SAYS[0][1]);
/** The floor being poured, for the counter. */
export const poured = (rise: number) => Math.min(HOMES, Math.max(0, Math.floor(rise)));
