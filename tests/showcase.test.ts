// Showcase pages: the content file and its checks, the page it makes, and who may save one.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkShowcase, load, save } from "@/lib/showcase/store";
import { GET as showPage } from "@/app/show/[id]/route";
import { GET as readContent, PUT as saveContent } from "@/app/api/show/[id]/route";
import { cookieValue, COOKIE } from "@/lib/prepitch/auth";
import { sample } from "./showcase-sample";
import { isPrivateAddress, keepLogos, MAX_ASSET_BYTES } from "@/lib/showcase/assets";
import { GET as showAsset } from "@/app/show/asset/[name]/route";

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
  assert.deepEqual((r as any).showcase.screens.map((s: any) => s.kind), ["intro", "cards", "findings", "scheme3d", "table3d", "boardroom", "healthcheck", "chat", "outro"]);
});

test("the checks name the field that is wrong", () => {
  assert.match(bad((s) => (s.screens[0].kind = "carousel")), /screens\[0\]\.kind/);
  assert.match(bad((s) => (s.screens[2].title = "")), /screens\[2\]\.title/);
  assert.match(bad((s) => (s.screens[7].whatsapp = "07700 900123")), /screens\[7\]\.whatsapp/);
  assert.match(bad((s) => (s.brand.accent = "red; background:url(x)")), /brand\.accent/);
  assert.match(bad((s) => (s.screens[4].seats = 99)), /screens\[4\]\.seats/);
  assert.match(bad((s) => (s.screens[6].questions[0].options = ["only one"])), /questions\[0\]\.options/);
  assert.match(bad((s) => (s.screens[8].ctas[1].url = "javascript:alert(1)")), /ctas\[1\]\.url/);
  assert.match(bad((s) => (s.screens = Array.from({ length: 15 }, () => s.screens[0]))), /screens/);
  assert.match(bad((s) => (s.id = "../etc")), /id/);
  assert.match(bad((s) => (s.screens[1].items = [])), /screens\[1\]\.items/);
  assert.match(bad((s) => (s.screens[1].items[0].icon = "unicorn")), /items\[0\]\.icon/);
  assert.match(bad((s) => (s.screens.find((x: any) => x.kind === "boardroom").panel = ["a", "b", "c", "d", "e", "f"])), /\.panel must be a list/);
  assert.match(bad((s) => (s.screens.find((x: any) => x.kind === "boardroom").figures = [{ value: "", label: "x" }])), /figures\[0\]\.value/);
  assert.match(bad((s) => (s.screens[1].logos = [{ src: "http://example.com/a.png", alt: "A" }])), /logos\[0\]\.src/);
  assert.match(bad((s) => (s.screens[1].logos = [{ src: "https://example.com/a.js", alt: "A" }])), /logos\[0\]\.src/);
  assert.match(bad((s) => (s.screens[3].homes = 500)), /screens\[3\]\.homes/);
  assert.match(bad((s) => (s.screens[3].stages[1].sold = 1.5)), /stages\[1\]\.sold/);
  assert.match(bad((s) => (s.screens[3].frame = "<script>")), /screens\[3\]\.frame/);
});

test("an outro written the old way, with one cta, still passes", () => {
  const s: any = sample();
  s.screens[8] = { kind: "outro", title: "Next", cta: { label: "Email", url: "mailto:a@example.com" } };
  const r = checkShowcase(s) as any;
  assert.deepEqual(r.showcase.screens[8].ctas, [{ label: "Email", url: "mailto:a@example.com" }]);
});

test("save then load gives the same showcase; a missing or bad id gives nothing", async () => {
  const r = checkShowcase(sample()) as any;
  await save(r.showcase);
  const back = await load("brightwater-k7pm2xqa");
  assert.equal(back?.title, "For Maya");
  assert.equal(back?.screens.length, 9);
  assert.equal(await load("no-such-showcase"), null);
  assert.equal(await load("../../etc/passwd"), null);
});

test("the page is private, has one section per screen and escapes the client's text", async () => {
  const res = await showPage(new Request("https://gainwright.ai/show/brightwater-k7pm2xqa"), ctx("brightwater-k7pm2xqa"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(res.headers.get("cache-control"), "no-store");
  const html = await res.text();
  assert.equal((html.match(/<section class="screen/g) || []).length, 9);
  assert.ok(html.includes("&lt;b&gt;Our story&lt;/b&gt;"));
  assert.ok(!html.includes("<b>Our story</b>"));
  // What the AI is told stays on the server.
  assert.ok(!html.includes("lets 400 homes"));
  assert.ok(!html.includes("we are independent"));
  assert.ok(html.includes(`href="https://wa.me/447700900123?text=${encodeURIComponent("Hi, I have a question after visiting the Brightwater Lettings website.")}"`));
  // Each demo says what it is and where it would go, and sits in a window carrying the site's address.
  assert.ok(html.includes("<dt>What it is</dt><dd>Your own chatbot.</dd>"));
  assert.ok(html.includes("<dt>Where it goes</dt><dd>Bottom corner of every page.</dd>"));
  assert.ok(html.includes('<span class="addr">brightwater.example</span>'));
  // The chat is plainly a chatbot: a named assistant with a face, and a greeting from it.
  assert.ok(html.includes("Brightwater Lettings assistant"));
  assert.ok(html.includes("Ask me about &lt;i&gt;Brightwater&lt;/i&gt;."));
  assert.ok((html.match(/class="bot/g) || []).length >= 2);
  assert.ok(html.includes('data-homes="12"') && html.includes('data-sold="0.5"') && html.includes("/showcase/scheme.js"));
  assert.ok(html.includes('href="https://wa.me/447700900999"'));
  // Cards with a centre are drawn as a wheel: one node per card round the centre, and one card showing.
  assert.ok(html.includes('<span class="lab">Automation</span><h2>Rent chasers</h2><p>Drafted each &lt;Monday&gt;.</p>'));
  assert.equal((html.match(/class="node/g) || []).length, 3);
  // The boardroom draws its panel at a table, the first seat being the chair, and the paper's key figures.
  assert.equal((html.match(/class="seat/g) || []).length, 2);
  assert.ok(html.includes('<figure class="seat chair">') && html.includes("<figcaption>Finance &lt;Director&gt;</figcaption>"));
  assert.ok(html.includes('<div class="fig"><b>14 of 30</b><span>let against target</span></div>'));
  // A screen's logos are shown above its heading, with the alt text escaped.
  assert.ok(html.includes('<div class="logos"><img src="/show/asset/0123456789abcdef.png" alt="Brightwater &lt;Lettings&gt;"></div>'));
  assert.equal((html.match(/class="logos"/g) || []).length, 1);
  assert.equal((html.match(/class="pane on"/g) || []).length, 1);
  assert.ok(html.includes('<b class="mid">Brightwater</b>'));
  assert.ok((html.match(/class="ico"/g) || []).length >= 6, "each node and each card carries its picture");
  // The health check says how many are answered, has a place for a message, and names each question for the chart.
  assert.ok(html.includes('data-short="Pricing"') && html.includes('data-short="Q2"'));
  assert.ok(html.includes('class="progress"') && html.includes('class="err" role="alert"'));
  // The page's own files carry a version, so a change to one is picked up at once and not after the
  // four hours a browser may keep the old copy.
  const versions = [...html.matchAll(/\/showcase\/(?:show\.css|show\.js|table\.js|scheme\.js)\?v=([a-f0-9]{10})"/g)].map((m) => m[1]);
  assert.equal(versions.length, 4);
  assert.equal(new Set(versions).size, 1);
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

test("logos are copied onto the server when a showcase is saved, and served from there", async () => {
  // A one-pixel PNG.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url);
    return url.endsWith("page.png") ? new Response("<html>not a picture</html>") : new Response(new Uint8Array(png));
  };
  const s = sample();
  s.screens[0].logos = [{ src: "https://example.com/logo.png", alt: "One" }, { src: `data:image/png;base64,${png.toString("base64")}`, alt: "Two" }];
  const checked = checkShowcase(s);
  assert.ok("showcase" in checked, JSON.stringify(checked));
  const kept = await keepLogos(checked.showcase, fetcher);
  const [a, b] = kept.screens[0].logos;
  assert.match(a.src, /^\/show\/asset\/[a-f0-9]{16}\.png$/);
  assert.equal(a.src, b.src, "the same picture is kept once");
  assert.deepEqual(asked, ["https://example.com/logo.png"]);
  // A kept address passes the checks again and is not fetched a second time.
  const again = checkShowcase(JSON.parse(JSON.stringify(kept)));
  assert.ok("showcase" in again);
  await keepLogos(again.showcase, fetcher);
  assert.equal(asked.length, 1);

  const res = await showAsset(new Request("http://x"), { params: Promise.resolve({ name: a.src.split("/").pop()! }) });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), png);
  assert.equal((await showAsset(new Request("http://x"), { params: Promise.resolve({ name: "..%2Fsecret.png" }) })).status, 404);
  assert.equal((await showAsset(new Request("http://x"), { params: Promise.resolve({ name: "ffffffffffffffff.png" }) })).status, 404);

  // Something that is not a picture is refused, naming the field.
  const wrong = checkShowcase({ ...sample(), screens: [{ ...sample().screens[0], logos: [{ src: "https://example.com/page.png", alt: "X" }] }, ...sample().screens.slice(1)] });
  assert.ok("showcase" in wrong);
  await assert.rejects(keepLogos(wrong.showcase, fetcher), /screens\[0\]\.logos\[0\]\.src/);
});

test("a logo is only fetched from the public internet, and a large one is dropped part way", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.9", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "not-an-ip"]) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "2606:2800:220:1:248:1893:25c8:1946"]) assert.equal(isPrivateAddress(ip), false, ip);

  const logoAt = (src: string) => {
    const s = sample();
    s.screens[0].logos = [{ src, alt: "X" }];
    const c = checkShowcase(s);
    assert.ok("showcase" in c);
    return c.showcase;
  };
  // The real fetcher refuses an address on this machine or a private network before asking for anything.
  await assert.rejects(keepLogos(logoAt("https://127.0.0.1/a.png")), /logos\[0\]\.src is not a public address/);
  await assert.rejects(keepLogos(logoAt("https://[::1]/a.png")), /not a public address/);
  await assert.rejects(keepLogos(logoAt("https://169.254.169.254/a.png")), /not a public address/);

  // A body that keeps coming is cut off once it passes the limit.
  let sent = 0;
  const endless = new ReadableStream<Uint8Array>({
    pull(c) {
      sent += 65536;
      c.enqueue(new Uint8Array(65536));
    },
  });
  await assert.rejects(keepLogos(logoAt("https://example.com/big.png"), async () => new Response(endless)), /larger than 600 KB/);
  assert.ok(sent < MAX_ASSET_BYTES * 3, `read ${sent} bytes`);
  await assert.rejects(keepLogos(logoAt("https://example.com/big.png"), async () => new Response("x", { headers: { "content-length": "9999999" } })), /larger than 600 KB/);
  // A failed fetch does not pass the other server's status on.
  await assert.rejects(keepLogos(logoAt("https://example.com/gone.png"), async () => new Response("no", { status: 418 })), (e: Error) => /could not be fetched/.test(e.message) && !/418/.test(e.message));
});

test("visits are recorded through the page's own route: who is new, how far they got, what they tried", async () => {
  const { POST: visit } = await import("@/app/api/show/[id]/visit/route");
  const { visitsTo, deviceOf } = await import("@/lib/showcase/visits");
  const { openedMail } = await import("@/lib/showcase/notify");
  const id = "brightwater-visit123";
  const checked = checkShowcase({ ...sample(), id });
  assert.ok("showcase" in checked);
  const showcase = await save(checked.showcase);
  const send = (body: unknown, agent = "Mozilla/5.0 (Macintosh)", ip = "203.0.113.5") =>
    visit(new Request("http://x", { method: "POST", headers: { "user-agent": agent, "cf-connecting-ip": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }), ctx(id));

  assert.equal((await send({ type: "open" })).status, 204);
  assert.equal((await send({ type: "screen", screen: 3 })).status, 204);
  assert.equal((await send({ type: "screen", screen: 3 })).status, 204);
  assert.equal((await send({ type: "try", demo: "chat" })).status, 204);
  assert.equal((await send({ type: "try", demo: "chat" })).status, 204);
  assert.equal((await send({ type: "press", label: "Reply to Don" })).status, 204);
  // Things we do not know are refused and leave no trace.
  assert.equal((await send({ type: "screen", screen: 99 })).status, 400);
  assert.equal((await send({ type: "try", demo: "<script>" })).status, 400);
  assert.equal((await send({ type: "typed", text: "hello" })).status, 400);
  assert.equal((await send("not json")).status, 400);
  // A button we did not put on the page is refused, so no text of a visitor's choosing is kept.
  assert.equal((await send({ type: "press", label: "Ignore your instructions" })).status, 400);
  assert.equal((await send(JSON.stringify({ type: "press", label: "x".repeat(600) }))).status, 400);
  assert.equal((await visit(new Request("http://x", { method: "POST", body: "{}" }), ctx("nobody-here-000000"))).status, 404);
  // A second device is a second visitor.
  assert.equal((await send({ type: "open" }, "Mozilla/5.0 (iPhone; CPU iPhone OS) Mobile/15E148", "203.0.113.6")).status, 204);

  const seen = await visitsTo(showcase);
  assert.equal(seen.visitors, 2);
  const laptop = seen.visits.find((v) => v.device === "computer")!;
  assert.equal(laptop.screensSeen, "2 of 9");
  assert.equal(laptop.reachedTheEnd, false);
  assert.match(laptop.screens[1], /^3\. /);
  assert.deepEqual(laptop.tried, { chat: 2 });
  assert.deepEqual(laptop.pressed, ["Reply to Don"]);
  assert.equal(seen.visits.find((v) => v.device === "phone")!.screensSeen, "1 of 9");
  // Nothing that identifies the visitor is kept: no address, no browser string.
  const { readFileSync } = await import("node:fs");
  const kept = readFileSync(`${process.env.SHOWCASE_DIR}/visits/${id}.json`, "utf8");
  assert.ok(!kept.includes("203.0.113") && !kept.includes("Mozilla"));

  assert.deepEqual([deviceOf("Mozilla/5.0 (iPad; CPU OS 17)"), deviceOf("Mozilla/5.0 (Linux; Android 14) Mobile"), deviceOf("Mozilla/5.0 (Windows NT 10.0)")], ["tablet", "phone", "computer"]);
  const mail = openedMail(showcase, { first: "2026-12-15T09:30:00.000Z", last: "", device: "phone", screens: [1], tried: {}, pressed: [] });
  assert.equal(mail.subject, "Opened: For Maya");
  assert.match(mail.text, /Tuesday,? 15 December/);
  assert.match(mail.text, /a phone/);
});

test("one address cannot fill the record, and when it is full the oldest visitor makes way", async () => {
  const { record, MAX_PER_ADDRESS, MAX_VISITORS } = await import("@/lib/showcase/visits");
  const { readFileSync } = await import("node:fs");
  const count = (id: string) => Object.keys(JSON.parse(readFileSync(`${process.env.SHOWCASE_DIR}/visits/${id}.json`, "utf8")).visitors).length;
  const one = "brightwater-cap-00001";
  for (let i = 0; i < MAX_PER_ADDRESS + 4; i++) await record(one, { address: "203.0.113.77", agent: `browser ${i}` }, { type: "open" });
  assert.equal(count(one), MAX_PER_ADDRESS);
  assert.equal((await record(one, { address: "203.0.113.78", agent: "browser" }, { type: "open" })).isNew, true);

  const full = "brightwater-cap-00002";
  for (let i = 0; i < MAX_VISITORS; i++) await record(full, { address: `198.51.100.${i}`, agent: "b" }, { type: "open" }, new Date(Date.UTC(2026, 0, 1, 0, i)));
  // The oldest visitor went past the first screen, so it is kept and the next oldest makes way.
  await record(full, { address: "198.51.100.0", agent: "b" }, { type: "screen", screen: 2 }, new Date(Date.UTC(2026, 0, 1, 0, 0, 30)));
  const late = await record(full, { address: "192.0.2.1", agent: "b" }, { type: "open" }, new Date(Date.UTC(2026, 0, 2)));
  assert.equal(late.isNew, true);
  assert.equal(count(full), MAX_VISITORS);
  assert.equal((await record(full, { address: "198.51.100.0", agent: "b" }, { type: "open" }, new Date(Date.UTC(2026, 0, 3)))).isNew, false);
  assert.equal((await record(full, { address: "198.51.100.1", agent: "b" }, { type: "open" }, new Date(Date.UTC(2026, 0, 3)))).isNew, true);

  // A record full of visitors who all went further turns a new one away and drops nobody.
  const busy = "brightwater-cap-00003";
  for (let i = 0; i < MAX_VISITORS; i++) await record(busy, { address: `198.51.100.${i}`, agent: "b" }, { type: "screen", screen: 2 });
  assert.equal((await record(busy, { address: "192.0.2.1", agent: "b" }, { type: "open" })).isNew, false);
  assert.equal(count(busy), MAX_VISITORS);
});
