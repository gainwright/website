// The proposal: the page sent after a call, setting down what was agreed on it. Same deck as the
// "Before our call" page, with its own slides. The words come from the record's `proposal`, which
// Claude fills in from the call's transcript (see the README) and Don checks in the editor.
import { callWords, esc, shell, SITE, WHATSAPP, wordsSlide, type Slide } from "./deck";
import { londonDay, type Rec } from "./store";

const img = (name: string) => `/before/img/${name}`;
const COUNT = ["", "", "Two", "Three"];
const PARTS = ["Part one", "Part two", "Part three"];

export const proposalUrl = (rec: Rec) => `${SITE}/proposal/${rec.id}`;

export function renderProposal(rec: Rec): string {
  const p = rec.proposal!;
  const first = esc(rec.first || "there"), company = esc(rec.company);
  const call = callWords(`${p.callOn}T00:00`);
  const hasVideo = rec.video === "ready";
  const name = rec.first ? `, ${first}` : "";
  const slides: Slide[] = [];

  slides.push({
    cls: `s-cover s-pcover photo${hasVideo ? "" : " novideo"}`, dark: true, label: "Proposal",
    body: `
  <div class="bg">${rec.cover === "ready"
    ? `<video class="film" src="/for/${rec.id}/cover?v=${rec.coverV}" poster="/for/${rec.id}/poster?v=${rec.coverV}" autoplay muted loop playsinline preload="auto" aria-hidden="true"></video>`
    : `<img class="film" src="${img("proposal-cover.jpg")}" alt="">`}<div class="shade"></div></div>
  <div class="copy">${rec.company && rec.cover !== "ready" ? `
    <div class="pair"><b>Gainwright</b><i>×</i><b>${company}</b></div>` : ""}
    <div class="mono">For ${first}${rec.company ? ` at ${company}` : ""}</div>
    <h1>${rec.first ? `${first}, here` : "Here"} is what we agreed.</h1>
    <p class="sub">${hasVideo ? "A minute from Don, then a short read" : "A short read"}: what you told us${call ? ` on ${call.day}` : " on the call"}, what we agreed, what it costs and what happens next.</p>
  </div>${hasVideo ? `
  <div class="msg" id="donmsg" role="button" tabindex="0" aria-label="Play Don's video message">
    <img class="poster" src="${img("don-poster.jpg")}" alt="">
    <div class="tint"></div>
    <div class="chip"><i></i>Video message</div>
    <div class="len">About a minute</div>
    <div class="play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg></div>
    <div class="cap"><b>Don recorded this for you${name}.</b><span>What we agreed${call ? ` on ${call.day}` : ""}, in his own words, before you read it.</span><span class="go">Play it now<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
  </div>` : ""}`,
  });

  slides.push({
    cls: "s-told-slide", label: "What you told us",
    body: `
  <div class="pad">
    <h2>What you told us, and what this is <span class="ac">for.</span></h2>
    <div class="two">
      <div class="told${p.heard.length > 4 ? " tight" : ""}">
        ${p.heard.map((r) => `<div class="row"><span class="k">${esc(r.k)}</span><span>${esc(r.v)}</span></div>`).join("\n        ")}
      </div>
      <div class="bring">
        <div class="mono">So this is for</div>
        <ul>
          ${p.aims.map((a, i) => `<li><i>0${i + 1}</i><span>${esc(a)}</span></li>`).join("\n          ")}
        </ul>
      </div>
    </div>
  </div>`,
  });

  slides.push({
    cls: "s-steps-slide s-offer", label: "What we agreed",
    body: `
  <div class="pad">
    <h2>${esc(p.offer.name)}.${p.offer.line ? ` <span class="ac">${esc(p.offer.line)}</span>` : ""}</h2>${p.offer.how ? `
    <p class="lead how">${esc(p.offer.how)}</p>` : ""}
    <div class="steps n${p.offer.parts.length}">
      ${p.offer.parts.map((part, i, all) => `<div class="st${i === all.length - 1 && all.length > 1 ? " hi" : ""}">
        <div class="n"><span>${all.length > 1 ? PARTS[i] : "The work"}</span></div>
        <h3>${esc(part.title)}</h3>
        <p>${esc(part.body)}</p>${part.out ? `
        <div class="out"><b>You leave with:</b> ${esc(part.out)}</div>` : ""}
      </div>`).join("\n      ")}
    </div>
  </div>`,
  });

  // Their choice of how to take the same work. Left off when there is only one way.
  const ways = p.ways ?? [];
  if (ways.length) slides.push({
    cls: "s-steps-slide s-offer s-ways", label: "How you take it",
    body: `
  <div class="pad">
    <h2>${COUNT[ways.length]} ways to <span class="ac">take it.</span></h2>
    <p class="lead how">The same work and the same price either way. Pick the one that suits how you learn.</p>
    <div class="steps n${ways.length}">
      ${ways.map((w, i) => `<div class="st">
        <div class="n"><span>Option ${i + 1}</span></div>
        <h3>${esc(w.name)}</h3>
        <p>${esc(w.body)}</p>${w.bookUrl ? `
        <a class="btn p" href="${esc(w.bookUrl)}" target="_blank" rel="noopener">${esc(w.cta || "Pick your date")}</a>` : ""}
      </div>`).join("\n      ")}
    </div>
  </div>`,
  });

  slides.push({
    cls: "s-price", dark: true, label: "What it costs",
    body: `
  <div class="pad">
    <h2>What it <span class="ac">costs.</span></h2>
    <div class="two">
      <div class="fig">
        <div class="amt">${esc(p.price.amount)}${p.price.was ? `<s>${esc(p.price.was)}</s>` : ""}</div>${p.price.unit ? `
        <div class="unit">${esc(p.price.unit)}</div>` : ""}${p.price.note ? `
        <p class="note">${esc(p.price.note)}</p>` : ""}${p.price.guarantee ? `
        <div class="guar"><b>Guarantee</b>${esc(p.price.guarantee)}</div>` : ""}
      </div>
      <div class="terms">${p.price.inReturn.length ? `
        <div class="mono">In return</div>
        <ul>
          ${p.price.inReturn.map((t, i) => `<li><i>0${i + 1}</i><span>${esc(t)}</span></li>`).join("\n          ")}
        </ul>` : ""}${p.offer.when ? `
        <div class="mono when">When</div>
        <p class="lead">${esc(p.offer.when)}</p>` : ""}
      </div>
    </div>
  </div>`,
  });

  // Left off when there is nothing to say about afterwards.
  if (p.later.length) slides.push({
    cls: "s-built", label: "What could come after",
    body: `
  <div class="pic"><img src="${img("proposal-after.jpg")}" alt="" loading="lazy"></div>
  <div class="pad">
    <h2>What could come <span class="ac">after.</span></h2>
    <p class="lead" style="max-width:760px;margin-top:16px">None of this is agreed and none of it is in the price. It is here so you can see where it could go.</p>
    <ul>
      ${p.later.map((l) => `<li><span><b>${esc(l.title)}</b>${esc(l.body)}</span><span class="for">${esc(l.tag)}</span></li>`).join("\n      ")}
    </ul>
  </div>`,
  });

  slides.push(wordsSlide());

  // They have already said yes on the call, so the page ends on doing the next thing: picking the date
  // when there is a calendar to pick it from, otherwise a message to Don.
  const icon = {
    cal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14"/><path d="M3 7l9 6 9-6"/></svg>`,
  };
  const whatsapp = (main: boolean) => `<a class="btn${main ? " p" : ""}" href="${WHATSAPP}" target="_blank" rel="noopener">${icon.chat}Message Don on WhatsApp</a>`;
  const booking = ways.filter((w) => w.bookUrl);
  const buttons = booking.length
    ? `${booking.map((w, i) => `<a class="btn${i ? "" : " p"}" href="${esc(w.bookUrl)}" target="_blank" rel="noopener">${icon.cal}${esc(w.cta || "Pick your date")}</a>`).join("\n      ")}
      ${whatsapp(false)}`
    : p.bookUrl
    ? `<a class="btn p" href="${esc(p.bookUrl)}" target="_blank" rel="noopener">${icon.cal}Pick your date</a>
      ${whatsapp(false)}`
    : `${whatsapp(true)}
      <a class="btn" href="mailto:don@gainwright.ai?subject=${encodeURIComponent("The proposal")}" target="_blank" rel="noopener">${icon.mail}Email Don</a>`;
  slides.push({
    cls: "s-call s-next photo", dark: true, label: "What happens next",
    body: `
  <div class="bg"><img src="${img("proposal-next.jpg")}" alt="" loading="lazy"><div class="shade"></div></div>
  <div class="pad">
    <h2>What happens <span class="ac">next${name}.</span></h2>
    <div class="plan n${p.next.length}">
      ${p.next.map((n, i) => `<div><b>0${i + 1} · ${esc(n.who)}</b>${esc(n.text)}</div>`).join("\n      ")}
    </div>
    <div class="btns">
      ${buttons}
    </div>
    <p class="small">gainwright.ai · hello@gainwright.ai</p>
  </div>`,
  });

  const title = `${rec.first ? `${first}, here` : "Here"} is what we agreed`;
  return shell(rec, slides, { tab: "Proposal", title, description: "What we agreed on the call, what it costs and what happens next." });
}

/** The note that goes out with the proposal's link. Plain text, from Don. */
export function proposalMessage(rec: Rec, today = londonDay()): { subject: string; body: string } {
  const call = callWords(`${rec.proposal?.callOn || ""}T00:00`);
  // Sent on the day of the call, "on Monday" reads oddly: say today and earlier instead.
  const sameDay = !!call && rec.proposal?.callOn === today;
  const video = rec.video === "ready";
  return {
    subject: sameDay ? "What we agreed today" : call ? `What we agreed on ${call.day}` : "What we agreed",
    body: [
      `Hi ${rec.first || "there"},`,
      "",
      `Good to speak${sameDay ? " earlier" : call ? ` on ${call.day}` : ""}. As promised, I have put what we agreed on one page:`,
      "",
      proposalUrl(rec),
      "",
      `${video ? "There is a minute from me at the start, then it" : "It"} covers what we agreed, what it costs and what happens next. It takes about three minutes.`,
      "",
      "If anything on it is not how you remember it, tell me and I will put it right.",
      "",
      "Don",
      "",
      "Don Demetrius",
      "Gainwright",
      "gainwright.ai",
    ].join("\n"),
  };
}
