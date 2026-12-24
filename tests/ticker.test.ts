import assert from "node:assert/strict";
import { test } from "node:test";
import { Ticker } from "../lib/live3d/ticker";

function screen() {
  let waiting: ((now: number) => void)[] = [];
  let now = 0;
  return {
    clock: { ask: (f: (now: number) => void) => waiting.push(f), drop: () => void (waiting = []), now: () => now },
    /** One refresh of the screen. Says how many frames were drawn in it. */
    refresh() {
      const due = waiting;
      waiting = [];
      now += 16;
      due.forEach((f) => f(now));
      return due.length;
    },
  };
}

test("waking from inside a frame never draws twice", () => {
  const s = screen();
  const t: Ticker = new Ticker(() => (t.wake(), t.wake(), true), () => true, s.clock);
  t.wake();
  t.wake();
  for (let i = 0; i < 30; i++) assert.equal(s.refresh(), 1);
});

test("it stops when nothing moves, and starts again when woken", () => {
  const s = screen();
  const t = new Ticker(() => false, () => true, s.clock);
  t.wake();
  let drawn = 0;
  for (let i = 0; i < 20; i++) drawn += s.refresh();
  assert.ok(drawn > 0 && drawn < 6);
  t.wake();
  assert.equal(s.refresh(), 1);
});

test("a hidden page draws nothing, and picks up when it is back", () => {
  const s = screen();
  let shown = true;
  const t = new Ticker(() => true, () => shown, s.clock);
  t.wake();
  s.refresh();
  shown = false;
  s.refresh();
  assert.equal(s.refresh(), 0);
  shown = true;
  t.wake();
  assert.equal(s.refresh(), 1);
});
