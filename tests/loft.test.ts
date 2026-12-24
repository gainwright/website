import assert from "node:assert/strict";
import { test } from "node:test";
import { START, fits, price } from "@/lib/loft/options";
import { HOUSE, added, clear, floorArea, headroom, limit, loftsOf, planning, walk, type HouseId, type Solid } from "@/lib/loft/plan";

const houses = Object.keys(HOUSE) as HouseId[];

test("rooflights add nothing outside the roof, and every other loft adds something", () => {
  for (const h of houses) for (const t of loftsOf(h)) (t === "now" || t === "light" ? assert.equal : assert.notEqual)(Math.round(added(h, t)), 0, `${h} ${t}`);
});
test("the volume a hip gains matches the sum on paper", () => {
  const { d, pitch } = HOUSE.detached;
  const rise = (d / 2) * Math.tan((pitch * Math.PI) / 180);
  // Each end goes from a third to a half of the box round it.
  const each = (d * (d / 2) * rise) / 2 - (d * (d / 2) * rise) / 3;
  assert.ok(Math.abs(added("detached", "hip") - 2 * each) < 0.4);
});
test("each conversion gives more standing room than the one before", () => {
  for (const h of houses) {
    const stand = loftsOf(h).slice(1).map((t) => floorArea(h, t, 1.8).stand);
    for (let i = 1; i < stand.length; i++) assert.ok(stand[i] > stand[i - 1], `${h}: ${stand.map((s) => s.toFixed(1))}`);
  }
});
test("a taller person can stand in less of it, and nobody in more than there is", () => {
  const a = floorArea("semi", "light", 1.6);
  const b = floorArea("semi", "light", 1.95);
  assert.ok(b.stand < a.stand && a.stand < a.all && a.all === b.all);
});
test("the ceiling is lowest at the front and never above the flat part", () => {
  assert.ok(headroom("terrace", "light", 2.5, 2.1) < headroom("terrace", "light", 2.5, 3));
  assert.equal(headroom("terrace", "light", 2.5, 4.1), 2.4);
  assert.equal(headroom("terrace", "light", 2.5, 0.5), 0);
  assert.equal(headroom("terrace", "dormer", 2.5, 7.4), 2.4);
});
test("planning: within the limit, over the road, and walls that don't match", () => {
  assert.equal(planning("terrace", "dormer", "match").ok, "yes");
  assert.equal(planning("semi", "hip", "match").ok, "yes");
  assert.ok(added("semi", "hip") < limit("semi"));
  assert.equal(planning("terrace", "mansard", "match").ok, "no");
  assert.equal(planning("semi", "dormer", "zinc").ok, "ask");
  assert.equal(planning("semi", "light", "zinc").ok, "yes");
});
test("a price only counts what is on the house", () => {
  const c = { ...START, loft: "light" as const };
  assert.equal(price(c), price({ ...c, walls: "zinc" }));
  assert.ok(price({ ...c, cover: "slate" }) > price(c));
  assert.equal(price(START), 0);
  assert.equal(fits("semi", "mansard"), "dormer");
});
test("the walk goes round the bed, and never far out of the way", () => {
  const bed: Solid = [2.1, 1.7, 3.9, 4.1];
  const way = walk("semi", "hip", [1.6, 3], [4.3, 3], [bed]);
  assert.ok(way.length > 1);
  let [p, long] = [[1.6, 3] as [number, number], 0];
  for (const q of way) {
    for (let i = 0; i <= 10; i++) assert.ok(clear("semi", "hip", p[0] + ((q[0] - p[0]) * i) / 10, p[1] + ((q[1] - p[1]) * i) / 10, [[2.15, 1.75, 3.85, 4.05]]));
    long += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  assert.ok(long < 4.7, String(long));
});
