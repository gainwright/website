import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanBag, noStatsCookie, optedOut } from "../lib/stats";

test("a visitor who said no is not counted", () => {
  assert.equal(optedOut("a=b; gw-no-stats=1"), true);
  assert.equal(optedOut("gw-no-stats=; a=1"), false);
  assert.equal(optedOut("not-gw-no-stats=1"), false);
  assert.equal(optedOut(""), false);
});

test("the choice covers the demo as well, and can be undone", () => {
  assert.match(noStatsCookie(true, "gainwright.ai"), /^gw-no-stats=1; .*domain=gainwright\.ai; secure$/);
  assert.match(noStatsCookie(false, "gainwright.ai"), /max-age=0/);
  assert.doesNotMatch(noStatsCookie(true, "localhost"), /domain/);
});

test("no address keeps its query string, heatmap points included", () => {
  const bag = {
    $current_url: "https://gainwright.ai/crm?email=a@b.c#x",
    label: "Why? Because",
    $heatmap_data: { "https://gainwright.ai/crm?email=a@b.c": [{ x: 1 }], "https://gainwright.ai/crm#job": [{ x: 2 }] },
  };
  cleanBag(bag);
  assert.deepEqual(bag, {
    $current_url: "https://gainwright.ai/crm",
    label: "Why? Because",
    $heatmap_data: { "https://gainwright.ai/crm": [{ x: 1 }, { x: 2 }] },
  });
});
