// The four lead tools, run against a fresh, empty lead file, and checked against what the board's own
// API then returns.
import { LEADS_FILE } from "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { callTool, TOOLS } from "@/lib/mcp/tools";
import { blank, create, type Lead } from "@/lib/leads/store";
import { GET as boardList } from "@/app/api/leads/route";
import { CRM_COOKIE, newCookie, passwordSet, setPassword } from "@/lib/crm/access";

const run = async (name: string, args?: unknown) => {
  const r = await callTool(name, args);
  return { ...r, text: r.content[0].text, data: r.structuredContent as Record<string, unknown> | undefined };
};
const leadOf = (r: { data?: Record<string, unknown> }) => r.data!.lead as Lead;
const onBoard = async (): Promise<Lead[]> => {
  if (!(await passwordSet())) await setPassword("a-crm-password", null);
  const res = await boardList(new Request("http://localhost/api/leads", { headers: { cookie: `${CRM_COOKIE}=${await newCookie()}` } }));
  return (await res.json()).leads;
};
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

test("there are seven CRM tools, six proposal tools and four showcase tools, and none sends or deletes a lead", () => {
  assert.deepEqual(TOOLS.map((t) => t.name), ["list_leads", "get_lead", "add_lead", "update_lead", "log_conversations", "remove_conversation", "suggest_people", "list_proposals", "get_proposal", "create_proposal", "update_proposal", "delete_proposal", "start_proposal_upload", "list_showcases", "get_showcase", "get_showcase_visits", "save_showcase"]);
  assert.ok(TOOLS.every((t) => !/send|email/.test(t.name)));
  assert.deepEqual(TOOLS.filter((t) => /delete|remove/.test(t.name)).map((t) => t.name), ["remove_conversation", "delete_proposal"], "a logged entry and an unsent proposal can go; a lead cannot");
  assert.match(TOOLS.find((t) => t.name === "add_lead")!.description, /new prospect/);
});

test("add_lead with only a name saves a lead exactly like the board would", async () => {
  const r = await run("add_lead", { name: "  Sarah   Jones " });
  assert.equal(r.isError, undefined);
  const lead = leadOf(r);
  assert.match(lead.id, /^[a-z0-9]{12}$/);
  const { id, createdAt, updatedAt, ...rest } = lead;
  const { id: _i, createdAt: _c, updatedAt: _u, ...defaults } = blank();
  assert.deepEqual(rest, { ...defaults, name: "Sarah Jones" });
  assert.ok(createdAt && updatedAt);
  // Saved in the board's own file, and returned by the board's own API.
  const saved = JSON.parse(readFileSync(LEADS_FILE, "utf8")) as Lead[];
  assert.deepEqual(saved.find((l) => l.id === id), lead);
  assert.deepEqual((await onBoard()).find((l) => l.id === id), lead);
});

test("add_lead with every field", async () => {
  const r = await run("add_lead", {
    name: "Tom Hale", company: "Brightside Kitchens", relationship: "Intro from Lee", status: "Sent", channel: "LinkedIn",
    notes: "Fits kitchens in Leeds.\nWants Xero help.", dateSent: "2026-12-01", followUp: "2026-12-10",
  });
  const lead = leadOf(r);
  assert.equal(lead.company, "Brightside Kitchens");
  assert.equal(lead.status, "Sent");
  assert.equal(lead.channel, "LinkedIn");
  assert.equal(lead.notes, "Fits kitchens in Leeds.\nWants Xero help.");
  assert.equal(lead.followUp, "2026-12-10");
});

test("add_lead refuses bad input and says which field", async () => {
  const cases: [unknown, RegExp][] = [
    [{}, /^name: required/],
    [{ name: "   " }, /^name: required/],
    [{ name: "A", status: "Hot" }, /^status: must be one of: "To send"/],
    [{ name: "A", channel: "Fax" }, /^channel: must be one of/],
    [{ name: "A", followUp: "next Tuesday" }, /^followUp: must be a date written YYYY-MM-DD/],
    [{ name: "A", followUp: "2026-02-30" }, /^followUp: must be a date/],
    [{ name: "A", sector: "Retail" }, /^sector: not a field of a lead\. The fields are: name, company/],
    [{ name: "A", email: "a@b.co" }, /^email: not a field of a lead/],
    [{ name: "A", company: 42 }, /^company: must be text/],
    [{ name: "x".repeat(121) }, /^name: is 121 characters; the most is 120/],
    ["just a name", /^arguments: must be an object/],
  ];
  const before = (await onBoard()).length;
  for (const [args, want] of cases) {
    const r = await run("add_lead", args);
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.text, want);
  }
  assert.equal((await onBoard()).length, before, "nothing saved");
});

test("list_leads filters by status and searches name and company, ignoring case", async () => {
  await create({ name: "Ali Khan", company: "Northwind Ltd", status: "Replied" });
  await create({ name: "Bea North", company: "Acme", status: "To send" });
  const all = await run("list_leads", {});
  assert.equal((all.data!.leads as Lead[]).length, (await onBoard()).length);

  const north = await run("list_leads", { search: "NORTH" });
  assert.deepEqual((north.data!.leads as Lead[]).map((l) => l.name).sort(), ["Ali Khan", "Bea North"]);

  const replied = await run("list_leads", { status: "Replied", search: "north" });
  assert.deepEqual((replied.data!.leads as Lead[]).map((l) => l.name), ["Ali Khan"]);
  assert.match(replied.text, /^1 lead \(status "Replied", matching "north"\)/);

  const none = await run("list_leads", { search: "zzz" });
  assert.equal(none.data!.total, 0);

  assert.match((await run("list_leads", { status: "Warm" })).text, /^status: must be one of/);
  assert.match((await run("list_leads", { limit: 0 })).text, /^limit: must be a whole number from 1 to 200/);
  assert.match((await run("list_leads", { query: "x" })).text, /^query: not an argument of this tool/);
});

test("list_leads shortens long notes and respects limit", async () => {
  await create({ name: "Long Notes", notes: "n".repeat(500) });
  const r = await run("list_leads", { search: "long notes" });
  const [l] = r.data!.leads as Lead[];
  assert.equal(l.notes.length, 200);
  const one = await run("list_leads", { limit: 1 });
  assert.equal((one.data!.leads as Lead[]).length, 1);
  assert.match(one.text, /^\d+ leads, showing the first 1\./);
});

test("get_lead returns the full record, and explains a bad or unknown id", async () => {
  const made = await create({ name: "Get Me", notes: "m".repeat(500) });
  const r = await run("get_lead", { id: made!.id });
  assert.deepEqual(leadOf(r), made);
  assert.match((await run("get_lead", {})).text, /^id: required/);
  assert.match((await run("get_lead", { id: "Sarah" })).text, /^id: "Sarah" is not a lead id/);
  assert.match((await run("get_lead", { id: "zzzzzzzzzzzz" })).text, /^id: no lead has the id "zzzzzzzzzzzz"/);
});

test("update_lead changes fields and appends a dated note without losing the old notes", async () => {
  const made = (await create({ name: "Up Date", notes: "First met at the expo." }))!;
  const r = await run("update_lead", { id: made.id, status: "Call booked", followUp: "2026-12-12", note: "Booked a call for Friday." });
  assert.equal(r.isError, undefined, r.text);
  const lead = leadOf(r);
  assert.equal(lead.status, "Call booked");
  assert.equal(lead.followUp, "2026-12-12");
  assert.equal(lead.notes, `First met at the expo.\n${today}: Booked a call for Friday.`);
  assert.equal(lead.name, "Up Date");
  assert.ok(lead.updatedAt >= made.updatedAt);
  assert.deepEqual((await onBoard()).find((l) => l.id === made.id), lead);

  // A note on a lead with no notes starts them.
  const empty = (await create({ name: "No Notes" }))!;
  assert.equal(leadOf(await run("update_lead", { id: empty.id, note: "Replied on LinkedIn." })).notes, `${today}: Replied on LinkedIn.`);

  // Clearing a date.
  assert.equal(leadOf(await run("update_lead", { id: made.id, followUp: "" })).followUp, "");
});

test("update_lead refuses bad input, and saves nothing when it does", async () => {
  const made = (await create({ name: "Strict", notes: "x".repeat(3990) }))!;
  const before = JSON.stringify((await onBoard()).find((l) => l.id === made.id));
  const cases: [unknown, RegExp][] = [
    [{ status: "Sent" }, /^id: required/],
    [{ id: made.id }, /^Nothing to change/],
    [{ id: made.id, status: "Done" }, /^status: must be one of/],
    [{ id: made.id, name: "" }, /^name: cannot be empty/],
    [{ id: made.id, source: "Referral" }, /^source: not a field of a lead/],
    [{ id: made.id, note: "This note is long enough to go over." }, /^note: would make the notes \d+ characters; the most is 4000/],
    [{ id: made.id, note: 5 }, /^note: must be text/],
    [{ id: "zzzzzzzzzzzz", status: "Sent" }, /^id: no lead has the id/],
  ];
  for (const [args, want] of cases) {
    const r = await run("update_lead", args);
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.text, want);
  }
  assert.equal(JSON.stringify((await onBoard()).find((l) => l.id === made.id)), before);
});

test("an add and an update at the same moment both land", async () => {
  const made = (await create({ name: "Race" }))!;
  await Promise.all([run("update_lead", { id: made.id, note: "one" }), run("add_lead", { name: "Racer Two" }), run("update_lead", { id: made.id, status: "Sent" })]);
  const board = await onBoard();
  const lead = board.find((l) => l.id === made.id)!;
  assert.equal(lead.status, "Sent");
  assert.match(lead.notes, /one$/);
  assert.ok(board.some((l) => l.name === "Racer Two"));
});

test("a showcase is saved, listed and read back through the tools, and a bad one is refused with the field named", async () => {
  const { sample } = await import("./showcase-sample");
  const { load } = await import("@/lib/showcase/store");
  const id = "brightwater-mcp12345";
  assert.equal((await run("list_showcases")).data!.total, 0);
  const saved = await run("save_showcase", { id, showcase: { ...sample(), id: "ignored-id-000" } });
  assert.ok(!saved.isError, saved.text);
  assert.equal(saved.data!.url, `https://gainwright.ai/show/${id}`);
  assert.equal((await load(id))?.title, "For Maya");
  assert.equal(await load("ignored-id-000"), null);
  const listed = await run("list_showcases");
  assert.deepEqual((listed.data!.showcases as { id: string; title: string; screens: number }[]).map((s) => [s.id, s.title, s.screens]), [[id, "For Maya", 9]]);
  const got = await run("get_showcase", { id });
  assert.equal((got.data!.showcase as { screens: unknown[] }).screens.length, 9);
  // Visits: none yet, then one recorded, then wiped.
  const { record } = await import("@/lib/showcase/visits");
  assert.equal((await run("get_showcase_visits", { id })).data!.visitors, 0);
  await record(id, { address: "203.0.113.9", agent: "Mozilla/5.0 (iPhone) Mobile" }, { type: "open" });
  await record(id, { address: "203.0.113.9", agent: "Mozilla/5.0 (iPhone) Mobile" }, { type: "screen", screen: 9 });
  const seen = await run("get_showcase_visits", { id });
  assert.equal(seen.data!.visitors, 1);
  const visit = (seen.data!.visits as { device: string; screensSeen: string; reachedTheEnd: boolean }[])[0];
  assert.deepEqual([visit.device, visit.screensSeen, visit.reachedTheEnd], ["phone", "2 of 9", true]);
  assert.equal((await run("get_showcase_visits", { id, clear: true })).data!.visitors, 0);
  assert.equal((await run("get_showcase_visits", { id })).data!.visitors, 0);
  const bad = await run("save_showcase", { id, showcase: { ...sample(), title: "" } });
  assert.ok(bad.isError);
  assert.match(bad.text, /title/);
  assert.equal((await load(id))?.title, "For Maya");
  assert.ok((await run("save_showcase", { id: "../x", showcase: sample() })).isError);
  assert.ok((await run("get_showcase", { id: "no-such-showcase" })).isError);
});

test("a lead can be moved to Awaiting payment, which sits just before Client", async () => {
  const { STATUSES } = await import("@/lib/leads/store");
  assert.equal(STATUSES.indexOf("Awaiting payment"), STATUSES.indexOf("Client") - 1);
  const made = (await create({ name: "Pay Soon" }))!;
  assert.equal(leadOf(await run("update_lead", { id: made.id, status: "Awaiting payment" })).status, "Awaiting payment");
});
