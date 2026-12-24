import assert from "node:assert/strict";
import { test } from "node:test";
import { HOMES, home, levelY, pounds } from "../lib/tower/homes";
import { inRoom, inSuite, onTerrace } from "../lib/tower/plan";

test("prices go up with the floors, and are written out in full", () => {
  for (let l = 2; l <= HOMES; l++) assert.ok(home(l).price >= home(l - 1).price, `level ${l}`);
  assert.equal(pounds(home(HOMES).price), "£5,375,000");
  assert.ok(!home(HOMES).taken);
  assert.ok(levelY(2) - levelY(1) > 3);
});

test("the plan knows a room from the terrace, and the open air from both", () => {
  assert.ok(inRoom(2, -5) && !inSuite(2, -5) && !onTerrace(2, -5));
  assert.ok(inSuite(-4, 5) && !inRoom(-4, 5));
  assert.ok(onTerrace(-10.5, 0) && !inRoom(-10.5, 0));
  // Past the round corners, where the floor stops.
  assert.ok(!inRoom(-8.3, -9.9));
  assert.ok(!onTerrace(-16.8, 11.3));
  assert.ok(!onTerrace(-30, 0));
});
