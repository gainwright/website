/** The made-up building: one home to a floor, each with the same rooms and its own view. */
export const HOMES = 34;
export const STOREY = 3.7;
/** The height of level 0, above the water. */
export const GROUND = 10.4;
export const levelY = (level: number) => GROUND + level * STOREY;

export type Home = { level: number; name: string; price: number; taken: boolean };
const TAKEN = new Set([2, 3, 5, 8, 9, 12, 15, 16, 20, 23, 27, 31]);
/** Example prices: they go up with the view. */
export const home = (level: number): Home => ({
  level,
  name: level === HOMES ? "The top floor" : `Level ${level}`,
  price: Math.round((1_450_000 + level * 42_000 + Math.max(0, level - 24) ** 2 * 14_000 + (level === HOMES ? 1_100_000 : 0)) / 25_000) * 25_000,
  taken: TAKEN.has(level),
});
export const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;
/** How high the living room floor is above the water, in whole metres. */
export const height = (level: number) => Math.round(levelY(level));
