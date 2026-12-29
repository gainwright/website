// Crashes on the admin address say where and what kind, and never whose. Nothing here reaches PostHog.
import "./setup";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { POST as crash } from "../app/api/crm/crash/route";
import { reportPrivateBrowserCrash, reportPrivateCrash, routeOf } from "../lib/crash/private";
import { guarded } from "../lib/crm/guard";
import { boardPage } from "../lib/leads/page";
import { editorPage } from "../lib/prepitch/editor";
import { COOKIE, cookieValue } from "../lib/prepitch/auth";

const admin = { headers: { host: "admin.gainwright.ai" } };
function net() {
  const sent: any[] = [];
  return { sent, send: (async (_: string, init: RequestInit) => (sent.push(JSON.parse(String(init.body))), new Response("{}"))) as unknown as typeof fetch };
}
const PRIVATE = /Smith|jane|example\.com|7700|Leeds|roof/i;

test("a server crash in the CRM keeps every word of the error back, its cause's too", async () => {
  const { sent, send } = net();
  const cause = Object.assign(new Error("ENOENT: no such file, open '/data/crm/jane-smith.json'"), { code: "ENOENT" });
  const error = new SyntaxError("Unexpected token in Jane Smith of Leeds\n    at roof (/data/jane.json:1:2)\njane@example.com, +44 7700 900123", { cause });
  await reportPrivateCrash(error, admin, "/app/api/crm/people/[id]/route", send);
  assert.equal(sent.length, 1);
  assert.doesNotMatch(JSON.stringify(sent[0]), PRIVATE);
  const p = sent[0].properties;
  assert.equal(p.$current_url, "https://admin.gainwright.ai/api/crm/people/[id]");
  assert.deepEqual(p.$exception_list.map((e: any) => [e.type, e.value]), [["SyntaxError", "Message left out: private page"], ["Error", "ENOENT"]]);
  assert.match(p.$exception_list[0].stacktrace.frames.at(-1).filename, /crash-private\.test\.ts$/);
});

test("an error whose name or code is somebody's words is sent as a plain error", async () => {
  const { sent, send } = net();
  await reportPrivateCrash(Object.assign(new Error("x"), { name: "Jane Smith", code: "jane@example.com" }), admin, "/app/api/crm/route", send);
  await reportPrivateCrash("Jane Smith rang", admin, "/app/api/crm/route", send);
  assert.doesNotMatch(JSON.stringify(sent), PRIVATE);
  assert.deepEqual(sent.map((s) => s.properties.$exception_list[0].type), ["Error", "Error"]);
});

test("only the admin address reports this way, so nothing goes from a local copy", async () => {
  const { sent, send } = net();
  for (const host of ["gainwright.ai", "localhost:3000", ""]) await reportPrivateCrash(new Error("x"), { headers: { host } }, "/app/api/crm/route", send);
  assert.equal(sent.length, 0);
});

test("a person's id in an address is not sent", () => {
  assert.equal(routeOf("https://admin.gainwright.ai/api/crm/people/jane-smith?q=Leeds"), "/api/crm/people/[id]");
  assert.equal(routeOf("https://admin.gainwright.ai/api/crm/calendar/callback?code=1"), "/api/crm/calendar/callback");
});

test("a CRM request that fails is reported, though the CRM answers it itself", async (t) => {
  const { sent, send } = net();
  t.mock.method(globalThis, "fetch", send);
  t.mock.method(console, "error", () => {});
  // Reading the sign-in throws, before anything else can.
  const real = new Headers({ host: "admin.gainwright.ai" });
  const req = { url: "https://admin.gainwright.ai/api/crm/people/jane-smith", get headers() { return broken ? real : (() => { broken = true; throw new Error("Jane Smith"); })(); } } as unknown as Request;
  let broken = false;
  assert.equal((await guarded(req, async () => new Response())).status, 500);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].properties.$pathname, "/api/crm/people/[id]");
  assert.doesNotMatch(JSON.stringify(sent), PRIVATE);
});

test("what a browser says is checked: our scripts, plain names and known pages only", async () => {
  const { sent, send } = net();
  await reportPrivateBrowserCrash({ page: "/people/jane", type: "Jane Smith", message: "Jane Smith", frames: [
    { fn: "draw", file: "/leads/crm.js", line: 9, col: 3 }, { fn: "jane@example.com", file: "/before/admin.js", line: 1, col: 1 },
    { fn: "x", file: "/leads/Jane Smith", line: 1, col: 1 }, { fn: "x", file: "/leads/crm.js", line: "Leeds", col: 1 }, null] } as object, admin, send);
  const p = sent[0].properties;
  assert.doesNotMatch(JSON.stringify(sent), PRIVATE);
  assert.deepEqual([p.$pathname, p.$exception_list[0].type, p.side], ["/", "Error", "browser"]);
  assert.deepEqual(p.$exception_list[0].stacktrace.frames.map((f: any) => [f.function, f.filename]), [["?", "/before/admin.js"], ["draw", "/leads/crm.js"]]);
});

test("the crash address needs a sign-in", async (t) => {
  const { sent, send } = net();
  t.mock.method(globalThis, "fetch", send);
  const ask = (headers: Record<string, string>) => crash(new Request("https://admin.gainwright.ai/api/crm/crash", { method: "POST", headers: { host: "admin.gainwright.ai", ...headers }, body: JSON.stringify({ page: "/", type: "TypeError", frames: [] }) }));
  assert.equal((await ask({})).status, 401);
  assert.equal(sent.length, 0);
  assert.equal((await ask({ cookie: `${COOKIE}=${cookieValue()}` })).status, 200);
  assert.equal(sent.length, 1);
});

test("the pages' own script never sends what an error said, in Chrome's words or Safari's", async () => {
  const told: any[] = [], heard: Record<string, (e: object) => void> = {};
  runInNewContext(readFileSync("public/leads/crash.js", "utf8"), {
    Error, location: { origin: "https://admin.gainwright.ai", pathname: "/" },
    window: { addEventListener: (name: string, run: (e: object) => void) => (heard[name] = run) },
    fetch: async (_: string, init: { body: string }) => void told.push(JSON.parse(init.body)),
  });
  const crashed = (stack: string) => Object.assign(new TypeError("Jane Smith of Leeds"), { stack });
  heard.error({ error: crashed("TypeError: Jane Smith of Leeds\n    at draw (https://admin.gainwright.ai/leads/crm.js?v=2:40:7)\n    at https://admin.gainwright.ai/leads/crm.js?v=2:300:1") });
  heard.unhandledrejection({ reason: crashed("draw@https://admin.gainwright.ai/leads/crm.js?v=2:40:7\n@https://admin.gainwright.ai/leads/crm.js?v=2:300:1") });
  heard.error({ error: crashed("TypeError: x\n    at y (chrome-extension://abc/z.js:1:1)") });
  heard.unhandledrejection({ reason: "Jane Smith" });
  assert.equal(told.length, 2);
  assert.deepEqual(told[0], told[1]);
  assert.deepEqual(told[0], { page: "/", type: "TypeError", frames: [{ fn: "draw", file: "/leads/crm.js", line: 40, col: 7 }, { fn: "", file: "/leads/crm.js", line: 300, col: 1 }] });
});

test("the CRM and both editors load it before their own script", async () => {
  for (const res of [boardPage(), editorPage("before"), editorPage("proposal")]) assert.match(await res.text(), /<script src="\/leads\/crash\.js\?v=1"><\/script>\n<script src="\/(leads\/crm|before\/admin)\.js/);
});
