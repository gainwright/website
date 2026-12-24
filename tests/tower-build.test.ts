import assert from "node:assert/strict";
import { test } from "node:test";
import { BOX, LINES, ROOMS, SIZES, area } from "../lib/tower/drawing";
import { HOMES, home } from "../lib/tower/homes";
import { inBath, inRoom, inSuite, onTerrace } from "../lib/tower/plan";
import { SECS, TOPPED, frame, poured, says } from "../lib/tower/rise";
import { days, free } from "../lib/tower/visit";

const end = { az: -0.8, el: 0.13, dist: 262, y: 74 };

test("the tower starts as an empty quay and ends exactly where the page takes over", () => {
  const a = frame(0, end);
  assert.equal(a.rise, 0);
  assert.equal(a.lights, 0);
  assert.equal(a.site, 1);
  const b = frame(SECS, end);
  assert.ok(b.rise >= TOPPED && b.lights >= HOMES + 3 && b.site === 0);
  for (const k of ["az", "el", "dist", "y"] as const) assert.ok(Math.abs(b.view[k] - end[k]) < 1e-9, k);
});
test("floors only ever go up, and none is skipped by the counter", () => {
  let last = frame(0, end);
  const seen = new Set<number>();
  for (let t = 0; t <= SECS; t += 1 / 60) {
    const f = frame(t, end);
    assert.ok(f.rise >= last.rise && f.lights >= last.lights);
    assert.ok(Math.abs(f.view.az - last.view.az) < 0.02 && Math.abs(f.view.y - last.view.y) < 3.2);
    seen.add(poured(f.rise));
    last = f;
  }
  assert.equal(seen.size, HOMES + 1);
});
test("the lights wait until the glass is in", () => {
  for (let t = 0; t <= SECS; t += 0.05) if (frame(t, end).lights > 0.5) assert.ok(frame(t, end).rise > HOMES + 5);
});
test("there is always something to read", () => {
  assert.equal(says(0), "Skerryvane");
  assert.equal(says(SECS), "Then the lights come on");
});

test("every room's name sits in its own room", () => {
  for (const r of ROOMS) {
    const [x, y] = r.label;
    const ok = r.name === "Bedroom" ? inSuite(x, y) : r.name === "Bathroom" ? inBath(x, y) : r.name === "Terrace" || r.name === "Poolside" ? onTerrace(x, y) : inRoom(x, y);
    assert.ok(ok, r.name);
  }
});
test("the sizes on the plan add up", () => {
  assert.equal(area([[0, 0], [4, 0], [4, 3], [0, 3]]), 12);
  const inside = ROOMS.filter((r) => !/Terrace|Poolside/.test(r.name)).reduce((s, r) => s + r.size, 0);
  // The lobby makes up the rest.
  assert.ok(Math.abs(SIZES.inside - inside - 10) <= 2, `${SIZES.inside} against ${inside}`);
});
test("nothing is drawn off the edge of the plan", () => {
  for (const { d } of LINES) {
    assert.ok(!d.includes("NaN"));
    for (const [, x, y] of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) assert.ok(+x > BOX[0] && +x < BOX[0] + BOX[2] && +y > BOX[1] && +y < BOX[1] + BOX[3]);
  }
});

test("visits skip Sundays and the bank holidays at Christmas", () => {
  const d = days(new Date(2026, 11, 24), 6).map((q) => `${q.getDate()}/${q.getMonth() + 1}`);
  assert.deepEqual(d, ["28/12", "29/12", "30/12", "31/12", "2/1", "4/1"]);
});
test("a taken floor points to the nearest free one", () => {
  for (let l = 1; l <= HOMES; l++) {
    const f = free(l);
    assert.ok(!home(f).taken);
    if (!home(l).taken) assert.equal(f, l);
  }
  assert.equal(free(12), 13);
});
