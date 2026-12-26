import assert from "node:assert/strict";
import { test } from "node:test";
import { crashEvent, reportServerCrash, reportable } from "../lib/crash/server";
import { cleanCrash, notACrash, safeWords } from "../lib/crash/words";
import { mayReport, settingsFor } from "../lib/posthog";

const asked = (host: string, more: Record<string, string> = {}) => ({ method: "GET", headers: { host, ...more } });
const at = (routePath: string, routeType = "render") => ({ routePath, routeType });

test("what went wrong is kept, and what someone typed is not", () => {
  for (const said of ["Cannot read properties of undefined (reading 'price')", "undefined is not an object (evaluating 'a.price')", "price is not a function", "Failed to fetch", "You can't do that, it isn't open"]) assert.equal(safeWords(said), said);
  assert.equal(safeWords(`Unexpected token 'S', "Smith of Leeds" is not valid JSON`), "Unexpected token [text], [text] is not valid JSON");
  assert.equal(safeWords("No answer for jo.smith@example.com on +44 7700 900123"), "No answer for [email] on [number]");
  assert.equal(safeWords("Failed query: insert into leads values ($1)\nparams: Smith,Leeds"), "Failed query: insert into leads values ($1)");
  assert.equal(safeWords('Failed query: select "town" from "customers" where "customers"."id" = $1\nparams: Smith'), 'Failed query: select "town" from "customers" where "customers"."id" = $1');
  assert.equal(safeWords('relation "leads" does not exist near "smith"'), 'relation "leads" does not exist near [text]');
  assert.equal(safeWords("Could not get https://gainwright.ai/book?email=a%40b.c#x today"), "Could not get https://gainwright.ai/book today");
  assert.equal(safeWords("Minified React error #418; visit https://react.dev/errors/418?args[]=Smith for more"), "Minified React error #418; visit https://react.dev/errors/418 for more");
  assert.equal(safeWords("x".repeat(5000)).length, 300);
  assert.equal(safeWords(undefined), "");
});

test("a browser's crash is cleaned before it goes, its stack's addresses too", () => {
  const bag = { $exception_list: [{ type: "Error", value: 'no "Smith"', stacktrace: { frames: [{ filename: "https://gainwright.ai/book?email=a@b.c", lineno: 3 }] } }] };
  cleanCrash(bag);
  assert.deepEqual(bag.$exception_list[0], { type: "Error", value: "no [text]", stacktrace: { frames: [{ filename: "https://gainwright.ai/book", lineno: 3 }] } });
  cleanCrash(undefined);
  cleanCrash({ $exception_list: [null, { stacktrace: null }] });
});

test("a cancelled request and a browser's note about layout are not crashes", () => {
  assert.equal(notACrash(new DOMException("stop", "AbortError")), true);
  assert.equal(notACrash(null, "ResizeObserver loop completed with undelivered notifications."), true);
  assert.equal(notACrash(null, "Script error."), true);
  assert.equal(notACrash(new TypeError("x is undefined")), false);
  assert.equal(notACrash("it broke"), false);
});

test("crashes are reported from the site and the 3D demos, and never from the admin address", () => {
  for (const host of ["gainwright.ai", "demo.gainwright.ai"]) assert.equal(mayReport(host, ""), true, host);
  for (const host of ["admin.gainwright.ai", "localhost", "gainwright.ai.example"]) assert.equal(mayReport(host, ""), false, host);
  assert.equal(mayReport("gainwright.ai", "gw-no-stats=1"), false);
});

test("the demos send crashes and count nothing", () => {
  const demo = settingsFor("demo.gainwright.ai", "/tower");
  for (const key of ["capture_pageview", "capture_pageleave", "autocapture", "capture_heatmaps"] as const) assert.equal(demo[key], false, key);
  const book = settingsFor("gainwright.ai", "/book");
  assert.deepEqual([book.capture_pageview, book.autocapture, book.capture_heatmaps], [true, false, false]);
  const home = settingsFor("gainwright.ai", "/");
  assert.deepEqual([home.capture_pageview, home.autocapture, home.capture_heatmaps], [true, true, true]);
  for (const s of [demo, book, home]) assert.deepEqual([s.disable_session_recording, s.persistence], [true, "memory"]);
});

test("the server reports public pages only, and nothing of the CRM's on any address", () => {
  for (const [host, path] of [["gainwright.ai", "/app/page"], ["gainwright.ai", "/app/for/[id]/route"], ["gainwright.ai", "/app/proposal/[id]/route"], ["demo.gainwright.ai", "/app/tower/page"], ["gainwright.ai:443", "/app/api/contact/route"], ["gainwright.ai", "/app/api/show/[id]/ai/route"]]) assert.equal(reportable(asked(host), at(path)), true, path);
  for (const path of ["/app/page", "/app/for/[id]/route", "/app/api/crm/[...path]/route"]) for (const host of ["admin.gainwright.ai", "localhost:3000", ""]) assert.equal(reportable(asked(host), at(path)), false, `${host}${path}`);
  for (const path of ["/app/leads/route", "/app/api/leads/route", "/app/api/leads/import/route", "/app/api/crm/login/route", "/app/api/before/records/[id]/send/route", "/app/before/admin/route", "/app/proposals/admin/route", "/app/mcp/route", "/app/oauth/token/route", "/app/api/show/[id]/route"]) assert.equal(reportable(asked("gainwright.ai"), at(path)), false, path);
  assert.equal(reportable(asked("gainwright.ai", { cookie: "a=1; gw-no-stats=1" }), at("/app/page")), false);
  assert.equal(reportable(asked("gainwright.ai", { dnt: "1" }), at("/app/page")), false);
});

test("a server crash names the page, the reason and the cause, without the private part of a link", () => {
  const error = new TypeError("Cannot read properties of undefined (reading 'name')", { cause: new Error('no such file "smith.json"') });
  const event = crashEvent(error, asked("gainwright.ai"), at("/app/for/[id]/route", "route"));
  assert.equal(event.event, "$exception");
  assert.equal(event.properties.$current_url, "https://gainwright.ai/for/[id]");
  assert.deepEqual(event.properties.$exception_list.map((e) => [e.type, e.value]), [["TypeError", "Cannot read properties of undefined (reading 'name')"], ["Error", "no such file [text]"]]);
  const frames = (event.properties.$exception_list[0].stacktrace as { frames: { filename: string; lineno: number }[] }).frames;
  assert.match(frames.at(-1)!.filename, /crash\.test\.ts$/);
  assert.ok(frames.at(-1)!.lineno > 0);
});

test("reporting never makes a crash worse", async () => {
  const sent: string[] = [];
  const send = (async (url: string) => (sent.push(url), new Response("{}"))) as unknown as typeof fetch;
  await reportServerCrash(new Error("x"), asked("admin.gainwright.ai"), at("/app/page"), send);
  assert.deepEqual(sent, []);
  await reportServerCrash("just words", asked("gainwright.ai"), at("/app/page"), send);
  assert.deepEqual(sent, ["https://eu.i.posthog.com/i/v0/e/"]);
  await reportServerCrash(new Error("x"), asked("gainwright.ai"), at("/app/page"), (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch);
});
