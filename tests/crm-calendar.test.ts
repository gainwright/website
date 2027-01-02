// The CRM's calendar, through the real handlers, against a stand-in for Google.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { GET as backup } from "@/app/api/crm/backup/route";
import { GET as weekGet, PUT as choose, DELETE as disconnect } from "@/app/api/crm/calendar/route";
import { GET as callback } from "@/app/api/crm/calendar/callback/route";
import { POST as client } from "@/app/api/crm/calendar/client/route";
import { POST as connect } from "@/app/api/crm/calendar/connect/route";
import { DELETE as drop, POST as add, PUT as change } from "@/app/api/crm/calendar/events/route";
import { newCookie, setPassword } from "@/lib/crm/access";
import { db } from "@/lib/crm/db";
import { crmSettings } from "@/lib/db/schema";
import { fromLondon, londonOf, syncCalls, type View } from "@/lib/crm/calendar";
import { listFor, log } from "@/lib/crm/conversations";
import { create } from "@/lib/leads/store";
import { callTool } from "@/lib/mcp/tools";
import { COPIED, event, fake, install } from "./fake-google";

install();
const MAIN = "don@gainwright.example", OWN = "personal@example.com", BACK = "https://admin.gainwright.ai/api/crm/calendar/callback";
const FILE = { web: { client_id: "1234567890-abc.apps.googleusercontent.com", client_secret: "GOCSPX-a_secret_value", redirect_uris: [BACK], token_uri: "https://evil.example/token" } };
let me = "";
const req = (method = "GET", body?: unknown, query = "", cookie = me) => new Request(`https://admin.gainwright.ai/api/crm/calendar${query}`, { method, headers: { cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
const read = async (r: Response): Promise<Record<string, any>> => ({ ...(await r.json()), status: r.status });
const soon = (days: number, time = "10:00") => `${londonOf(new Date(Date.now() + days * 864e5)).slice(0, 10)}T${time}`;
const iso = (local: string, more = 0) => new Date(fromLondon(local).getTime() + more * 6e4).toISOString();
const put = (cal: string, id: string, local: string, title: string, more = {}) => (fake.events[cal] ??= []).push(event(id, iso(local), iso(local, 30), title, more));
const seen = async (local: string): Promise<View[]> => (await read(await weekGet(req("GET", undefined, `?day=${local.slice(0, 10)}`)))).events;
const by = async (local: string, id: string) => (await seen(local)).find((e) => e.id === id);

test("nothing without the CRM's sign-in", async () => {
  await setPassword("long-enough-pass", null);
  const all = [weekGet(req()), choose(req("PUT", {})), disconnect(req("DELETE")), client(req("POST", FILE)), connect(req("POST")), add(req("POST", {})), change(req("PUT", {})), drop(req("DELETE", {}))];
  for (const r of await Promise.all(all)) assert.equal(r.status, 401);
  assert.match((await callback(req("GET", undefined, "/callback?code=good&state=x"))).headers.get("location")!, /settings\/signin$/);
  assert.equal(fake.calls.length, 0);
  me = `gw_crm=${await newCookie()}`;
});

test("the client file: only Google's, only for a web app, only with our address", async () => {
  const bad: [unknown, RegExp][] = [[{}, /not the client file/], [{ installed: FILE.web }, /desktop app/], [{ web: { ...FILE.web, client_id: "x" } }, /not the client file/], [{ web: { ...FILE.web, client_secret: undefined } }, /no secret/], [{ web: { ...FILE.web, redirect_uris: ["https://x.example"] } }, /api\/crm\/calendar\/callback/]];
  for (const [body, want] of bad) {
    const r = await read(await client(req("POST", body)));
    assert.equal(r.status, 400);
    assert.match(r.error, want);
  }
  assert.equal((await connect(req("POST"))).status, 400, "not before there is a file");
  assert.equal((await client(req("POST", FILE))).status, 200);
  assert.ok(!JSON.stringify(await (await db()).select().from(crmSettings)).includes("evil"), "the file's own addresses are not kept");
});

test("connecting: only this browser's sign-in, and only with both permissions", async () => {
  const start = await connect(req("POST"));
  const kept = start.headers.get("set-cookie")!.split(";")[0], url = new URL((await start.json()).url);
  assert.equal(url.host, "accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"), BACK);
  const state = url.searchParams.get("state")!;
  const come = async (query: string, cookie = `${me}; ${kept}`) => (await callback(req("GET", undefined, `/callback?${query}`, cookie))).headers.get("location")!;
  assert.match(await come(`code=good&state=${state}`, me), /stale$/, "a link from someone else");
  assert.match(await come(`code=good&state=${"x".repeat(32)}`), /stale$/);
  assert.match(await come(`error=access_denied&state=${state}`), /refused$/);
  const both = fake.scope;
  fake.scope = both.split(" ")[0];
  assert.match(decodeURIComponent(await come(`code=good&state=${state}`)), /Tick both boxes/);
  fake.scope = both;
  assert.equal((await read(await weekGet(req()))).setup.connected, false);
  assert.equal(await come(`code=good&state=${state}`), "https://admin.gainwright.ai/leads#/calendar/settings/connected");
  const now = await read(await weekGet(req("GET", undefined, "?settings=1")));
  assert.deepEqual(now.setup.calendars, [MAIN, OWN], "the ones that can be changed");
  assert.ok(!JSON.stringify(now).includes("GOCSPX") && !JSON.stringify(now).includes("refresh"));
  assert.ok(!(await (await backup(req())).text()).includes("GOCSPX"));
});

test("copies from other calendars show only as busy, unless they are with someone in the CRM", async () => {
  const maya = (await create({ name: "Maya Reed", emails: ["maya@example.com"] }))!, day = soon(3);
  put(OWN, "secret", day, "Office roadmap", { description: COPIED, location: "https://meet.google.com/zzz-zzzz-zzz" });
  put(OWN, "first", soon(3, "12:00"), "Don / Maya", { description: COPIED });
  put(OWN, "booked", soon(3, "13:00"), "Maya Reed and Don", { description: `Reschedule: https://calendly.com/reschedulings/abc-1\n---\n${COPIED}` });
  put(OWN, "mine", soon(3, "15:00"), "Dentist");
  const body = JSON.stringify(await seen(day));
  assert.ok(!/roadmap|zzz-zzzz|Don \/ Maya/.test(body));
  assert.deepEqual([(await by(day, "secret"))!.title, (await by(day, "secret"))!.busy], ["Busy", true]);
  assert.equal((await by(day, "first"))!.title, "Busy", "a first name alone is not enough");
  const booked = (await by(day, "booked"))!;
  assert.deepEqual([booked.title, booked.person, booked.fixed, booked.reschedule], ["Maya Reed and Don", maya.id, "copy", "https://calendly.com/reschedulings/abc-1"]);
  assert.equal((await by(day, "mine"))!.title, "Dentist");
  // Don says who a busy one is with, and it opens up.
  assert.equal((await change(req("PUT", { calendar: OWN, id: "first", person: maya.id }))).status, 200);
  assert.equal((await by(day, "first"))!.title, "Don / Maya");
  assert.equal((await change(req("PUT", { calendar: OWN, id: "booked", person: "" }))).status, 200);
  assert.equal((await by(day, "booked"))!.title, "Busy", "and shuts again when Don says it is no one");
  await change(req("PUT", { calendar: OWN, id: "booked", person: maya.id }));
});

test("the same call in two calendars shows once, as the original", async () => {
  const day = soon(4);
  put(OWN, "copy", day, "Planning day", { description: COPIED });
  put(MAIN, "original", day, "Planning day");
  const same = (await seen(day)).filter((e) => e.start === iso(day));
  assert.deepEqual(same.map((e) => e.id), ["original"]);
  put(MAIN, "other", day, "Something else");
  assert.equal((await seen(day)).filter((e) => e.start === iso(day)).length, 2);
});

test("add, move and cancel, with nobody told, and the person's page keeps up", async () => {
  const p = (await create({ name: "Ollie Marsh" }))!, day = soon(5, "09:30");
  for (const bad of [{ minutes: 0 }, { start: "tomorrow" }, { title: " " }, { calendar: "holidays@example.com" }, { calendar: "someone@else.example" }, { person: "nobody" }]) assert.equal((await add(req("POST", { calendar: MAIN, person: p.id, title: "Call with Ollie", start: day, minutes: 30, ...bad }))).status, 400, JSON.stringify(bad));
  assert.equal((await add(req("POST", { calendar: MAIN, person: p.id, title: "First chat", start: day, minutes: 30, meet: true }))).status, 200);
  const made = (await seen(day)).find((e) => e.title === "First chat")!;
  assert.deepEqual([made.start, made.end, made.person, made.link, made.fixed], [iso(day), iso(day, 30), p.id, "https://meet.google.com/abc-defg-hij", ""]);
  const page = async () => (await listFor(p.id)).map((c) => [c.kind, c.title, c.at]);
  assert.deepEqual(await page(), [["Call", "First chat", iso(day)]]);
  const to = soon(6, "16:00");
  assert.equal((await change(req("PUT", { calendar: MAIN, id: made.id, start: to, minutes: 45 }))).status, 200);
  assert.deepEqual(await page(), [["Call", "First chat", iso(to)]], "moved, not doubled");
  assert.equal((await drop(req("DELETE", { calendar: MAIN, id: made.id }))).status, 200);
  assert.deepEqual(await page(), []);
  assert.equal((await drop(req("DELETE", { calendar: MAIN, id: made.id }))).status, 404);
  const writes = fake.calls.filter((c) => /^(POST|PATCH|DELETE) .*calendar\/v3/.test(c));
  assert.ok(writes.length >= 3 && writes.every((c) => c.includes("sendUpdates=none")));
});

test("what was booked elsewhere, or has guests, cannot be moved or cancelled here", async () => {
  const day = soon(7);
  put(MAIN, "guest", day, "With a guest", { attendees: [{ email: MAIN, self: true }, { email: "x@example.com" }] });
  put(MAIN, "calendly", day, "Booked", { description: "Cancel: https://calendly.com/cancellations/abc" });
  for (const [cal, id] of [[MAIN, "guest"], [MAIN, "calendly"], [OWN, "secret"]]) {
    assert.equal((await change(req("PUT", { calendar: cal, id, start: day, minutes: 30 }))).status, 400, id);
    assert.equal((await drop(req("DELETE", { calendar: cal, id }))).status, 400, id);
    assert.ok(fake.events[cal].some((e) => e.id === id));
  }
  assert.equal((await change(req("PUT", { calendar: "holidays@example.com", id: "x", title: "y" }))).status, 404);
});

test("people's pages: not reminders or all-day entries, and what Claude logged is tidied or left alone", async () => {
  const p = (await create({ name: "Priya Shah" }))!, day = soon(8);
  put(OWN, "nudge", day, "Chase Priya Shah", { transparency: "transparent" });
  put(OWN, "real", soon(8, "14:00"), "Priya Shah and Don");
  const past = new Date(Date.now() - 864e5).toISOString();
  await log([
    { personId: p.id, body: { at: iso(day), kind: "Call", title: "Old copy", source: "calendar:gone" } },
    { personId: p.id, body: { at: past, kind: "Call", title: "Happened", source: "calendar:done" } },
    { personId: p.id, body: { at: iso(day), kind: "Note", title: "Typed in" } },
  ]);
  await syncCalls(true);
  assert.deepEqual((await listFor(p.id)).map((c) => c.title).sort(), ["Happened", "Priya Shah and Don", "Typed in"]);
  const tool = async (at: string) => (await callTool("log_conversations", { entries: [{ id: p.id, at, kind: "Call", title: "Again", source: "calendar:real" }] })).content[0].text;
  assert.match(await tool(iso(day)), /1 booked in the calendar left out/);
  assert.equal((await callTool("list_leads", {})).structuredContent!.calendarConnected, true);
  assert.match(await tool(past), /Logged 0 new, updated 1|Logged 1 new/);
});

test("when Google is down, nothing is lost; when access has ended, it says so and can be connected again", async () => {
  const people = [...(await import("@/lib/leads/store").then((m) => m.list()))], before = await Promise.all(people.map((p) => listFor(p.id)));
  fake.down = true;
  assert.equal((await weekGet(req())).status, 502);
  await assert.rejects(syncCalls(true));
  fake.down = false;
  assert.deepEqual(await Promise.all(people.map((p) => listFor(p.id))), before);
  (globalThis as { __crmGoogle?: unknown }).__crmGoogle = null;
  fake.revoked = true;
  assert.match((await read(await weekGet(req()))).error, /Connect it again/);
  const now = await read(await weekGet(req()));
  assert.deepEqual([now.setup.connected, now.setup.lapsed, now.setup.client], [false, true, true]);
  fake.revoked = false;
});

test("London's clock, across both changes of the clocks", () => {
  for (const [local, utc] of [["2027-01-05T11:30", "2027-01-05T11:30"], ["2027-07-05T11:30", "2027-07-05T10:30"], ["2027-03-28T00:30", "2027-03-28T00:30"], ["2027-03-28T09:00", "2027-03-28T08:00"], ["2027-10-31T00:30", "2027-10-30T23:30"], ["2027-10-31T09:00", "2027-10-31T09:00"]]) assert.equal(fromLondon(local).toISOString(), `${utc}:00.000Z`, local);
});
