// The HTML for one showcase. One <section> per screen; public/showcase/show.js shows them one at a
// time and runs the demos. What the AI is told (`material`, `fallback`) is never put on the page.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Boardroom, Cards, Chat, Findings, HealthCheck, Outro, Scheme3d, Screen, Showcase, Table3d, Theme } from "./store";

// Browsers may keep the page's stylesheet and scripts for hours. Their addresses carry a version made
// from their contents, so a new deploy is seen at once. If the files cannot be read, the time the
// server started is used, which still changes with every deploy.
const FILES = ["show.css", "show.js", "table.js", "scheme.js"];
let version = "";
function assetVersion(): string {
  if (version) return version;
  const hash = createHash("sha256");
  try {
    for (const f of FILES) hash.update(readFileSync(path.join(process.cwd(), "public", "showcase", f)));
  } catch {
    hash.update(String(Date.now()));
  }
  return (version = hash.digest("hex").slice(0, 10));
}

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
// Colours are checked as hex when a content file is saved, so they are safe inside a style attribute.
const vars = (t: Theme) => `--paper:${t.paper};--ink:${t.ink};--accent:${t.accent}`;
const paras = (body: string[]) => body.map((p) => `<p>${esc(p)}</p>`).join("");

/** Where a showcase is read. */
export const showUrl = (id: string) => `${(process.env.SITE_URL || "https://gainwright.ai").replace(/\/+$/, "")}/show/${id}`;

const cards = (s: Cards) => `<div class="cards">${s.items.map((c) => `<article><span class="lab">${esc(c.label)}</span><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p></article>`).join("")}</div>`;

const findings = (s: Findings) => `<ol class="finds">${s.items.map((f) => `<li><span class="where">${esc(f.where)}</span><div class="pair"><div class="now"><b>Now</b><p>${esc(f.now)}</p></div><div class="better"><b>Better</b><p>${esc(f.better)}</p></div></div></li>`).join("")}</ol>`;

// The still picture stands in until the 3D table has drawn, and stays if it cannot.
function tableStill(seats: number): string {
  const dots = Array.from({ length: seats }, (_, i) => {
    const a = (i / seats) * Math.PI * 2 - Math.PI / 2;
    return `<rect x="${(200 + Math.cos(a) * 150 - 14).toFixed(1)}" y="${(130 + Math.sin(a) * 92 - 9).toFixed(1)}" width="28" height="18" rx="5" class="${i === 0 ? "lit" : ""}"/>`;
  }).join("");
  return `<svg class="still" viewBox="0 0 400 260" aria-hidden="true"><ellipse cx="200" cy="130" rx="112" ry="56"/>${dots}</svg>`;
}
const stageButtons = (stages: { label: string; title: string; text: string; sold?: number }[]) => `<div class="stages" role="tablist">${stages.map((g, i) => `<button type="button" role="tab" class="stage${i === 0 ? " on" : ""}" data-stage="${i}"${g.sold === undefined ? "" : ` data-sold="${g.sold}"`} aria-selected="${i === 0}"><span class="lab">${esc(g.label)}</span><span class="ttl">${esc(g.title)}</span><span class="txt">${esc(g.text)}</span></button>`).join("")}</div>`;

/** Rows and columns for a number of homes. public/showcase/scheme.js lays its homes out the same way. */
export const schemeGrid = (homes: number) => {
  const rows = homes <= 10 ? 2 : homes <= 24 ? 3 : 4;
  return { rows, cols: Math.ceil(homes / rows) };
};
function schemeStill(homes: number): string {
  const { rows, cols } = schemeGrid(homes);
  const w = 400 / (cols + 1), h = 220 / (rows + 0.5);
  const houses = Array.from({ length: homes }, (_, i) => {
    const x = (w * ((i % cols) + 1)).toFixed(1), y = (30 + h * (Math.floor(i / cols) + 0.75)).toFixed(1);
    return `<path data-i="${i}" transform="translate(${x} ${y})" d="M-13 0V-13L0 -25L13 -13V0Z"/>`;
  }).join("");
  return `<svg class="still" viewBox="0 0 400 260" aria-hidden="true">${houses}</svg>`;
}
const scheme = (s: Scheme3d) => `<div class="tablewrap"><div class="model scheme3d" data-homes="${s.homes}">${schemeStill(s.homes)}</div>${stageButtons(s.stages)}</div>`;

const table = (s: Table3d) => `<div class="tablewrap"><div class="model table3d" data-seats="${s.seats}">${tableStill(s.seats)}</div>${stageButtons(s.stages)}</div>`;

const reply = `<div class="reply" aria-live="polite" hidden></div>`;
const boardroom = (s: Boardroom) => `<div class="demo" data-demo="boardroom"><div class="card scenario"><b>The situation</b><p>${esc(s.scenario)}</p></div><label class="field"><span>${esc(s.ask)}</span><textarea rows="4" maxlength="1200" placeholder="Two or three sentences is plenty."></textarea></label><button type="button" class="btn go">Put it to the chair</button>${reply}</div>`;

const health = (s: HealthCheck) => `<form class="demo" data-demo="healthcheck">${s.questions.map((q, i) => `<fieldset><legend>${i + 1}. ${esc(q.q)}</legend>${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join("")}</fieldset>`).join("")}<button type="submit" class="btn go">Get my readout</button>${reply}</form>`;

// A small face for the assistant, so a chat reads as a chatbot at a glance.
const BOT = (cls = "") => `<svg class="bot${cls}" viewBox="0 0 40 40" aria-hidden="true"><line x1="20" y1="3" x2="20" y2="9"/><circle class="tip" cx="20" cy="3.5" r="2.5"/><rect class="head" x="5" y="9" width="30" height="25" rx="9"/><circle class="eye" cx="14.5" cy="20" r="2.6"/><circle class="eye" cx="25.5" cy="20" r="2.6"/><path class="smile" d="M14 26.5q6 4.5 12 0"/></svg>`;
const chat = (s: Chat) => `<div class="demo chatbox" data-demo="chat" data-brand="${esc(s.site)}" data-wa="${s.whatsapp}"><div class="chathead">${BOT()}<div><b>${esc(s.site)} assistant</b><span>AI chatbot · answers from your own website</span></div><i class="live">Online</i></div><div class="msgs" aria-live="polite">${s.greeting ? `<div class="row">${BOT(" sm")}<div class="msg them"><p>${esc(s.greeting)}</p></div></div>` : ""}</div><div class="starters">${s.starters.map((q) => `<button type="button" class="chip">${esc(q)}</button>`).join("")}</div><form class="ask"><input type="text" maxlength="500" placeholder="Type a question" aria-label="Your question"><button type="submit" class="btn go">Send</button></form><a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${s.whatsapp}?text=${encodeURIComponent(`Hi, I have a question after visiting the ${s.site} website.`)}">${esc(s.handover)}</a><p class="small">This is an AI assistant answering from the website's own pages. It does not quote fees or make commitments.</p></div>`;

const outro = (s: Outro) => `<p class="ctas">${s.ctas.map((c, i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(c.url)}"${c.url.startsWith("https://") ? ` target="_blank" rel="noopener"` : ""}>${esc(c.label)}</a>`).join("")}</p>`;

// What the demo is and where it would go, then the demo itself, in a window with the site's address.
function framed(s: Screen): string {
  const spec = s.what || s.where ? `<dl class="spec">${s.what ? `<div><dt>What it is</dt><dd>${esc(s.what)}</dd></div>` : ""}${s.where ? `<div><dt>Where it goes</dt><dd>${esc(s.where)}</dd></div>` : ""}</dl>` : "";
  const body = inner(s);
  return spec + (s.frame ? `<div class="win"><div class="winbar"><i></i><i></i><i></i><span class="addr">${esc(s.frame)}</span><em>Preview</em></div><div class="winbody">${body}</div></div>` : body);
}

function inner(s: Screen): string {
  switch (s.kind) {
    case "cards":
      return cards(s);
    case "findings":
      return findings(s);
    case "scheme3d":
      return scheme(s);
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
  const screens = sc.screens.map((s, i) => `<section class="screen k-${s.kind}${i === 0 ? " on" : ""}" data-kind="${s.kind}" style="${vars(s.theme || sc.brand)}" aria-label="${esc(s.title)}"><div class="inner">${s.eyebrow ? `<div class="eyebrow">${esc(s.eyebrow)}</div>` : ""}<h1>${esc(s.title)}</h1><div class="lede">${paras(s.body)}</div>${framed(s)}</div></section>`).join("");
  const v = assetVersion();
  const has = (kind: Screen["kind"]) => sc.screens.some((s) => s.kind === kind);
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
<link rel="stylesheet" href="/showcase/show.css?v=${v}">
</head>
<body data-id="${esc(sc.id)}" style="${vars(sc.screens[0]?.theme || sc.brand)}">
<header class="bar"><span class="who">${esc(sc.title)}</span><span class="count" aria-live="polite"></span><span class="from">${esc(sc.from)}</span></header>
<main>${screens}</main>
<footer class="nav"><button type="button" class="btn ghost" id="back">Back</button><div class="dots" aria-hidden="true">${sc.screens.map(() => "<i></i>").join("")}</div><button type="button" class="btn" id="next">Next</button></footer>
${has("table3d") || has("scheme3d") ? `<script src="/showcase/vendor/three.min.js" defer></script>` : ""}${has("table3d") ? `<script src="/showcase/table.js?v=${v}" defer></script>` : ""}${has("scheme3d") ? `<script src="/showcase/scheme.js?v=${v}" defer></script>` : ""}
<script src="/showcase/show.js?v=${v}" defer></script>
</body>
</html>`;
}
