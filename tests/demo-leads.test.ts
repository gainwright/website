// The leads board demo: the made-up calls move the right leads, and the board stays consistent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOTES, SEED, STAGES } from "@/lib/demo-leads/data";
import { addLead, applyNote, editLead, groupDigits, money, moveLead, parseBoard, pendingNote, seedBoard, totals } from "@/lib/demo-leads/engine";

const T = Date.UTC(2026, 11, 15, 10);

test("every call is about a lead on the board or one it creates first", () => {
  const known = new Set(SEED.map((l) => l.id));
  for (const n of NOTES) {
    if (n.change.create) known.add(n.change.lead);
    assert.ok(known.has(n.change.lead), n.id);
    if (n.change.stage) assert.ok(STAGES.some((s) => s.id === n.change.stage), n.id);
  }
});

test("playing every call in order changes the board as the notes say", () => {
  let b = seedBoard(T);
  let i = 0;
  for (let n = pendingNote(b); n; n = pendingNote(b)) b = applyNote(b, n, T + ++i * 60_000);
  assert.equal(b.nextNote, NOTES.length);
  assert.equal(b.feed.length, NOTES.length);
  assert.equal(b.feed[0].note, NOTES[NOTES.length - 1].id);
  const get = (id: string) => b.leads.find((l) => l.id === id)!;
  assert.equal(get("otter").stage, "proposal");
  assert.equal(get("otter").value, 158000);
  assert.equal(get("calder").stage, "won");
  assert.equal(get("brindle").stage, "won");
  assert.equal(get("northgate").stage, "lost");
  assert.equal(get("wren").source, "Granola");
  assert.equal(b.leads.length, SEED.length + 2);
  assert.equal(get("otter").history.filter((h) => h.note).length, 2);
});

test("a note says what it changed", () => {
  const b = applyNote(seedBoard(T), NOTES[0], T);
  assert.deepEqual(b.feed[0].effects, ["Moved to Site survey", "Value £140,000 → £160,000", "Next step: Site survey Tue 10:00"]);
  const created = applyNote(b, NOTES.find((n) => n.id === "n3")!, T);
  assert.equal(created.feed[0].effects[0], "New lead: Wren Theatre Company");
});

test("moving and editing a lead by hand is recorded, and a no-op changes nothing", () => {
  const b = seedBoard(T);
  assert.equal(moveLead(b, "juniper", "new", T), b);
  const moved = moveLead(b, "juniper", "survey", T + 1);
  const j = moved.leads.find((l) => l.id === "juniper")!;
  assert.equal(j.stage, "survey");
  assert.equal(j.history.at(-1)!.text, "You moved it to Site survey");
  assert.equal(editLead(moved, "juniper", { value: j.value, next: j.next }, T), moved);
  const edited = editLead(moved, "juniper", { value: 15000 }, T + 2).leads.find((l) => l.id === "juniper")!;
  assert.equal(edited.value, 15000);
});

test("totals count open, won and per-stage values", () => {
  const b = addLead(seedBoard(T), { company: "Test Ltd", contact: "A", value: 1000, stage: "new", owner: "TH", source: "Phone" }, T);
  const t = totals(b);
  const open = SEED.filter((l) => ["new", "discovery", "survey", "proposal"].includes(l.stage));
  assert.equal(t.pipeline, open.reduce((s, l) => s + l.value, 0) + 1000);
  assert.equal(t.stage.new.count, SEED.filter((l) => l.stage === "new").length + 1);
  assert.equal(t.won, 31000);
});

test("money and a stored board read back", () => {
  assert.equal(money(9000), "£9,000");
  assert.equal(money(16500), "£16,500");
  assert.equal(money(1_250_000), "£1,250,000");
  assert.equal(money(0), "£0");
  assert.equal(groupDigits("160000"), "160,000");
  assert.equal(groupDigits("£24,500"), "24,500");
  assert.equal(groupDigits(""), "");
  const b = seedBoard(T);
  assert.deepEqual(parseBoard(JSON.stringify(b)), b);
  assert.equal(parseBoard("{nope"), null);
  assert.equal(parseBoard(JSON.stringify({ version: 2 })), null);
});
