// The HTML for one showcase. One <section> per screen; public/showcase/show.js shows them one at a
// time and runs the demos. What the AI is told (`material`, `fallback`) is never put on the page.
import type { Boardroom, Chat, Findings, HealthCheck, Outro, Screen, Showcase, Table3d, Theme } from "./store";

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// Colours are checked as hex when a content file is saved, so they are safe inside a style attribute.
const vars = (t: Theme) => `--paper:${t.paper};--ink:${t.ink};--accent:${t.accent}`;
const paras = (body: string[]) => body.map((p) => `<p>${esc(p)}</p>`).join("");

const findings = (s: Findings) => `<ol class="finds">${s.items.map((f) => `<li><span class="where">${esc(f.where)}</span><div class="pair"><div class="now"><b>Now</b><p>${esc(f.now)}</p></div><div class="better"><b>Better</b><p>${esc(f.better)}</p></div></div></li>`).join("")}</ol>`;

// The still picture stands in until the 3D table has drawn, and stays if it cannot.
function tableStill(seats: number): string {
  const dots = Array.from({ length: seats }, (_, i) => {
    const a = (i / seats) * Math.PI * 2 - Math.PI / 2;
    return `<rect x="${(200 + Math.cos(a) * 150 - 14).toFixed(1)}" y="${(130 + Math.sin(a) * 92 - 9).toFixed(1)}" width="28" height="18" rx="5" class="${i === 0 ? "lit" : ""}"/>`;
  }).join("");
  return `<svg class="still" viewBox="0 0 400 260" aria-hidden="true"><ellipse cx="200" cy="130" rx="112" ry="56"/>${dots}</svg>`;
}
const table = (s: Table3d) => `<div class="tablewrap"><div class="table3d" data-seats="${s.seats}">${tableStill(s.seats)}</div><div class="stages" role="tablist">${s.stages.map((g, i) => `<button type="button" role="tab" class="stage${i === 0 ? " on" : ""}" data-stage="${i}" aria-selected="${i === 0}"><span class="lab">${esc(g.label)}</span><span class="ttl">${esc(g.title)}</span><span class="txt">${esc(g.text)}</span></button>`).join("")}</div></div>`;

const reply = `<div class="reply" aria-live="polite" hidden></div>`;
const boardroom = (s: Boardroom) => `<div class="demo" data-demo="boardroom"><div class="card scenario"><b>The situation</b><p>${esc(s.scenario)}</p></div><label class="field"><span>${esc(s.ask)}</span><textarea rows="4" maxlength="1200" placeholder="Two or three sentences is plenty."></textarea></label><button type="button" class="btn go">Put it to the chair</button>${reply}</div>`;

const health = (s: HealthCheck) => `<form class="demo" data-demo="healthcheck">${s.questions.map((q, i) => `<fieldset><legend>${i + 1}. ${esc(q.q)}</legend>${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join("")}</fieldset>`).join("")}<button type="submit" class="btn go">Get my readout</button>${reply}</form>`;

const chat = (s: Chat) => `<div class="demo" data-demo="chat" data-brand="${esc(s.site)}" data-wa="${s.whatsapp}"><div class="msgs" aria-live="polite"></div><div class="starters">${s.starters.map((q) => `<button type="button" class="chip">${esc(q)}</button>`).join("")}</div><form class="ask"><input type="text" maxlength="500" placeholder="Ask a question" aria-label="Your question"><button type="submit" class="btn go">Send</button></form><a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${s.whatsapp}?text=${encodeURIComponent(`Hi, I have a question after visiting the ${s.site} website.`)}">${esc(s.handover)}</a><p class="small">This is an AI assistant answering from the website's own pages. It does not quote fees or make commitments.</p></div>`;

const outro = (s: Outro) => `<p><a class="btn" href="${esc(s.cta.url)}">${esc(s.cta.label)}</a></p>`;

function inner(s: Screen): string {
  switch (s.kind) {
    case "findings":
      return findings(s);
    case "table3d":
      return table(s);
    case "boardroom":
      return boardroom(s);
    case "healthcheck":
      return health(s);
    case "chat":
      return chat(s);
    case "outro":
      return outro(s);
    default:
      return "";
  }
}

export function renderShowcase(sc: Showcase): string {
  const screens = sc.screens.map((s, i) => `<section class="screen k-${s.kind}${i === 0 ? " on" : ""}" data-kind="${s.kind}" style="${vars(s.theme || sc.brand)}" aria-label="${esc(s.title)}"><div class="inner">${s.eyebrow ? `<div class="eyebrow">${esc(s.eyebrow)}</div>` : ""}<h1>${esc(s.title)}</h1><div class="lede">${paras(s.body)}</div>${inner(s)}</div></section>`).join("");
  const has3d = sc.screens.some((s) => s.kind === "table3d");
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(sc.title)} · Gainwright</title>
<link rel="icon" href="/icon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap">
<link rel="stylesheet" href="/showcase/show.css">
</head>
<body data-id="${esc(sc.id)}" style="${vars(sc.screens[0]?.theme || sc.brand)}">
<header class="bar"><span class="who">${esc(sc.title)}</span><span class="count" aria-live="polite"></span><span class="from">${esc(sc.from)}</span></header>
<main>${screens}</main>
<footer class="nav"><button type="button" class="btn ghost" id="back">Back</button><div class="dots" aria-hidden="true">${sc.screens.map(() => "<i></i>").join("")}</div><button type="button" class="btn" id="next">Next</button></footer>
${has3d ? `<script src="/showcase/vendor/three.min.js" defer></script><script src="/showcase/table.js" defer></script>` : ""}
<script src="/showcase/show.js" defer></script>
</body>
</html>`;
}
