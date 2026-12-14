// Proposals: the four tools Claude writes them with, the page they make, and the addresses and
// covering note that go with it. Run against a fresh, empty folder of pages.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { callTool } from "@/lib/mcp/tools";
import { blank, checkProposal, load, save, type Proposal } from "@/lib/prepitch/store";
import { messageFor, renderPage, urlFor } from "@/lib/prepitch/page";
import { proposalMessage } from "@/lib/prepitch/proposal";
import { GET as proposalPage } from "@/app/proposal/[id]/route";
import { GET as forPage } from "@/app/for/[id]/route";
import { PUT as editorSave } from "@/app/api/before/records/[id]/route";
import { POST as coverUpload, DELETE as coverRemove } from "@/app/api/before/records/[id]/cover/route";
import { GET as coverFilm } from "@/app/for/[id]/cover/route";
import { GET as coverPoster } from "@/app/for/[id]/poster/route";
import { cookieValue, COOKIE } from "@/lib/prepitch/auth";
import { POST as videoUpload } from "@/app/api/before/records/[id]/video/route";
import { POST as sendPage } from "@/app/api/before/records/[id]/send/route";
import { GET as proposalsAdmin } from "@/app/proposals/admin/route";
import { GET as beforeAdmin } from "@/app/before/admin/route";
import { TICKET_TTL, ticketOk } from "@/lib/prepitch/ticket";

const words = (): Proposal => ({
  callOn: "2026-12-14",
  heard: [{ k: "The business", v: "A consultancy of two." }],
  aims: ["Find the hours."],
  offer: { name: "One day", line: "Claude, set up around you.", how: "Don shows you.", when: "January 2027.", parts: [{ title: "Where the hours go", body: "Hour by hour.", out: "a list." }, { title: "Set up", body: "On your account.", out: "" }] },
  price: { amount: "£800", was: "£1,200", unit: "for the day", inReturn: ["A testimonial."], note: "", guarantee: "If you are not satisfied, you get your money back." },
  later: [{ title: "Three days", body: "The same, unhurried.", tag: "Later" }],
  next: [{ who: "Don", text: "Sends dates." }],
  bookUrl: "",
  ways: [],
});
const run = async (name: string, args?: unknown) => {
  const r = await callTool(name, args);
  return { ...r, text: r.content[0].text, data: r.structuredContent as Record<string, any> | undefined };
};
const page = (id: string) => ({ params: Promise.resolve({ id }) });

test("create_proposal saves a proposal and returns its address and the editor's", async () => {
  const r = await run("create_proposal", { name: "Sam  Reed", company: "Reed & Co", email: "sam@example.com", proposal: words() });
  assert.equal(r.isError, undefined, r.text);
  const { id, url, editor } = r.data!;
  assert.match(id, /^reed-co-2026-12-14-[a-z0-9]{4}$/, "the business, the day of the call and four random letters");
  assert.equal(url, `https://gainwright.ai/proposal/${id}`);
  assert.equal(editor, `https://admin.gainwright.ai/proposals/admin?id=${id}`);
  assert.match(r.text, /Nothing has been emailed/);
  const rec = (await load(id))!;
  assert.equal(rec.kind, "proposal");
  assert.equal(rec.name, "Sam Reed");
  assert.equal(rec.first, "Sam");
  assert.equal(rec.sentAt, "");
  assert.deepEqual(rec.proposal, words());
});

test("the proposal page shows what was agreed, and escapes it", async () => {
  const p = words();
  p.heard[0].v = "<script>alert(1)</script> & co";
  const { id } = (await run("create_proposal", { name: "Sam Reed", company: "Reed & Co", proposal: p })).data!;
  const res = await proposalPage(new Request("http://localhost/"), page(id));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  const html = await res.text();
  for (const bit of ["Sam, here is what we agreed.", "on Monday", "One day.", "Claude, set up around you.", "£800", "<s>£1,200</s>", "you get your money back", "Three days", "In their", "What happens", "Reed &amp; Co", "&lt;script&gt;alert(1)&lt;/script&gt; &amp; co"])
    assert.ok(html.includes(bit), `missing: ${bit}`);
  assert.ok(!html.includes("<script>alert(1)"));
  assert.ok(!html.includes('id="donmsg"'), "no video card until a video is on it");
  assert.match(html, /01 \/ 07/);
  // The editor's preview address shows the same page.
  assert.equal(await (await forPage(new Request("http://localhost/"), page(id))).text(), html);
});

test("slides with nothing to say are left out", async () => {
  const p = words();
  p.later = [];
  p.price.guarantee = "";
  const { id } = (await run("create_proposal", { name: "Sam Reed", proposal: p })).data!;
  const html = renderPage((await load(id))!);
  assert.match(html, /01 \/ 06/);
  assert.ok(!html.includes("What could come"));
  assert.ok(!html.includes("Guarantee"));
});

test("a Before page is not served as a proposal, and is unchanged", async () => {
  const rec = blank("acme-abcdefgh");
  rec.name = "Jo Bloggs"; rec.first = "Jo"; rec.company = "Acme";
  await save(rec);
  assert.equal((await proposalPage(new Request("http://localhost/"), page(rec.id))).status, 404);
  assert.equal(urlFor(rec), "https://gainwright.ai/for/acme-abcdefgh");
  assert.match(renderPage(rec), /Jo, a short note before we speak\./);
  assert.match((await run("get_proposal", { id: rec.id })).text, /^id: no proposal has the id/);
  assert.match((await run("update_proposal", { id: rec.id, company: "X" })).text, /^id: no proposal has the id/);
});

test("the covering note carries the proposal's own address", async () => {
  const { id } = (await run("create_proposal", { name: "Sam Reed", proposal: words() })).data!;
  const msg = proposalMessage((await load(id))!, "2026-12-16");
  assert.equal(msg.subject, "What we agreed on Monday");
  const sameDay = proposalMessage((await load(id))!, "2026-12-14");
  assert.equal(sameDay.subject, "What we agreed today");
  assert.ok(sameDay.body.includes("Good to talk earlier. I've put what we agreed on one page"));
  assert.ok(sameDay.body.endsWith("just shout.\n\nDon"), "signed off the way Don would, with no formal signature block");
  assert.equal(messageFor((await load(id))!).body.includes(urlFor((await load(id))!)), true);
  assert.ok(msg.body.includes(`https://gainwright.ai/proposal/${id}`));
  assert.ok(msg.body.startsWith("Hi Sam,"));
});

test("create_proposal refuses bad input and says which field", async () => {
  const bad = (change: (p: any) => void) => { const p: any = words(); change(p); return p; };
  const cases: [unknown, RegExp][] = [
    [{ proposal: words() }, /^name: required/],
    [{ name: "Sam" }, /^proposal: must be an object/],
    [{ name: "Sam", proposal: bad((p) => { p.price.amount = ""; }) }, /price\.amount: required/],
    [{ name: "Sam", proposal: bad((p) => { p.heard = []; }) }, /heard: needs 1 to 6 items/],
    [{ name: "Sam", proposal: bad((p) => { p.offer.parts.push(p.offer.parts[0], p.offer.parts[0]); }) }, /offer\.parts: needs 1 to 3 items/],
    [{ name: "Sam", proposal: bad((p) => { p.callOn = "Monday"; }) }, /callOn: the day of the call as YYYY-MM-DD/],
    [{ name: "Sam", proposal: bad((p) => { p.vat = "20%"; }) }, /vat: not a field of a proposal/],
    [{ name: "Sam", proposal: bad((p) => { p.next[0].text = 7; }) }, /next\[0\]\.text: must be text/],
    [{ name: "Sam", proposal: bad((p) => { p.aims[0] = "x".repeat(201); }) }, /aims\[0\]: at most 200 characters/],
    [{ name: "Sam", email: "not an email", proposal: words() }, /^email: not an email address/],
    [{ name: "Sam", sendNow: true, proposal: words() }, /^sendNow: not an argument/],
  ];
  for (const [args, want] of cases) {
    const r = await run("create_proposal", args);
    assert.equal(r.isError, true);
    assert.match(r.text, want);
  }
});

test("update_proposal changes only what is sent, and list_proposals finds it", async () => {
  const { id } = (await run("create_proposal", { name: "Pat Lime", company: "Limes", proposal: words() })).data!;
  const p = words();
  p.price.amount = "£900";
  const r = await run("update_proposal", { id, email: "pat@example.com", proposal: p });
  assert.equal(r.isError, undefined, r.text);
  const rec = (await load(id))!;
  assert.equal(rec.email, "pat@example.com");
  assert.equal(rec.company, "Limes");
  assert.equal(rec.proposal!.price.amount, "£900");
  assert.match((await run("update_proposal", { id })).text, /^Nothing to change/);
  // A bad proposal changes nothing.
  assert.equal((await run("update_proposal", { id, company: "Other", proposal: { ...p, heard: [] } })).isError, true);
  assert.equal((await load(id))!.company, "Limes");
  const found = (await run("list_proposals", { search: "lime" })).data!;
  assert.equal(found.total, 1);
  assert.equal(found.proposals[0].id, id);
  assert.equal(found.proposals[0].video, false);
  assert.deepEqual((await run("get_proposal", { id })).data!.proposal, p);
});

test("the editor saves a proposal's words whole or not at all", async () => {
  const { id } = (await run("create_proposal", { name: "Sam Reed", proposal: words() })).data!;
  const put = (body: unknown, cookie = `${COOKIE}=${cookieValue()}`) =>
    editorSave(new Request(`http://localhost/api/before/records/${id}`, { method: "PUT", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) }), page(id));
  assert.equal((await put({ proposal: words() }, "")).status, 401);
  const p = words();
  p.offer.when = "February 2027.";
  const ok = await put({ first: "Sammy", proposal: p });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).url, `https://gainwright.ai/proposal/${id}`);
  const bad = await put({ first: "Nope", proposal: { ...p, next: [] } });
  assert.equal(bad.status, 400);
  assert.match((await bad.json()).error, /next: needs 1 to 4 items/);
  const rec = (await load(id))!;
  assert.equal(rec.first, "Sammy");
  assert.equal(rec.proposal!.offer.when, "February 2027.");
});

test("checkProposal tidies spaces and fills what is optional", () => {
  const r = checkProposal({ heard: [{ k: " A ", v: "b   c" }], aims: ["x"], offer: { name: "One day", parts: [{ title: "T", body: "B" }] }, price: { amount: "£1" }, next: [{ who: "Don", text: "t" }] });
  assert.ok("proposal" in r);
  assert.deepEqual(r.proposal.heard, [{ k: "A", v: "b c" }]);
  assert.deepEqual(r.proposal.later, []);
  assert.equal(r.proposal.price.guarantee, "");
  assert.equal(r.proposal.offer.parts[0].out, "");
  assert.equal(r.proposal.bookUrl, "");
});

test("the last slide asks them to pick a date when there is a calendar, and never to say yes again", async () => {
  const p = words();
  const { id } = (await run("create_proposal", { name: "Sam Reed", proposal: p })).data!;
  const without = renderPage((await load(id))!);
  assert.ok(!/Say yes/.test(without) && !without.includes("Pick your date") && without.includes("Message Don on WhatsApp") && without.includes("Email Don"));
  p.bookUrl = "https://calendly.com/gainwright/claude-day";
  assert.equal((await run("update_proposal", { id, proposal: p })).isError, undefined);
  const withLink = renderPage((await load(id))!);
  assert.ok(withLink.includes('href="https://calendly.com/gainwright/claude-day"') && withLink.includes("Pick your date") && withLink.includes("Message Don on WhatsApp"));
  for (const bad of ["calendly.com/x", "http://calendly.com/x", "javascript:alert(1)", 'https://x.com/"onclick="y'])
    assert.match((await run("update_proposal", { id, proposal: { ...p, bookUrl: bad } })).text, /bookUrl: a full https/);
});

test("a cover film is taken only as an MP4, only from the editor, and then plays on the first slide", async () => {
  const { id } = (await run("create_proposal", { name: "Sam Reed", company: "Reed & Co", proposal: words() })).data!;
  const before = renderPage((await load(id))!);
  assert.ok(before.includes("proposal-cover.jpg") && before.includes('class="pair"') && !before.includes("<video class=\"film\""));
  const send = (bytes: Buffer, query: string, cookie = `${COOKIE}=${cookieValue()}`) =>
    coverUpload(new Request(`http://localhost/api/before/records/${id}/cover?${query}`, { method: "POST", headers: { cookie }, body: new Uint8Array(bytes) }), page(id));
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(2000, 1)]);
  assert.equal((await send(mp4, "offset=0&done=1", "")).status, 401);
  assert.equal((await send(Buffer.from("this is not a film at all"), "offset=0&done=1")).status, 400);
  assert.equal((await send(mp4.subarray(0, 1000), "offset=0")).status, 200);
  assert.equal((await send(mp4.subarray(1000), "offset=500&done=1")).status, 409);
  const done = await send(mp4.subarray(1000), "offset=1000&done=1");
  assert.equal(done.status, 200);
  const rec = (await load(id))!;
  assert.equal(rec.cover, "ready");
  const html = renderPage(rec);
  assert.ok(html.includes(`<video class="film" src="/for/${id}/cover?v=${rec.coverV}"`));
  assert.ok(html.includes("autoplay muted loop playsinline"));
  assert.ok(!html.includes('class="pair"'), "the film carries the logos, so the names are not repeated");
  const film = await coverFilm(new Request("http://localhost/", { headers: { range: "bytes=0-11" } }), page(id));
  assert.equal(film.status, 206);
  assert.equal(Buffer.from(await film.arrayBuffer()).subarray(4, 8).toString(), "ftyp");
  // That was not a real film, so no first frame could be saved: the shared picture stands in.
  const poster = await coverPoster(new Request("http://localhost/"), page(id));
  assert.equal(poster.status, 307);
  assert.equal(poster.headers.get("location"), "/before/img/proposal-cover.jpg");
  const del = await coverRemove(new Request("http://localhost/", { method: "DELETE", headers: { cookie: `${COOKIE}=${cookieValue()}` } }), page(id));
  assert.equal(del.status, 200);
  assert.equal((await load(id))!.cover, "");
  assert.equal((await coverFilm(new Request("http://localhost/"), page(id))).status, 404);
});

test("a choice of ways gets its own slide and its own booking buttons", async () => {
  const p = { ...words(), ways: [
    { name: "One full day", body: "All of it in one go.", cta: "Book the full day", bookUrl: "https://calendly.com/gainwright/the-wright-day" },
    { name: "Two half days", body: "A week apart.", cta: "Book two half days", bookUrl: "https://calendly.com/gainwright/the-wright-day-half" },
  ] };
  const { id } = (await run("create_proposal", { name: "Sam Reed", proposal: p })).data!;
  const html = renderPage((await load(id))!);
  assert.ok(html.includes("Two ways to") && html.includes("Two half days"));
  assert.equal(html.split('href="https://calendly.com/gainwright/the-wright-day-half"').length - 1, 2);
  assert.match((await run("update_proposal", { id, proposal: { ...p, ways: [p.ways[0]] } })).text, /ways: two or three/);
  assert.match((await run("update_proposal", { id, proposal: { ...p, ways: [p.ways[0], { ...p.ways[1], bookUrl: "calendly.com/x" }] } })).text, /ways\[?\.?1\]?\.bookUrl|ways.*bookUrl/);
  const none = renderPage((await load((await run("create_proposal", { name: "Jo", proposal: words() })).data!.id))!);
  assert.ok(!none.includes("ways to"));
});

test("an upload ticket from the connector puts one file on one proposal and nothing else", async () => {
  const a = (await run("create_proposal", { name: "Sam Reed", proposal: words() })).data!.id as string;
  const b = (await run("create_proposal", { name: "Jo Park", proposal: words() })).data!.id as string;
  assert.match((await run("start_proposal_upload", { id: a, what: "logo" })).text, /what: "cover"/);
  assert.match((await run("start_proposal_upload", { id: "nope-nope", what: "cover" })).text, /id/);
  const got = (await run("start_proposal_upload", { id: a, what: "cover" })).data!;
  const at = new URL(got.upload);
  assert.equal(at.pathname, `/api/before/records/${a}/cover`);
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(2000, 1)]);
  const post = (handler: (req: Request, ctx: ReturnType<typeof page>) => Promise<Response>, id: string, kind: string, query: string) =>
    handler(new Request(`http://localhost/api/before/records/${id}/${kind}?offset=0&done=1&${query}`, { method: "POST", body: new Uint8Array(mp4) }), page(id));
  const t = at.searchParams.get("ticket")!;
  assert.equal((await post(coverUpload, b, "cover", `ticket=${t}`)).status, 401, "not another proposal");
  assert.equal((await post(videoUpload, a, "video", `ticket=${t}`)).status, 401, "not another kind of file");
  assert.equal((await post(coverUpload, a, "cover", `ticket=${t.slice(0, -2)}xx`)).status, 401, "not when altered");
  assert.equal((await post(coverUpload, a, "cover", "")).status, 401);
  const late = new Request(`http://localhost/x?ticket=${t}`);
  assert.equal(ticketOk(late, a, "cover", Date.now() + (TICKET_TTL + 5) * 1000), false, "not after it has run out");
  assert.equal((await post(coverUpload, a, "cover", `ticket=${t}`)).status, 200);
  assert.equal((await load(a))!.cover, "ready");
  assert.equal((await run("get_proposal", { id: a })).data!.coverFilm, true);
  assert.equal((await load(b))!.cover, "");
});

test("a proposal's address is the business, the day and four random letters", async () => {
  const one = (await run("create_proposal", { name: "Ada Lowe", company: "Lowe Ltd", proposal: words() })).data!.id;
  const two = (await run("create_proposal", { name: "Ben Lowe", company: "Lowe Ltd", proposal: words() })).data!.id;
  const undated = (await run("create_proposal", { name: "Cy Lowe", company: "Undated Co", proposal: { ...words(), callOn: "" } })).data!.id;
  assert.match(one, /^lowe-ltd-2026-12-14-[a-z0-9]{4}$/);
  assert.match(two, /^lowe-ltd-2026-12-14-[a-z0-9]{4}$/);
  assert.notEqual(one, two);
  assert.match(undated, /^undated-co-\d{4}-\d{2}-\d{2}-[a-z0-9]{4}$/);
  const nameless = (await run("create_proposal", { name: "Di Lowe", proposal: words() })).data!.id;
  assert.match(nameless, /^for-you-[a-z0-9]{8}$/, "no business: the address stays unguessable");
});

test("delete_proposal removes one that has not been sent, and refuses one that has", async () => {
  const draft = (await run("create_proposal", { name: "Eve Hart", company: "Hart Co", proposal: words() })).data!.id as string;
  const sent = (await run("create_proposal", { name: "Flo Hart", company: "Hart Co", proposal: words() })).data!.id as string;
  await save({ ...(await load(sent))!, sentAt: new Date().toISOString() });
  const refused = await run("delete_proposal", { id: sent });
  assert.equal(refused.isError, true);
  assert.match(refused.text, /was sent to Flo Hart/);
  assert.ok(await load(sent), "a sent proposal is still there");
  const gone = await run("delete_proposal", { id: draft });
  assert.equal(gone.isError, undefined, gone.text);
  assert.equal(await load(draft), null);
  assert.equal((await proposalPage(new Request("http://localhost/"), page(draft))).status, 404);
  assert.match((await run("delete_proposal", { id: draft })).text, /^id: no proposal has the id/);
});

test("a test send goes to Don, not the prospect, and does not mark the proposal as sent", async () => {
  const id = (await run("create_proposal", { name: "Gil Moss", company: "Moss Co", proposal: words() })).data!.id as string;
  const rec = (await load(id))!;
  const post = (body: unknown, cookie = `${COOKIE}=${cookieValue()}`) =>
    sendPage(new Request(`http://localhost/api/before/records/${id}/send`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) }), page(id));
  const note = { subject: "What we agreed", body: `Hi Gil,\n\n${urlFor(rec)}\n\nDon` };
  assert.equal((await post({ ...note, test: true }, "")).status, 401);
  assert.equal((await post({ subject: "x", body: "no link", test: true })).status, 400, "a test is held to the same rules as the real thing");
  const sent = await post({ ...note, test: true });
  assert.equal(sent.status, 200, "there is no address for Gil yet, and a test does not need one");
  assert.deepEqual(await sent.json(), { ok: true, test: true, to: "don@gainwright.ai" });
  assert.equal((await load(id))!.sentAt, "");
  assert.equal((await post(note)).status, 400, "the real send still needs their address");
});

test("the admin has a section for proposals and one for before-our-call pages", async () => {
  const proposals = await (await proposalsAdmin()).text();
  const before = await (await beforeAdmin()).text();
  assert.ok(proposals.includes('<body data-kind="proposal">') && proposals.includes("<title>Proposals · Gainwright</title>"));
  assert.ok(proposals.includes('<a href="/proposals/admin" aria-current="page">Proposals</a>'));
  assert.ok(before.includes('<body data-kind="before">') && before.includes("<title>Before our call · Gainwright</title>"));
  assert.ok(before.includes('<a href="/before/admin" aria-current="page">Before our call</a><a href="/proposals/admin">Proposals</a>'));
});
