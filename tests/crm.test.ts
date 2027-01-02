// The CRM: its own sign-in, conversations, suggestions, boards and backups, through the real handlers.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { GET as overview } from "@/app/api/crm/route";
import { POST as login } from "@/app/api/crm/login/route";
import { POST as password } from "@/app/api/crm/password/route";
import { GET as personGet } from "@/app/api/crm/people/[id]/route";
import { POST as talkAdd } from "@/app/api/crm/conversations/route";
import { DELETE as talkDrop, PUT as talkEdit } from "@/app/api/crm/conversations/[id]/route";
import { POST as settle } from "@/app/api/crm/suggestions/[id]/route";
import { GET as backup } from "@/app/api/crm/backup/route";
import { GET as leadsGet } from "@/app/api/leads/route";
import { DELETE as leadDrop, PUT as leadEdit } from "@/app/api/leads/[id]/route";
import { POST as importFile } from "@/app/api/leads/import/route";
import { listAll, listFor, log, standings, type Conversation } from "@/lib/crm/conversations";
import { create, get, list, LEADS_DIR, update } from "@/lib/leads/store";
import { callTool } from "@/lib/mcp/tools";
import { COOKIE, cookieValue } from "@/lib/prepitch/auth";

const ACCESS = path.join(process.env.CRM_DIR!, "access.json");
const EDITOR = `${COOKIE}=${cookieValue()}`;
let me = "";
let n = 0;
const req = (method = "GET", body?: unknown, cookie = me) =>
  new Request("https://admin.gainwright.ai/api", { method, headers: { cookie, "cf-connecting-ip": `198.51.100.${++n % 250}` }, body: body === undefined ? undefined : JSON.stringify(body) });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const cookieOf = (r: Response) => r.headers.get("set-cookie")!.split(";")[0];
const tool = async (name: string, args: unknown) => {
  const r = await callTool(name, args);
  return { text: r.content[0].text, isError: r.isError, data: r.structuredContent as Record<string, any> };
};

test("the first time it takes the editor key, then a password, and after that only the password", async () => {
  const cold = await overview(req("GET", undefined, ""));
  assert.equal(cold.status, 401);
  assert.equal((await cold.json()).needs, "key");
  assert.equal((await (await overview(req("GET", undefined, EDITOR))).json()).needs, "setup");
  // Until there is a password, nothing people wrote is kept.
  const early = (await create({ name: "Early" }))!;
  assert.match((await tool("log_conversations", { entries: [{ id: early.id, at: "2026-12-14", kind: "Note", title: "x" }] })).text, /not chosen the CRM's password/);
  assert.match((await tool("suggest_people", { people: [{ name: "Too Soon" }] })).text, /not chosen/);
  assert.equal((await listAll()).length, 0);
  assert.equal((await password(req("POST", { password: "long-enough-pass" }, ""))).status, 401, "not without the editor key");
  assert.equal((await password(req("POST", { password: "short" }, EDITOR))).status, 400);
  assert.equal((await password(req("POST", { password: process.env.PREPITCH_KEY }, EDITOR))).status, 400, "not the editor key itself");

  const set = await password(req("POST", { password: "long-enough-pass" }, EDITOR));
  assert.equal(set.status, 200);
  me = cookieOf(set);
  assert.equal((await overview(req())).status, 200);
  assert.ok(!readFileSync(ACCESS, "utf8").includes("long-enough-pass"));

  // The editor key no longer opens anything here, and cannot choose the password again.
  for (const res of [await overview(req("GET", undefined, EDITOR)), await leadsGet(req("GET", undefined, EDITOR)), await backup(req("GET", undefined, EDITOR))]) {
    assert.equal(res.status, 401);
    assert.equal((await res.json()).needs, "password");
  }
  assert.equal((await password(req("POST", { password: "someone-elses-pass" }, EDITOR))).status, 401);
  assert.equal((await login(req("POST", { password: "wrong" }, ""))).status, 401);
  assert.equal((await login(req("POST", { password: "long-enough-pass" }, ""))).status, 200);
});

test("changing the password signs other browsers out, and a forged or stale cookie is refused", async () => {
  const old = me;
  const res = await password(req("POST", { password: "another-long-pass", current: "long-enough-pass" }, ""));
  assert.equal(res.status, 200);
  me = cookieOf(res);
  assert.equal((await overview(req("GET", undefined, old))).status, 401);
  assert.equal((await overview(req())).status, 200);
  const [until, mark] = me.split("=")[1].split(".");
  for (const bad of [`gw_crm=${Number(until) + 1}.${mark}`, `gw_crm=${until}.`, "gw_crm=1000000000000." + mark, "gw_crm=", "gw_crm=x.y"]) assert.equal((await overview(req("GET", undefined, bad))).status, 401, bad);
});

test("an access file that cannot be read keeps the CRM shut, and does not offer a new password", async () => {
  const good = readFileSync(ACCESS);
  for (const broken of ["", "{}", "[]", '{"salt":"a"}']) {
    writeFileSync(ACCESS, broken);
    assert.equal((await overview(req("GET", undefined, EDITOR))).status, 500, broken);
    assert.equal((await password(req("POST", { password: "a-new-password" }, EDITOR))).status, 500, broken);
    assert.equal(readFileSync(ACCESS, "utf8"), broken, "left as it was");
  }
  writeFileSync(ACCESS, good);
  assert.equal((await overview(req())).status, 200);
});

test("too many wrong passwords from one address shuts it for a while; right ones do not count", async () => {
  const from = (p: string) => new Request("https://admin.gainwright.ai/api", { method: "POST", headers: { "cf-connecting-ip": "203.0.113.5" }, body: JSON.stringify({ password: p }) });
  for (let i = 0; i < 12; i++) assert.equal((await login(from("another-long-pass"))).status, 200);
  const burst = await Promise.all(Array.from({ length: 12 }, () => login(from("nope"))));
  assert.equal(burst.filter((r) => r.status === 401).length, 8);
  assert.equal((await login(from("another-long-pass"))).status, 429);
});

test("Claude logs by email address, twice is once, and strangers come back unsaved", async () => {
  const asha = (await create({ name: "Maya Reed", emails: ["Maya@Example.com"] }))!;
  assert.deepEqual(asha.emails, ["maya@example.com"]);
  const entry = { email: "MAYA@example.com", at: "2026-12-14T10:00:00Z", kind: "Email", direction: "in", title: "Dates", summary: "Asked for January.", source: "gmail:1", needsReply: true };
  const first = await tool("log_conversations", { entries: [entry, { ...entry, email: "who@example.com", source: "gmail:2" }] });
  assert.equal(first.isError, undefined, first.text);
  assert.equal(first.data.logged.length, 1);
  assert.deepEqual(first.data.unmatched, [{ email: "who@example.com", title: "Dates" }]);
  const again = await tool("log_conversations", { entries: [{ ...entry, summary: "Asked for a January date." }] });
  assert.equal(again.data.logged[0].new, false);
  const got = await tool("get_lead", { id: asha.id });
  assert.equal(got.data.conversations.length, 1);
  assert.equal(got.data.conversations[0].summary, "Asked for a January date.");
  assert.equal((await tool("list_leads", { search: "maya" })).data.leads[0].talk.needsReply, true);

  // Dealt with stays dealt with when the same email is read again tomorrow.
  await talkEdit(req("PUT", { needsReply: false }), at(got.data.conversations[0].id));
  await tool("log_conversations", { entries: [entry] });
  assert.equal((await listFor(asha.id))[0].needsReply, false);
});

test("one wrong entry means none are saved, and it says what is wrong", async () => {
  const p = (await create({ name: "Strict Two" }))!;
  const good = { id: p.id, at: "2026-12-14", kind: "Call", title: "Hello" };
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ ...good, at: "14 December" }, /at: must be/], [{ ...good, at: "2026-12-14T10:00" }, /with its zone/], [{ ...good, kind: "Fax" }, /kind: must be one of/],
    [{ ...good, link: "javascript:alert(1)" }, /link: must be an https/], [{ ...good, title: "" }, /give a title or a summary/], [{ ...good, summary: "x".repeat(3001) }, /summary: is 3001/],
    [{ ...good, id: undefined }, /give the lead's id/], [{ ...good, mood: "warm" }, /mood: not an argument/],
  ];
  for (const [bad, want] of cases) {
    const r = await tool("log_conversations", { entries: [good, JSON.parse(JSON.stringify(bad))] });
    assert.equal(r.isError, true);
    assert.match(r.text, want);
  }
  assert.equal((await listFor(p.id)).length, 0);
});

test("fifty saves at once all land", async () => {
  const p = (await create({ name: "Busy" }))!;
  await Promise.all(Array.from({ length: 50 }, (_, i) => log([{ personId: p.id, body: { at: "2026-12-01", kind: "Note", title: `n${i}` } }])));
  assert.equal((await listFor(p.id)).length, 50);
});

test("who is waiting: an email from them, until we write or speak", () => {
  const c = (at: string, more: Partial<Conversation>): Conversation => ({ id: at, personId: "p", at, kind: "Email", direction: "in", title: "t", summary: "", link: "", source: "", needsReply: false, createdAt: at, ...more });
  const now = "2026-12-20T00:00:00.000Z";
  const asked = c("2026-12-10T09:00:00.000Z", { needsReply: true });
  assert.equal(standings([asked], now).p.waiting?.id, asked.id);
  assert.equal(standings([asked, c("2026-12-11T09:00:00.000Z", {})], now).p.waiting?.id, asked.id, "a second email from them does not answer the first");
  assert.equal(standings([asked, c("2026-12-11T09:00:00.000Z", { direction: "out" })], now).p.waiting, null);
  assert.equal(standings([asked, c("2026-12-11T09:00:00.000Z", { kind: "Call", direction: "" })], now).p.waiting, null);
  const booked = c("2027-01-05T11:30:00.000Z", { kind: "Call", direction: "" }), after = c("2027-01-09T11:30:00.000Z", { kind: "Call", direction: "" });
  const s = standings([after, asked, booked], now).p;
  assert.equal(s.next?.id, booked.id, "the soonest one booked");
  assert.equal(s.last?.id, asked.id);
  assert.equal(s.waiting?.id, asked.id, "a call that has not happened answers nothing");
});

test("suggestions: added once, ignored for good, never someone already here", async () => {
  await create({ name: "Known One", emails: ["known@example.com"] });
  const people = [{ name: "New Nora", email: "nora@example.com", why: "Emailed about a day" }, { name: "Junk", email: "junk@example.com" }, { name: "K One", email: "Known@example.com" }];
  assert.deepEqual((await tool("suggest_people", { people })).data.suggested.map((s: { name: string }) => s.name), ["New Nora", "Junk"]);
  const waiting = (await (await overview(req())).json()).suggestions as { id: string; name: string }[];
  assert.equal(waiting.length, 2);
  const [nora, junk] = waiting;
  assert.equal((await settle(req("POST", { action: "ignore" }), at(junk.id))).status, 200);
  const added = await (await settle(req("POST", { action: "add" }), at(nora.id))).json();
  assert.deepEqual(added.person.emails, ["nora@example.com"]);
  assert.equal((await settle(req("POST", { action: "add" }), at(nora.id))).status, 404, "a second click adds no one");
  assert.deepEqual((await tool("suggest_people", { people })).data.suggested, []);
  assert.equal((await list()).filter((l) => l.name === "New Nora").length, 1);
});

test("someone asking for help: kept with the post and the words to send, and never twice", async () => {
  const post = "https://www.linkedin.com/posts/asker_activity-1";
  const asker = { name: "Asking Ann", company: "Ann's Kitchens", why: "Wants help with AI and Xero", linkedin: "https://www.linkedin.com/in/asking-ann?trk=x", link: post, comment: "Hi Ann", message: "Hey Ann,\n\nGreat to connect." };
  const names = async (people: object[]) => (await tool("suggest_people", { people })).data.suggested.map((s: { name: string }) => s.name);
  assert.match((await tool("suggest_people", { people: [{ ...asker, link: "https://example.com/post" }] })).text, /link: must be/);
  assert.match((await tool("suggest_people", { people: [{ ...asker, linkedin: "javascript:alert(1)" }] })).text, /linkedin: must be/);
  assert.deepEqual(await names([asker, { ...asker, linkedin: "https://www.linkedin.com/in/another-ann" }]), ["Asking Ann", "Asking Ann"], "two people can share a name");
  const [first, second] = ((await (await overview(req())).json()).suggestions as { id: string; message: string }[]).slice(-2);
  assert.equal(first.message, asker.message);
  const { person } = await (await settle(req("POST", { action: "add" }), at(first.id))).json();
  assert.equal(person.channel, "LinkedIn");
  assert.equal(person.status, "To send");
  assert.equal(person.linkedin, asker.linkedin);
  for (const part of [asker.why, post, asker.comment, asker.message]) assert.ok(person.notes.includes(part), part);
  await settle(req("POST", { action: "ignore" }), at(second.id));
  assert.deepEqual(await names([asker, { ...asker, name: "Ann Renamed", linkedin: "https://uk.linkedin.com/in/asking-ann/" }]), []);
});

test("people Scout found: facts filled in, passed on and put back, and kept with how Don knows them", async () => {
  const sam = { name: "Scouted Sam", company: "Sam's Joinery", linkedin: "https://www.linkedin.com/in/scouted-sam", near: "commented", via: "Known One", role: "Managing Director", place: "Leeds", staff: 11 };
  const waiting = async () => ((await (await overview(req())).json()).suggestions as { id: string; name: string; staff: number }[]).filter((s) => s.name === sam.name);
  for (const wrong of [{ near: "friend" }, { staff: 0 }, { staff: "11" }, { linkedin: "" }]) assert.ok((await tool("suggest_people", { people: [{ ...sam, ...wrong }] })).text.includes(Object.keys(wrong)[0] + ":"), JSON.stringify(wrong));
  await tool("suggest_people", { people: [{ name: sam.name, linkedin: sam.linkedin }] });
  assert.deepEqual((await tool("suggest_people", { people: [sam] })).data.suggested, []);
  const [first, ...others] = await waiting();
  assert.equal(others.length, 0);
  assert.equal(first.staff, 11, "what was blank is filled in");
  await settle(req("POST", { action: "ignore" }), at(first.id));
  assert.deepEqual(await waiting(), []);
  assert.equal((await settle(req("POST", { action: "restore" }), at(first.id))).status, 200);
  assert.equal((await settle(req("POST", { action: "restore" }), at(first.id))).status, 404);
  const { person } = await (await settle(req("POST", { action: "add" }), at(first.id))).json();
  assert.equal(person.relationship, "Commented on Known One's LinkedIn post");
  assert.equal(person.notes, "Managing Director, Leeds, 11 staff on LinkedIn");
});

test("the database: names from the old file come across once, and a broken file stops it", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "crm-db-"));
  const run = () => JSON.parse(execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", 'const { default: m } = await import("./lib/crm/conversations.ts").then((x) => ({ default: x.suggestions ? x : x.default })); console.log(JSON.stringify(await m.suggestions()));'], { env: { ...process.env, CRM_DIR: dir }, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" })) as { name: string }[];
  const old = path.join(dir, "suggestions.json");
  writeFileSync(old, "{}");
  assert.throws(run);
  writeFileSync(old, JSON.stringify([{ id: "a", name: "Waiting Wendy", email: "", company: "", why: "", createdAt: "2027-01-01", ignored: false }, { id: "b", name: "Passed Pat", email: "", company: "", why: "", createdAt: "2027-01-01", ignored: true }]));
  assert.deepEqual(run().map((s) => s.name), ["Waiting Wendy"]);
  assert.deepEqual(run().map((s) => s.name), ["Waiting Wendy"]);
  assert.equal(statSync(path.join(dir, "crm.db")).mode & 0o777, 0o600);
});

test("winning someone puts them on the client board, and someone from before it is on it too", async () => {
  const p = (await create({ name: "Won", status: "Replied" }))!;
  assert.equal(p.clientStage, "");
  assert.equal((await update(p.id, { status: "Client" }))!.clientStage, "To start");
  await update(p.id, { clientStage: "Delivered" });
  assert.equal((await update(p.id, { status: "Client" }))!.clientStage, "Delivered");
  const file = path.join(LEADS_DIR, "leads.json");
  const { clientStage: _c, partnerStage: _p, emails: _e, phone: _h, linkedin: _l, ...old } = p;
  writeFileSync(file, JSON.stringify([...JSON.parse(readFileSync(file, "utf8")), { ...old, id: "abcdefghjkmn", name: "Old Client", status: "Client" }]));
  const got = (await get("abcdefghjkmn"))!;
  assert.equal(got.clientStage, "In progress");
  assert.deepEqual(got.emails, []);
  assert.equal((await update(got.id, { status: "", partnerStage: "Asked" }))!.status, "");
});

test("a bad address is refused on the page, not dropped", async () => {
  const p = (await create({ name: "Addresses" }))!;
  for (const body of [{ emails: ["not an email"] }, { emails: "a@b.co" }, { linkedin: "https://evil.example/in/x" }, { linkedin: "javascript:alert(1)" }]) assert.equal((await leadEdit(req("PUT", body), at(p.id))).status, 400, JSON.stringify(body));
});

test("typed in by hand, changed, deleted; deleting a person takes their conversations", async () => {
  const p = (await create({ name: "By Hand" }))!;
  const made = await (await talkAdd(req("POST", { personId: p.id, at: "2026-12-20T12:00:00Z", kind: "WhatsApp", direction: "in", title: "Hi" }))).json();
  assert.equal((await talkEdit(req("PUT", { title: "Hi again" }), at(made.conversation.id))).status, 200);
  assert.equal((await (await personGet(req(), at(p.id))).json()).conversations[0].title, "Hi again");
  assert.equal((await talkEdit(req("PUT", { kind: "Fax" }), at(made.conversation.id))).status, 400);
  assert.equal((await talkDrop(req("DELETE"), at(made.conversation.id))).status, 200);
  await log([{ personId: p.id, body: { at: "2026-12-20", kind: "Note", title: "x" } }]);
  assert.equal((await leadDrop(req("DELETE"), at(p.id))).status, 200);
  assert.equal((await listFor(p.id)).length, 0);
  assert.equal((await talkAdd(req("POST", { personId: p.id, at: "2026-12-20", kind: "Note", title: "x" }))).status, 404);
});

test("a backup read into an empty CRM brings everyone and everything back", async () => {
  const saved = await (await backup(req())).json();
  const talks = (await listAll()).length;
  assert.ok(saved.leads.length > 3 && talks > 3);
  rmSync(LEADS_DIR, { recursive: true });
  mkdirSync(LEADS_DIR);
  rmSync(path.join(process.env.CRM_DIR!, "conversations.json"));
  // A spoilt file adds no one, so it can be put right and tried again.
  assert.equal((await importFile(req("POST", { ...saved, conversations: [...saved.conversations, { personId: "x" }] }))).status, 400);
  assert.equal((await list()).length, 0);
  assert.equal((await importFile(req("POST", saved))).status, 200);
  assert.equal((await list()).length, saved.leads.length);
  assert.equal((await listAll()).length, talks);
  const maya = (await list()).find((l) => l.name === "Maya Reed")!;
  assert.equal((await listFor(maya.id))[0].title, "Dates");
});

test("once there is a CRM password, only it approves a new Claude connection", async () => {
  const { authorizePost } = await import("@/lib/mcp/oauth");
  const { seal } = await import("@/lib/mcp/tokens");
  const request = seal("consent", { cid: "c", ru: "https://claude.ai/api/mcp/auth_callback", cc: "x".repeat(43), st: "", sc: "leads", res: "https://admin.gainwright.ai/mcp", n: "Claude" }, 600);
  const ask = (key: string) => authorizePost(new Request("https://admin.gainwright.ai/oauth/authorize", { method: "POST", headers: { origin: "https://admin.gainwright.ai", "content-type": "application/x-www-form-urlencoded", "cf-connecting-ip": "203.0.113.77" }, body: new URLSearchParams({ request, decision: "allow", key }).toString() }));
  assert.equal((await ask(process.env.PREPITCH_KEY!)).status, 401);
  assert.equal((await ask("another-long-pass")).status, 303);
});
