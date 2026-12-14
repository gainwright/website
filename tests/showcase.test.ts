// Showcase pages: the content file and its checks, the page it makes, and who may save one.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkShowcase, load, save } from "@/lib/showcase/store";
import { GET as showPage } from "@/app/show/[id]/route";
import { GET as readContent, PUT as saveContent } from "@/app/api/show/[id]/route";
import { cookieValue, COOKIE } from "@/lib/prepitch/auth";
import { sample } from "./showcase-sample";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const signedIn = { cookie: `${COOKIE}=${cookieValue()}` };
const bad = (change: (s: any) => void) => {
  const s = sample();
  change(s);
  const r = checkShowcase(s);
  assert.ok("problems" in r, "expected a problem");
  return (r as { problems: string[] }).problems.join(" ");
};

test("a full showcase passes the checks and comes back unchanged", () => {
  const r = checkShowcase(sample());
  assert.ok("showcase" in r, JSON.stringify(r));
  assert.deepEqual((r as any).showcase.screens.map((s: any) => s.kind), ["intro", "findings", "table3d", "boardroom", "healthcheck", "chat", "outro"]);
});

test("the checks name the field that is wrong", () => {
  assert.match(bad((s) => (s.screens[0].kind = "carousel")), /screens\[0\]\.kind/);
  assert.match(bad((s) => (s.screens[1].title = "")), /screens\[1\]\.title/);
  assert.match(bad((s) => (s.screens[5].whatsapp = "07700 900123")), /screens\[5\]\.whatsapp/);
  assert.match(bad((s) => (s.brand.accent = "red; background:url(x)")), /brand\.accent/);
  assert.match(bad((s) => (s.screens[2].seats = 99)), /screens\[2\]\.seats/);
  assert.match(bad((s) => (s.screens[4].questions[0].options = ["only one"])), /questions\[0\]\.options/);
  assert.match(bad((s) => (s.screens[6].cta.url = "javascript:alert(1)")), /cta\.url/);
  assert.match(bad((s) => (s.screens = Array.from({ length: 13 }, () => s.screens[0]))), /screens/);
  assert.match(bad((s) => (s.id = "../etc")), /id/);
});

test("save then load gives the same showcase; a missing or bad id gives nothing", async () => {
  const r = checkShowcase(sample()) as any;
  await save(r.showcase);
  const back = await load("brightwater-k7pm2xqa");
  assert.equal(back?.title, "For Maya");
  assert.equal(back?.screens.length, 7);
  assert.equal(await load("no-such-showcase"), null);
  assert.equal(await load("../../etc/passwd"), null);
});

test("the page is private, has one section per screen and escapes the client's text", async () => {
  const res = await showPage(new Request("https://gainwright.ai/show/brightwater-k7pm2xqa"), ctx("brightwater-k7pm2xqa"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(res.headers.get("cache-control"), "no-store");
  const html = await res.text();
  assert.equal((html.match(/<section class="screen/g) || []).length, 7);
  assert.ok(html.includes("&lt;b&gt;Our story&lt;/b&gt;"));
  assert.ok(!html.includes("<b>Our story</b>"));
  // What the AI is told stays on the server.
  assert.ok(!html.includes("lets 400 homes"));
  assert.ok(!html.includes("we are independent"));
  assert.ok(html.includes(`href="https://wa.me/447700900123?text=${encodeURIComponent("Hi, I have a question after visiting the Brightwater Lettings website.")}"`));
  const none = await showPage(new Request("https://gainwright.ai/show/nope-nope-nope"), ctx("nope-nope-nope"));
  assert.equal(none.status, 404);
});

test("only a signed-in editor can save or read a content file", async () => {
  const id = "brightwater-second1";
  const body = JSON.stringify({ ...sample(), id });
  const put = (headers: Record<string, string>, b = body) => saveContent(new Request(`https://admin.gainwright.ai/api/show/${id}`, { method: "PUT", headers, body: b }), ctx(id));
  assert.equal((await put({})).status, 401);
  assert.equal(await load(id), null);
  const ok = await put(signedIn);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).url, `https://gainwright.ai/show/${id}`);
  assert.equal((await load(id))?.brand.name, "Brightwater Lettings");
  const wrong = await put(signedIn, JSON.stringify({ ...sample(), id, title: "" }));
  assert.equal(wrong.status, 400);
  assert.match((await wrong.json()).error, /title/);
  // The address decides the id, whatever the body says.
  const other = await put(signedIn, JSON.stringify({ ...sample(), id: "someone-else-123" }));
  assert.equal(other.status, 200);
  assert.equal(await load("someone-else-123"), null);
  assert.equal((await readContent(new Request(`https://admin.gainwright.ai/api/show/${id}`), ctx(id))).status, 401);
  const got = await readContent(new Request(`https://admin.gainwright.ai/api/show/${id}`, { headers: signedIn }), ctx(id));
  assert.equal((await got.json()).showcase.title, "For Maya");
});
