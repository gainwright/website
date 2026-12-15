// The questions asked after someone books on /book, and the Calendly lookup behind them.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { lookUpInvitee, ukLocal, validInvitee } from "../lib/calendly";
import { readdirSync } from "node:fs";
import { DATA_DIR, load } from "../lib/prepitch/store";
import { POST } from "../app/api/contact/route";

const INVITEE = "https://api.calendly.com/scheduled_events/EVT-1234-abcd/invitees/INV-5678-efgh";
const post = (body: unknown) => POST(new Request("http://localhost/api/contact", { method: "POST", body: JSON.stringify(body), headers: { "cf-connecting-ip": `10.0.0.${Math.floor(Math.random() * 250)}` } }));
const answers = { type: "after-booking", company: "Holm & Co", about: "Kitchen fitters, 12 people", never: "Chasing invoices" };

test("only Calendly invitee addresses are looked up", () => {
  assert.ok(validInvitee(INVITEE));
  for (const bad of ["https://evil.example/scheduled_events/abcdefgh/invitees/abcdefgh", "http://api.calendly.com/scheduled_events/abcdefgh/invitees/abcdefgh", `${INVITEE}/../x`, 42, ""]) assert.equal(validInvitee(bad), false);
});

test("UK local time follows British Summer Time", () => {
  assert.equal(ukLocal("2026-12-16T14:30:00.000000Z"), "2026-12-16T14:30");
  assert.equal(ukLocal("2026-07-01T09:00:00Z"), "2026-07-01T10:00");
});

test("without a token nothing is fetched", async () => {
  delete process.env.CALENDLY_TOKEN;
  const real = globalThis.fetch;
  globalThis.fetch = (() => assert.fail("fetched")) as typeof fetch;
  try {
    assert.equal(await lookUpInvitee(INVITEE), null);
  } finally {
    globalThis.fetch = real;
  }
});

test("with a token, the booking fills in who they are and the call time", async () => {
  process.env.CALENDLY_TOKEN = "tok";
  const real = globalThis.fetch;
  const asked: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    asked.push(url);
    assert.equal((init.headers as Record<string, string>).Authorization, "Bearer tok");
    const resource = url.includes("/invitees/")
      ? { name: "Karen Holm", email: "karen@holm.example", reschedule_url: "https://calendly.com/reschedulings/abc" }
      : { start_time: "2026-12-16T14:30:00.000000Z" };
    return new Response(JSON.stringify({ resource }), { status: 200 });
  }) as typeof fetch;
  try {
    // A name and email sent by the page are ignored in favour of Calendly's.
    const res = await post({ ...answers, invitee: INVITEE, name: "Someone Else", email: "other@x.example" });
    const body = await res.json();
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.deepEqual(asked.sort(), ["https://api.calendly.com/scheduled_events/EVT-1234-abcd", INVITEE]);
    const recs = await Promise.all(readdirSync(DATA_DIR).map((id) => load(id)));
    const rec = recs.find((r) => r?.email === "karen@holm.example");
    assert.ok(rec, "a Before our call page was drafted");
    assert.equal(rec.name, "Karen Holm");
    assert.equal(rec.callAt, "2026-12-16T14:30");
    assert.equal(rec.rescheduleUrl, "https://calendly.com/reschedulings/abc");
    assert.equal(rec.never, "Chasing invoices");
  } finally {
    globalThis.fetch = real;
    delete process.env.CALENDLY_TOKEN;
  }
});

test("without a token, name and email come from the form", async () => {
  assert.equal((await post({ ...answers, invitee: INVITEE })).status, 400);
  assert.equal((await post({ ...answers, name: "Karen", email: "not an email" })).status, 400);
  assert.equal((await post({ ...answers, name: "Karen", email: "karen@holm.example" })).status, 200);
});

test("the old seven-question form is no longer accepted", async () => {
  assert.equal((await post({ ...answers, type: "call-request", name: "Karen", email: "karen@holm.example" })).status, 400);
});
