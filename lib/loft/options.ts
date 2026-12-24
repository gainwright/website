import { HOUSE, loftsOf, type HouseId, type LoftId } from "./plan";

export const HOUSES: { id: HouseId; name: string }[] = [
  { id: "terrace", name: "Terrace" },
  { id: "semi", name: "Semi" },
  { id: "detached", name: "Detached" },
];
/** Example prices: the middle of Checkatrade's 2026 range for a 30 m² conversion of each kind. */
export const LOFT: Record<LoftId, { name: string; price: number }> = {
  now: { name: "As it is", price: 0 },
  light: { name: "Rooflights", price: 27500 },
  dormer: { name: "Rear dormer", price: 50000 },
  hip: { name: "Hip to gable", price: 60000 },
  mansard: { name: "Mansard", price: 65000 },
};
export const COVERS = [
  { id: "slate", name: "Slate", chip: "#5f6873" },
  { id: "clay", name: "Clay tile", chip: "#a4553a" },
  { id: "concrete", name: "Grey tile", chip: "#8b8580" },
] as const;
export const WALLS = [
  { id: "match", name: "Match the roof", price: 0, chip: "" },
  { id: "zinc", name: "Zinc", price: 2400, chip: "#8f999f" },
  { id: "cedar", name: "Cedar", price: 1800, chip: "#b8814f" },
] as const;
export type Cover = (typeof COVERS)[number]["id"];
export type Walls = (typeof WALLS)[number]["id"];
export type Choice = { house: HouseId; loft: LoftId; cover: Cover; walls: Walls };

/** What is on each house today. A different covering means the whole roof is done again. */
export const TODAY: Record<HouseId, Cover> = { terrace: "slate", semi: "clay", detached: "clay" };
const RECOVER = 95;
export const START: Choice = { house: "semi", loft: "now", cover: TODAY.semi, walls: "match" };
export const hasDormer = (c: Choice) => c.loft === "dormer" || (c.loft === "hip" && c.house === "semi");
export function price(c: Choice) {
  if (c.loft === "now") return 0;
  const h = HOUSE[c.house];
  const roof = c.cover === TODAY[c.house] ? 0 : (h.w * h.d * RECOVER) / Math.cos((h.pitch * Math.PI) / 180);
  return Math.round((LOFT[c.loft].price + roof + (hasDormer(c) ? WALLS.find((w) => w.id === c.walls)!.price : 0)) / 500) * 500;
}
export const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;
/** The same loft on another house, or the closest that house can have. */
export const fits = (h: HouseId, t: LoftId): LoftId => (loftsOf(h).includes(t) ? t : t === "now" ? "now" : "dormer");
export const metres = (m: number) => `${m.toFixed(2)} m`;
export function feet(m: number) {
  const inches = Math.round(m / 0.0254);
  return `${Math.floor(inches / 12)} ft ${inches % 12}`;
}
