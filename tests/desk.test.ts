import assert from "node:assert/strict";
import { test } from "node:test";
import { act, applied, filled, free, PEOPLE, shown, standing, terms, type Person } from "../lib/site/desk";
import { JOBS } from "../lib/site/jobs";

const jo: Person = { id: "mine-6", job: 6, name: "Jo", ticket: "ok", free: "in two weeks", onTime: true, stood: true, stage: "in", mine: true };
const at = (l: Person[]) => l.find((p) => p.id === jo.id)!;

test("one person goes from applying to placed, and each side sees them when it should", () => {
  let l = act(PEOPLE, { do: "apply", person: jo });
  assert.equal(applied(l, 6)[0].id, jo.id, "whoever has just applied is on top");
  assert.equal(shown(l, 6).length, 0, "the client sees nobody yet");
  l = act(l, { do: "short", id: jo.id });
  assert.equal(shown(l, 6).length, 0);
  l = act(l, { do: "send", job: 6 });
  assert.deepEqual(shown(l, 6).map((p) => p.id), [jo.id]);
  const slot = free(l)[0];
  l = act(l, { do: "book", id: jo.id, slot });
  assert.equal(standing(l, 6).say, `Interview ${slot}`);
  assert.ok(!free(l).includes(slot), "nobody else can have that time");
  l = act(l, { do: "place", id: jo.id });
  assert.ok(filled(l, 6));
  assert.equal(standing(l, 6).mood, "done");
  assert.equal(act(l, { do: "short", id: "Hazel Stroud" }), l, "a filled job is closed");
});
test("steps can't be skipped, and applying again replaces the first go", () => {
  let l = act(PEOPLE, { do: "apply", person: jo });
  for (const a of [{ do: "book", id: jo.id, slot: free(l)[0] }, { do: "place", id: jo.id }] as const) assert.equal(at(act(l, a)).stage, "in");
  l = act(l, { do: "apply", person: { ...jo, name: "Sam" } });
  assert.equal(l.filter((p) => p.mine).length, 1);
  assert.equal(at(l).name, "Sam");
  assert.equal(at(act(act(l, { do: "short", id: jo.id }), { do: "short", id: jo.id })).stage, "in");
});
test("every job has terms and people, and nobody is there twice", () => {
  JOBS.forEach((_, i) => {
    assert.ok(terms(i + 1).worth > 0);
    assert.ok(applied(PEOPLE, i + 1).length >= 2);
  });
  assert.equal(new Set(PEOPLE.map((p) => p.id)).size, PEOPLE.length);
});
