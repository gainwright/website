// The HTML for one showcase. One <section> per screen; public/showcase/show.js shows them one at a
// time and runs the demos. What the AI is told (`material`, `fallback`) is never put on the page.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Boardroom, Cards, Chat, Icon, Findings, HealthCheck, Outro, Scheme3d, Screen, Showcase, Table3d, Theme } from "./store";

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

// Line pictures for cards, drawn on a 24 by 24 grid.
const ICON_PATHS: Record<Icon, string> = {
  scale: "M4 20h16M6 20v-5M11 20v-9M16 20V6M13 6h3v3M4 12l5-4 3 2 4-4",
  auto: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5ZM15 3v4M13 5h4",
  radar: "M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l7-7M12 11v2",
  megaphone: "M4 10v4h3l8 4V6L7 10H4ZM18 9.5a3.5 3.5 0 0 1 0 5M8 14.5V19h3v-3",
  star: "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.7 6.500 19.6l1.200-6L3.200 9.400l6.100-.8L12 3Z",
  chat: "M4 5h16v11H10l-5 4v-4H4V5ZM8 9h8M8 12h5",
  home: "M3 11l9-7 9 7M6 9.500V20h12V9.500M10 20v-6h4v6",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3.300 2.700-6 6-6s6 2.700 6 6M16 11a3 3 0 1 0-1-5.800M17 14c2.400.6 4 2.800 4 6",
  doc: "M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6",
};
const icon = (name: Icon | "") => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${name ? ICON_PATHS[name] : "M12 5v14M5 12h14"}"/></svg>`;

const card = (c: Cards["items"][number], cls = "") => `<article${cls ? ` class="${cls}"` : ""}>${icon(c.icon)}<span class="lab">${esc(c.label)}</span><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p></article>`;
// A wheel: the cards' labels sit round a centre and one card shows beside it. show.js moves between them.
function wheel(s: Cards): string {
  const n = s.items.length;
  const spot = (i: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + Math.cos(a) * 38, y: 50 + Math.sin(a) * 38 };
  };
  const spokes = s.items.map((_, i) => `<line x1="50" y1="50" x2="${spot(i).x.toFixed(1)}" y2="${spot(i).y.toFixed(1)}"/>`).join("");
  const nodes = s.items.map((c, i) => `<button type="button" class="node${i === 0 ? " on" : ""}" data-i="${i}" style="left:${spot(i).x.toFixed(1)}%;top:${spot(i).y.toFixed(1)}%" aria-pressed="${i === 0}">${icon(c.icon)}<span>${esc(c.label)}</span></button>`).join("");
  return `<div class="wheel"><div class="hub"><svg class="spokes" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38"/>${spokes}</svg><b class="mid">${esc(s.centre)}</b>${nodes}</div><div class="panes">${s.items.map((c, i) => card(c, i === 0 ? "pane on" : "pane")).join("")}</div></div>`;
}
const cards = (s: Cards) => (s.centre ? wheel(s) : `<div class="cards">${s.items.map((c) => card(c)).join("")}</div>`);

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
const BUST = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="20" r="13"/><path d="M6 64c0-15 11-25 26-25s26 10 26 25Z"/></svg>`;
function boardroom(s: Boardroom): string {
  const panel = s.panel.length ? `<div class="board"><div class="panel">${s.panel.map((role, i) => `<figure class="seat${i === 0 ? " chair" : ""}">${BUST}<figcaption>${esc(role)}</figcaption></figure>`).join("")}</div><div class="tabletop"></div></div>` : "";
  const figures = s.figures.length ? `<div class="figs">${s.figures.map((f) => `<div class="fig"><b>${esc(f.value)}</b><span>${esc(f.label)}</span></div>`).join("")}</div>` : "";
  return `<div class="demo" data-demo="boardroom">${panel}<div class="card scenario"><b>The board paper</b>${figures}<p>${esc(s.scenario)}</p></div><label class="field"><span>${esc(s.ask)}</span><textarea rows="4" maxlength="1200" placeholder="Two or three sentences is plenty."></textarea></label><div class="submit"><button type="button" class="btn go">Put it to the chair</button></div><p class="err" role="alert" hidden></p>${reply}</div>`;
}

const health = (s: HealthCheck) => `<form class="demo" data-demo="healthcheck">${s.questions.map((q, i) => `<fieldset data-short="${esc(q.short || `Q${i + 1}`)}"><legend>${i + 1}. ${esc(q.q)}</legend>${q.options.map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join("")}</fieldset>`).join("")}<div class="submit"><button type="submit" class="btn go">Get my readout</button><span class="progress" aria-live="polite">0 of ${s.questions.length} answered</span></div><p class="err" role="alert" hidden></p><div class="score" hidden></div>${reply}</form>`;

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
  const screens = sc.screens.map((s, i) => `<section class="screen k-${s.kind}${i === 0 ? " on" : ""}" data-kind="${s.kind}" style="${vars(s.theme || sc.brand)}" aria-label="${esc(s.title)}"><div class="inner">${s.logos.length ? `<div class="logos">${s.logos.map((l) => `<img src="${esc(l.src)}" alt="${esc(l.alt)}">`).join("")}</div>` : ""}${s.eyebrow ? `<div class="eyebrow">${esc(s.eyebrow)}</div>` : ""}<h1>${esc(s.title)}</h1><div class="lede">${paras(s.body)}</div>${framed(s)}</div></section>`).join("");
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
