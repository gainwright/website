import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { Rail } from "../lib/live3d/rail";

const v = (x: number, z: number) => new THREE.Vector3(x, 1.6, z);
const walk = () =>
  new Rail([
    { pos: v(-5, 12), look: v(0, 0), fov: 62, out: true, stop: true },
    { pos: v(-1, 2), look: v(0, -3), fov: 66, stop: true },
    { pos: v(1, -1), look: v(-2, -3), fov: 74, stop: true },
    { pos: v(0, -2), look: v(0, 7), fov: 72, stop: true },
    { pos: v(5, 12), look: v(0, 0), fov: 62, out: true, stop: true },
  ]);
const dt = 1 / 60;

test("swipe after swipe never goes backwards or jumps", () => {
  const r = walk();
  let was = r.s;
  let speed = 0;
  for (let swipe = 0; swipe < 12; swipe++) {
    for (let i = 0; i < 24; i++) {
      if (i < 9) r.push(0.45, true);
      if (i === 9) r.release();
      r.step(dt);
      const now = (r.s - was) / dt;
      assert.ok(r.s >= was - 1e-9, "went backwards");
      assert.ok(Math.abs(now - speed) < 9, `lurched from ${speed} to ${now}`);
      assert.ok(now < 12, `raced along at ${now}`);
      speed = now;
      was = r.s;
    }
  }
  assert.ok(r.s > 15);
});

test("it answers at once when you turn back", () => {
  const r = walk();
  for (let i = 0; i < 20; i++) (r.push(0.5, true), r.step(dt));
  const top = r.s;
  for (let i = 0; i < 20; i++) (r.push(-0.5, true), r.step(dt));
  assert.ok(r.s < top);
});

test("the picture moves evenly, with no sudden turn of the head", () => {
  const r = walk();
  let last = 0;
  for (let s = 0.1; s < r.length; s += 0.1) {
    const [a, b] = [r.pose(s - 0.1), r.pose(s)];
    const turn = (b[3] - a[3]) / 0.1;
    assert.ok(Math.abs(turn) < 0.75);
    assert.ok(Math.abs(turn - last) < 0.12, `turn jumped at ${s}`);
    last = turn;
  }
});

test("a slow frame lands in the same place as many quick ones", () => {
  const [a, b] = [walk(), walk()];
  a.push(4, false);
  b.push(4, false);
  for (let i = 0; i < 60; i++) a.step(dt);
  for (let i = 0; i < 10; i++) b.step(0.1);
  assert.ok(Math.abs(a.s - b.s) < 0.02);
});

test("a long flight can count for less, and still ends up in the same place", () => {
  const far = (pace?: number) =>
    new Rail([
      { pos: v(0, 300), look: v(0, 0), fov: 40, out: true, stop: true, pace },
      { pos: v(0, 20), look: v(0, 0), fov: 60, stop: true, pace },
    ]);
  const [slow, quick] = [far(), far(0.02)];
  assert.ok(slow.length > 270);
  assert.ok(quick.length < 8);
  assert.ok(Math.abs(quick.pose(quick.length)[2] - 20) < 0.01);
});
