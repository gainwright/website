import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PLACES } from "../lib/tower/places";
import { inBath, inRoom, inSuite, type Pt } from "../lib/tower/plan";
import { clear, long, route, stroll, type Solid } from "../lib/tower/route";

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

test("the bathroom is through the bedroom, and nowhere else", () => {
  const p = route(where("Bedroom"), where("Bathroom"), solid);
  assert.ok(p.every(([x, y]) => inSuite(x, y) || inBath(x, y, -0.3)), `${p}`);
  assert.ok(route(where("Kitchen"), where("Bathroom"), solid).some(([x, y]) => inSuite(x, y)));
});

/** Holds a key down: the same way for so many metres. */
const hold = (from: Pt, way: Pt, metres: number) => {
  let p = from;
  for (let i = 0; i < metres / 0.05; i++) {
    p = stroll(p, [way[0] * 0.05, way[1] * 0.05], solid);
    assert.ok(clear(p[0], p[1], solid), `in something at ${p}`);
  }
  return p;
};

test("walking by hand never goes through a wall or the furniture", () => {
  for (const a of PLACES)
    for (let k = 0; k < 24; k++) {
      const t = (k / 24) * Math.PI * 2;
      hold(where(a.name), [Math.cos(t), Math.sin(t)], 30);
    }
});

test("walking by hand gets you through the doorways, even a little off", () => {
  for (const x of [-7.9, -7.35, -6.9]) assert.ok(inSuite(...hold([x, -1.6], [0, 1], 4)), `${x}`);
  for (const y of [-5.0, -4.3, -3.7]) assert.ok(hold([-7.4, y], [-1, 0], 3)[0] < -9, `${y}`);
  for (const y of [7.55, 7.9, 8.3]) assert.ok(inBath(...hold([-1.6, y], [1, 0], 3)), `${y}`);
});

test("walking into a wall at a slant slides along it", () => {
  const p = hold([-10.2, 7.6], [-0.6, -0.8], 3);
  assert.ok(p[1] < 6.5, `${p}`);
});
