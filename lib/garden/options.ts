/** What you can choose, and what it adds to the made-up price. */
export const SIZES = [
  { id: "s", name: "4 × 3 m", note: "Room for one", price: 19500 },
  { id: "m", name: "5.5 × 3.5 m", note: "The usual one", price: 26500 },
  { id: "l", name: "7 × 4.2 m", note: "Room for a few", price: 34500 },
] as const;
export const CLADS = [
  { id: "cedar", name: "Cedar", price: 1400, chip: "#b9773f" },
  { id: "black", name: "Black larch", price: 0, chip: "#25272a" },
  { id: "sage", name: "Sage", price: 600, chip: "#75816f" },
  { id: "silver", name: "Silvered larch", price: 900, chip: "#a39c90" },
] as const;
export const DOORS = [
  { id: "bifold", name: "Bifold", price: 1600 },
  { id: "slide", name: "Sliding", price: 900 },
  { id: "french", name: "French", price: 0 },
] as const;
export const USES = [
  { id: "office", name: "Office" },
  { id: "snug", name: "Snug" },
  { id: "gym", name: "Gym" },
] as const;

export type Choice = { size: (typeof SIZES)[number]["id"]; clad: (typeof CLADS)[number]["id"]; doors: (typeof DOORS)[number]["id"]; use: (typeof USES)[number]["id"] };
export const START: Choice = { size: "m", clad: "cedar", doors: "bifold", use: "snug" };

const cost = (list: readonly { id: string; price: number }[], id: string) => list.find((q) => q.id === id)!.price;
export const total = (c: Choice) => cost(SIZES, c.size) + cost(CLADS, c.clad) + cost(DOORS, c.doors);
export const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;
