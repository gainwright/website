import assert from "node:assert/strict";
import { test } from "node:test";
import { Crane } from "../lib/site/crane";
import { JOBS, placed } from "../lib/site/jobs";
import { fly, long, open } from "../lib/site/path";
import { CRANE, TARGET, type P3 } from "../lib/site/plan";

const gap = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("every flight between two jobs keeps clear of the building, and doesn't wander", () => {
  for (const turn of [CRANE.low, CRANE.start, CRANE.high])
    for (const a of JOBS)
      for (const b of JOBS) {
        if (a === b) continue;
        const [p, q] = [placed(a, turn).way.at(-1)!, placed(b, turn).way.at(-1)!];
        const way = fly(p, q, turn);
        assert.ok(gap(way[0], p) < 0.01 && gap(way.at(-1)!, q) < 0.01, `${a.id} to ${b.id} starts and ends where it should`);
        for (let i = 1; i < way.length; i++)
          for (let t = 0; t <= 1; t += 0.05) {
            const at = way[i].map((v, k) => way[i - 1][k] + (v - way[i - 1][k]) * t) as P3;
            if (gap(at, p) < 3 || gap(at, q) < 3) continue;
            assert.ok(open(at, 0.3, turn), `${a.id} to ${b.id} goes through something at ${at.map((v) => v.toFixed(1))}`);
          }
        // The building is in the way of some, so they go round it, but never twice as far as a bird would.
        assert.ok(long(way) < gap(p, q) * 1.7 + 6, `${a.id} to ${b.id}: ${long(way).toFixed(0)} m for ${gap(p, q).toFixed(0)} m`);
      }
});

test("the crane can be landed by someone who swings, waits and lowers", () => {
  const c = new Crane();
  const dt = 1 / 60;
  const goal = Math.atan2(TARGET.y - CRANE.y, TARGET.x - CRANE.x) + Math.PI * 2;
  let t = 0;
  for (; t < 120 && c.landed === null; t += dt) {
    const left = goal - c.turn;
    c.hold = { slew: Math.abs(left) < 0.02 ? 0 : left > 0 ? 1 : -1, hook: Math.abs(left) < 0.03 && c.swing < 0.4 ? -1 : 0 };
    c.step(dt);
  }
  assert.ok(c.landed !== null, "never landed");
  assert.ok(c.landed! > 5 && c.landed! < 60, `took ${c.landed} s`);
  c.reset();
  assert.equal(c.landed, null);
  assert.equal(c.turn, CRANE.start);
});

test("the load never sinks into the deck, wherever you put it", () => {
  const c = new Crane();
  c.hold = { slew: -1, hook: -1 };
  for (let t = 0; t < 40; t += 1 / 30) {
    c.step(1 / 30);
    if (Math.abs(c.x) < 17 && Math.abs(c.y) < 10) assert.ok(c.hook > 22.9, `hook at ${c.hook}`);
    if (c.landed !== null) break;
  }
});
