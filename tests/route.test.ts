import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PLACES } from "../lib/tower/places";
import { inRoom, inSuite, type Pt } from "../lib/tower/plan";
import { clear, long, route, type Solid } from "../lib/tower/route";

const solid = JSON.parse(readFileSync("public/scenes/tower/scene.json", "utf8")).SOLID as Solid[];
// Give or take the width of a finger, for corners.
const fits = (x: number, y: number) => [[0, 0], [0.06, 0], [-0.06, 0], [0, 0.06], [0, -0.06]].some(([i, j]) => clear(x + i, y + j, solid));
const where = (n: string): Pt => PLACES.find((p) => p.name === n)!.pos.slice(0, 2) as Pt;

test("every place can be walked to from every other, round the furniture", () => {
  for (const a of PLACES)
    for (const b of PLACES) {
      if (a === b) continue;
      const p = route(where(a.name), where(b.name), solid);
      p.slice(1).forEach((q, i) => {
        for (let f = 0; f < 1; f += 0.1) assert.ok(fits(p[i][0] + (q[0] - p[i][0]) * f, p[i][1] + (q[1] - p[i][1]) * f), `${a.name} to ${b.name} at ${q}`);
      });
    }
});

test("the terrace and the pool are a walk along the terrace, not through the home", () => {
  const p = route(where("Terrace"), where("Poolside"), solid);
  assert.ok(p.every(([x, y]) => !inRoom(x, y) && !inSuite(x, y)));
  assert.ok(long(p) < 15.5, `${long(p)} m`);
  assert.ok(long(route(where("Bedroom"), where("Poolside"), solid)) < 8);
});
