// The "Before our call" page: nine slides sent to someone ahead of their 20 minute call, written
// around their own answers. Served as a page of its own, outside the site layout.
import type { Rec } from "./store";

export const SITE = process.env.SITE_URL || "https://gainwright.ai";
export const WHATSAPP = "https://wa.me/447788611448?text=Hi%20Don";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** The call as words: "Tuesday", "Tuesday 1 December", "10:30". Null when no call is booked. */
export function callWords(callAt: string): { day: string; date: string; time: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(callAt);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const when = new Date(Date.UTC(y, mo - 1, d));
  if (when.getUTCMonth() !== mo - 1 || when.getUTCDate() !== d) return null;
  const day = DAYS[when.getUTCDay()];
  return { day, date: `${day} ${d} ${MONTHS[mo - 1]}`, time: `${m[4]}:${m[5]}` };
}

export const mark = (dark: boolean) => {
  const a = dark ? "#fff" : "#1d2124", b = dark ? "#7cd0ff" : "#1f4fd1";
  return `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="8" width="48" height="12" fill="${a}"/><rect x="8" y="8" width="12" height="48" fill="${a}"/><rect x="8" y="44" width="48" height="12" fill="${a}"/><rect x="30" y="30" width="26" height="12" fill="${b}"/><rect x="44" y="30" width="12" height="26" fill="${b}"/></svg>`;
};

export type Slide = { cls: string; dark?: boolean; label: string; body: string };

/** Three clients in their own words. The same slide on every page we send. */
export function wordsSlide(): Slide {
  const img = (name: string) => `/before/img/${name}`;
  return {
    cls: "s-words", label: "In their words",
    body: `
  <div class="pad">
    <h2>In their <span class="ac">words.</span></h2>
    <div class="grid">
      <div class="q"><p>"I've been able to put someone with little planning or IT experience into a role I would otherwise pay £50,000 to £60,000 a year for. Once it's complete, it will save us about two full-time roles, around 80 hours a week. People aren't designed for data input. They're designed to talk, to connect and to create, and this gives my team more time for that."</p><div class="who"><img src="${img("simon.jpg")}" alt="" loading="lazy"><span><b>Simon Roberts</b>Vogue Worktops Ltd</span></div></div>
      <div class="q"><p>"Every proposal would take me at least a day to create. I told Don what I needed and he made it happen. 30 minutes with Don and I'm running commands that deliver everything I need. I've sent out £50,000 in proposals in just 2 weeks. He'll save you time, and he'll make you more money."</p><div class="who"><img src="${img("charlie.jpg")}" alt="" loading="lazy"><span><b>Charlie Tillett</b>Tillett Film</span></div></div>
      <div class="q"><p>"The biggest benefit is knowing that the application has been configured correctly, with security properly considered, and that I have a reliable foundation to continue developing it. For me, that peace of mind is far more valuable than simply saving time."</p><div class="who"><img src="${img("luke.jpg")}" alt="" loading="lazy"><span><b>Luke Heaver</b>Exact Architectural Glazing</span></div></div>
    </div>
    <p class="more">Full versions of each, and more, at gainwright.ai.</p>
  </div>`,
  };
}

/** The page around the slides: the head, the video overlay and the controls. `head.title` is already escaped. */
export function shell(rec: Rec, slides: Slide[], head: { tab: string; title: string; description: string }): string {
  const hasVideo = rec.video === "ready";
  const n = slides.length, two = (x: number) => String(x).padStart(2, "0");
  const sections = slides.map((s, i) => `
<section class="slide${s.dark ? " dark" : ""} ${s.cls}${i === 0 ? " on" : ""}" data-n="${two(i + 1)}">
  <div class="tb">${mark(!!s.dark)}<span class="mono"><b>Gainwright</b> · ${esc(s.label)}</span></div>
  <span class="pn mono">${two(i + 1)} / ${two(n)}</span>${s.body}
</section>`).join("\n");

  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>Gainwright · ${esc(head.tab)}</title>
<meta property="og:title" content="${head.title}">
<meta property="og:description" content="${esc(head.description)}">
<meta property="og:image" content="${SITE}/opengraph-image.png">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/before/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/before/deck.css?v=7">
</head>
<body>
<div id="stage-wrap">
<div id="stage">
${sections}

</div>
</div>

<div id="vo" aria-hidden="true">
  <div class="box">
    <div class="x" id="voclose"><span>Close</span><i>×</i></div>${hasVideo ? `
    <video id="donv" src="/for/${rec.id}/video?v=${rec.videoV}" playsinline controls preload="metadata"></video>` : ""}
  </div>
</div>

<div id="nav" aria-label="Slide navigation">
  <button id="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg></button>
  <button id="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button>
</div>
<div id="prog"></div>
<div id="hint">Tap or press the arrow key to continue <i>→</i></div>
<script src="/before/deck.js?v=1"></script>
</body>
</html>
`;
}


export function renderDeck(rec: Rec): string {
  const first = esc(rec.first || "there"), company = esc(rec.company || "your business");
  const call = callWords(rec.callAt);
  const day = call ? call.day : "";
  const hasVideo = rec.video === "ready";
  const img = (name: string) => `/before/img/${name}`;

  const told = [["The business", esc(rec.business)], ["Never again", rec.never ? `<b>${esc(rec.never)}</b>` : ""], ["Hours a week", esc(rec.hours)], ["Runs on", esc(rec.systems)], ["Tried so far", esc(rec.tried)]].filter((r) => r[1]);

  const slides: Slide[] = [];

  slides.push({
    cls: `s-cover photo${hasVideo ? "" : " novideo"}`, dark: true, label: "Before our call",
    body: `
  <div class="bg"><img class="film" src="${img("cover.webp")}" alt=""><div class="shade"></div></div>
  <div class="copy">
    <div class="mono">For ${first}${rec.company ? ` at ${company}` : ""}</div>
    <h1>${rec.first ? `${first}, a` : "A"} short note before ${call ? `${day}` : "we speak"}</h1>
    <p class="sub">${hasVideo ? "A minute from Don, then a short read" : "A short read"} on who we are and what we will bring, so that when we speak the twenty minutes go on ${company} and not on us.</p>
  </div>${hasVideo ? `
  <div class="msg" id="donmsg" role="button" tabindex="0" aria-label="Play Don's video message">
    <img class="poster" src="${img("don-poster.jpg")}" alt="">
    <div class="tint"></div>
    <div class="chip"><i></i>Video message</div>
    <div class="len">About a minute</div>
    <div class="play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg></div>
    <div class="cap"><b>Don recorded this for you${rec.first ? `, ${first}` : ""}.</b><span>He has been through your answers already, so ${call ? day : "the call"} goes on ${company} and nothing else.</span><span class="go">Play it now<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
  </div>` : ""}`,
  });

  // "What you told us" only appears when there are answers to play back.
  if (told.length) slides.push({
    cls: "s-told-slide", label: "What you told us",
    body: `
  <div class="pad">
    <h2>What you told us, and what we will <span class="ac">bring.</span></h2>
    <div class="two">
      <div class="told">
        ${told.map((r) => `<div class="row"><span class="k">${r[0]}</span><span>${r[1]}</span></div>`).join("\n        ")}
      </div>
      <div class="bring">
        <div class="mono">${call ? `On ${day} we will come with` : "On the call we will come with"}</div>
        <ul>
          <li><i>01</i><span>${rec.bringJob ? `How we would take <b>${esc(rec.bringJob)}</b> off your desk, built into ${esc(rec.bringWhere || "the systems you already run")}, and roughly what it would return.` : "What we would fit first in a business like yours, and roughly what it would return."}<small>Revenue first, hours second. Most owners are surprised which is bigger.</small></span></li>
          <li><i>02</i><span>Two other jobs we would expect to find in a business like yours, so you can tell us if we are wrong.</span></li>
          <li><i>03</i><span>A straight answer on whether it is worth going further.<small>If we cannot find at least ten hours a month worth saving, we say so, and that is the end of it.</small></span></li>
        </ul>
      </div>
    </div>
  </div>`,
  });

  slides.push({
    cls: "s-who", dark: true, label: "Who we are",
    body: `
  <div class="pic"><img src="${img("s3.jpg")}" alt="" loading="lazy"></div>
  <div class="pad">
    <h2>Not consultants. <span class="ac">Wrights.</span></h2>
    <p class="lead" style="margin-top:22px;color:#dfe8ff">Two years ago AI answered questions. Now, built into your accounts, your inbox and your CRM, it does the job. Most firms bought a subscription and handed it to the staff. Very few have had it fitted to the way they already work.</p>
    <div class="defs">
      <div><b>A consultant</b><span>tells you what the ship needs.</span></div>
      <div><b>An agency</b><span>builds a boat and leaves.</span></div>
      <div><b>A wright</b><span>fits the thing into the structure you already have, and stays until it holds.</span></div>
    </div>
  </div>`,
  });

  slides.push({
    cls: "s-why", label: "Why we exist",
    body: `
  <div class="pic"><img src="${img("s4.jpg")}" alt="" loading="lazy"></div>
  <div class="pad">
    <h2>Why we <span class="ac">exist.</span></h2>
    <div class="blk">
      <div class="mono">Vision</div>
      <p>Every established business run as well as the best-funded one.</p>
    </div>
    <div class="rule"></div>
    <div class="blk m">
      <div class="mono">Mission</div>
      <p>We fit AI into businesses that already work, so the people in them spend their time on the work that pays: customers, relationships, growth.</p>
    </div>
    <div class="rule"></div>
    <p class="body">A wright is a maker. A wheelwright made wheels, a shipwright made ships, a millwright fitted the wheels and gears into a mill that was already standing. We are the last one, for software.</p>
  </div>`,
  });

  const speaksTo = rec.withLee ? `You speak to Don and Lee ${call ? `on ${day}` : "on the call"}.` : `He is who you speak to ${call ? `on ${day}` : "on the call"}.`;
  slides.push({
    cls: "s-people", label: "The people",
    body: `
  <div class="pad">
    <h2>Built by engineers. Backed by <span class="ac">operators.</span></h2>
    <div class="cols">
      <div class="story">
        <p>For most of our working lives, a founder who wanted to grow had one route: hire. More people to quote, chase, reconcile, report, schedule. Growth meant headcount, and headcount meant the owner managing a business instead of running one. The firms with money got there first because they could afford the team.</p>
        <p>That is what has changed. A business of twelve with the right tools fitted can now do what used to take thirty, and the owner gets the hours back for customers and the next sale. We started Gainwright because we have been on both sides of it: Don and Ivan building the software, Lee and Pete running and coaching the businesses that needed it.</p>
        <p>What we care about is simple. Owners who built something real should not be held back by the size of their team.</p>
      </div>
      <div class="team">
        <div class="big"><img src="${img("don.jpg")}" alt="Don Demetrius" loading="lazy"><div class="t"><b>Don Demetrius</b><em>Founder and lead engineer</em><span>Sixteen years as a software engineer, including as a lead engineer, across games, fintech, e-commerce and blockchain. Don runs every Gain Audit and builds what comes out of it. ${speaksTo}</span><span class="pas">AI is his passion, not his job title. He was in it before it was a headline, and every new model and tool that comes out, he has tried by the end of the week, for the fun of it.</span></div></div>
        <div class="big"><img src="${img("ivan.jpg")}" alt="Ivan Sesar" loading="lazy"><div class="t"><b>Ivan Sesar</b><em>Full-stack engineer</em><span>Five years and more building web applications across fintech, cybersecurity and business software, from the screen people use to the cloud behind it. Don and Ivan have built together before.</span><span class="pas">Happiest when something that used to need three people and a spreadsheet quietly runs on its own, and nobody has to think about it again.</span></div></div>
        <div class="small">
          <div class="lbl mono">Advisory panel</div>
          <div class="sm"><img src="${img("lee.jpg")}" alt="Lee Liasi" loading="lazy"><div><b>Lee Liasi</b><span>Operator. Two decades at the top of one of London's fastest-growing companies; 150 businesses scaled. Loves levelling a company up, and believes AI finally gives a twelve-person firm the same footing as a two-hundred-person one.</span></div></div>
          <div class="sm"><img src="${img("pete.jpg")}" alt="Pete Taylor" loading="lazy"><div><b>Pete Taylor</b><span>Founder coach. Built and sold a seven-figure business; has coached more than a hundred chief executives. Spends his time getting founders to think in tens, not tenths, and then building the business that can carry it.</span></div></div>
        </div>
      </div>
    </div>
  </div>`,
  });

  // The promises on this slide follow the website: the order of the offer, the Wright Day fee coming off an audit, and free fixes for ninety days.
  slides.push({
    cls: "s-steps-slide", label: "How it works",
    body: `
  <div class="pad">
    <h2>Three steps. <span class="ac">No surprises.</span></h2>
    <div class="steps">
      <div class="st">
        <div class="n"><span>Step one${call ? ` · ${day}` : ""}</span><i>Free</i></div>
        <h3>The twenty minute call</h3>
        <p>You tell us what eats the week and what the business is trying to grow. We tell you what we would fit first, roughly what it would return, and whether it is worth going further.</p>
        <div class="out"><b>You leave with:</b> a rough figure for what the work is costing you each year, and a straight answer on whether it is worth going any further.</div>
      </div>
      <div class="st">
        <div class="n"><span>Step two</span><i>Fixed fee</i></div>
        <h3>The Wright Day or the Gain Audit</h3>
        <p>For a small team, one day with us, and Claude is set up by the end of it. For a bigger business, the audit: time inside your systems, with your people. We look at where revenue is being left behind as closely as where the hours go: quotes not chased, leads answered late, customers not heard from, prices not reviewed.</p>
        <div class="out"><b>The audit gives you:</b> a report. Each job, what it returns, what it costs as one fixed price, in order. Had a Wright Day in the last 30 days? What you paid comes off the audit.</div>
      </div>
      <div class="st hi">
        <div class="n"><span>Step three</span><i>Fixed price per job</i></div>
        <h3>Built in</h3>
        <p>We build it into what you already run. Your accounts, your inbox, your CRM, the spreadsheet everyone secretly relies on. Nothing replaced, nothing ripped out. Your people trained. If anything we built breaks in the first ninety days, we fix it for free.</p>
        <div class="out"><b>You own it.</b> We teach your team to run it and change it, so you don't have to rely on us.</div>
      </div>
    </div>
  </div>`,
  });

  slides.push({
    cls: "s-built", label: "Built already",
    body: `
  <div class="pic"><img src="${img("s7.jpg")}" alt="" loading="lazy"></div>
  <div class="pad">
    <h2>Fitted, not <span class="ac">bolted on.</span></h2>
    <p class="lead" style="max-width:760px;margin-top:16px">Nothing here is a chatbot in the corner of a website. Each one sits inside a system the business already uses and does a job someone used to do by hand.</p>
    <ul>
      <li><span><b>Scheduling, billing and CRM, built to order</b>Job planning that feeds the billing. On track to save about two full-time roles, around eighty hours a week.</span><span class="for">Vogue Worktops · installation business</span></li>
      <li><span><b>A proposal written for every founder he speaks to</b>A Claude skill that turns a day's work into thirty minutes. Fifty thousand pounds of proposals out in two weeks.</span><span class="for">Tillett Film · brand films</span></li>
      <li><span><b>His own business system, audited and deployed</b>Configured properly, security considered, a foundation he can keep building on himself.</span><span class="for">Exact Architectural Glazing</span></li>
      <li><span><b>Emails into jobs, and credit control that never forgets</b>The shared inbox turned into tasks with an owner and a date; overdue invoices chased in your tone, with a note on who to ring yourself.</span><span class="for">Two examples of what we fit</span></li>
    </ul>
  </div>`,
  });

  slides.push(wordsSlide());

  const name = rec.first ? `, ${first}` : "";
  const cal = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;
  const change = rec.rescheduleUrl || "mailto:hello@gainwright.ai?subject=Change%20the%20time%20of%20our%20call";
  slides.push({
    cls: "s-call photo", dark: true, label: call ? day : "The call",
    body: `
  <div class="bg"><img src="${img("s9.jpg")}" alt="" loading="lazy"><div class="shade"></div></div>
  <div class="pad">
    <h2>${call ? `See you on ${day}${name}. Bring the ${day} you would most like to <span class="ac">never have again.</span>` : `Pick a time${name}. Bring the week you would most like to <span class="ac">never have again.</span>`}</h2>
    <span class="when">${call ? `${call.date} · ${call.time} · video call · twenty minutes` : "Free · video call · twenty minutes"}</span>
    <p class="lead" style="color:#dfe8ff;max-width:900px;margin:30px 0 40px">No deck on the call and nothing to prepare. Twenty minutes on ${company}, what we would fit first, and a straight answer on whether to go further.</p>
    <div class="btns">
      <a class="btn p" href="${WHATSAPP}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z"/></svg>Message Don on WhatsApp</a>
      ${call ? `<a class="btn" href="${esc(change)}" target="_blank" rel="noopener">${cal}Change the time</a>` : `<a class="btn" href="${SITE}/book" target="_blank" rel="noopener">${cal}Pick a time</a>`}
    </div>
    <p class="small">gainwright.ai · hello@gainwright.ai</p>
  </div>`,
  });

  const title = `${rec.first ? `${first}, a` : "A"} short note before ${call ? day : "we speak"}`;
  return shell(rec, slides, { tab: "Before our call", title, description: "Who we are, and what we will bring to the call." });
}

/** The note that goes out with the link. Plain text, from Don. */
export function defaultMessage(rec: Rec): { subject: string; body: string } {
  const call = callWords(rec.callAt);
  const link = `${SITE}/for/${rec.id}`;
  const video = rec.video === "ready";
  return {
    subject: call ? `Before our call on ${call.day}` : "Before we speak",
    body: [
      `Hi ${rec.first || "there"},`,
      "",
      call ? `Thanks for booking in. I have been through your answers and put a short page together for you ahead of ${call.day}:` : "I have put a short page together for you:",
      "",
      link,
      "",
      `${video ? "There is a minute from me at the start, then who" : "It covers who"} we are and what ${call ? "we will bring to the call" : "a first call with us looks like"}. It takes about three minutes.`,
      "",
      call ? `See you on ${call.day} at ${call.time}${rec.withLee ? ". Lee will be joining us" : ""}.` : "If it looks useful, there is a link at the end to pick a time.",
      "",
      "Don",
      "",
      "Don Demetrius",
      "Gainwright",
      "gainwright.ai",
    ].join("\n"),
  };
}
