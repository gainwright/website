// Showcase pages: a stepped page that shows one client what AI could do on their own website
// (gainwright.ai/show/<id>). Everything about the client is in one content file on the server's data
// volume. None of it is in git, and must never be: this repository is public.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { validId } from "@/lib/prepitch/store";

/**
 * `what` and `where` say what a demo is and where on the client's site it would go. `frame` is that
 * site's address: with it, the demo is drawn inside a window carrying the address. All three optional.
 */
/** `logos` are pictures shown above a screen's heading: a client's own logo. A copy is kept on the server. */
type Base = { eyebrow: string; title: string; body: string[]; logos: { src: string; alt: string }[]; theme: Theme | null; what: string; where: string; frame: string };
/** Colours for one screen, so a demo can look like the site it is for. */
export type Theme = { paper: string; ink: string; accent: string };

export type Intro = Base & { kind: "intro" };
/**
 * Short cards, each a label, a heading, a line or two and optionally a picture: for setting out a plan
 * by area. With `centre` they are drawn as a wheel round that word, showing one card at a time.
 */
export type Cards = Base & { kind: "cards"; centre: string; items: { label: string; title: string; text: string; icon: Icon | "" }[] };
export const ICONS = ["scale", "auto", "moon", "radar", "megaphone", "star", "chat", "home", "people", "doc"] as const;
export type Icon = (typeof ICONS)[number];
/** What is on their site now, and what would be better. */
export type Findings = Base & { kind: "findings"; items: { where: string; now: string; better: string }[] };
/** A table with seats that turns through the stages; one seat lights at each. */
export type Table3d = Base & { kind: "table3d"; seats: number; stages: { label: string; title: string; text: string }[] };
/** A small estate of homes that fill as the stages go by. `sold` is the share filled at that stage, 0 to 1. */
export type Scheme3d = Base & { kind: "scheme3d"; homes: number; stages: { label: string; title: string; text: string; sold: number }[] };
/** `material` and `fallback` are for the server: what the AI is told, and what is said if it cannot answer. */
/** `panel` names the people at the table, the chair first; `figures` are the paper's key numbers. Both are drawn, and both are optional. */
export type Boardroom = Base & { kind: "boardroom"; scenario: string; ask: string; material: string; fallback: string; panel: string[]; figures: { value: string; label: string }[] };
/** Options run from best to worst, so the later the choice, the weaker the answer. `short` names a question on the chart. `closing` ends every readout. */
export type HealthCheck = Base & { kind: "healthcheck"; material: string; fallback: string; closing: string; questions: { q: string; short: string; options: string[]; advice: string }[] };
/** `site` is whose website the chat stands in for. `greeting` is the assistant's opening line, if any. `whatsapp` is the number in international form, digits only, as wa.me wants it. */
export type Chat = Base & { kind: "chat"; site: string; greeting: string; material: string; starters: string[]; whatsapp: string; handover: string; fallback: string };
export type Outro = Base & { kind: "outro"; ctas: { label: string; url: string }[] };
export type Screen = Intro | Cards | Findings | Scheme3d | Table3d | Boardroom | HealthCheck | Chat | Outro;
export const KINDS = ["intro", "cards", "findings", "scheme3d", "table3d", "boardroom", "healthcheck", "chat", "outro"] as const;

export type Showcase = {
  id: string;
  updatedAt: string;
  /** The browser tab and the first line, for example "For Maya". */
  title: string;
  /** Who it is from. */
  from: string;
  brand: Theme & { name: string };
  screens: Screen[];
};

export const SHOWCASE_DIR = process.env.SHOWCASE_DIR || (process.env.NODE_ENV === "production" ? "/data/showcase" : path.join(process.cwd(), ".data", "showcase"));
const fileOf = (id: string) => path.join(SHOWCASE_DIR, `${id}.json`);

export const MAX_SCREENS = 14;
const HEX = /^#[0-9a-fA-F]{6}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Checks a content file whole and returns it with only the fields we know, or says which fields are
 * wrong. Text has length limits; colours must be hex; links must be https or mailto.
 */
export function checkShowcase(value: unknown): { showcase: Showcase } | { problems: string[] } {
  const problems: string[] = [];
  const text = (v: unknown, at: string, max: number, need = true): string => {
    if (typeof v !== "string" || v.length > max || (need && !v.trim())) {
      if (need || (v !== undefined && v !== "")) problems.push(`${at} must be text${need ? "" : ", or empty"}, up to ${max} characters.`);
      return "";
    }
    return v.trim();
  };
  const list = <T>(v: unknown, at: string, min: number, max: number, each: (item: unknown, at: string) => T): T[] => {
    if (!Array.isArray(v) || v.length < min || v.length > max) {
      problems.push(`${at} must be a list of ${min} to ${max}.`);
      return [];
    }
    return v.map((item, i) => each(item, `${at}[${i}]`));
  };
  const hex = (v: unknown, at: string): string => {
    if (typeof v !== "string" || !HEX.test(v)) {
      problems.push(`${at} must be a colour such as #1b1f3a.`);
      return "#000000";
    }
    return v;
  };
  const theme = (v: unknown, at: string): Theme => {
    const t = isObj(v) ? v : {};
    return { paper: hex(t.paper, `${at}.paper`), ink: hex(t.ink, `${at}.ink`), accent: hex(t.accent, `${at}.accent`) };
  };
  const link = (v: unknown, at: string): string => {
    const url = text(v, at, 400);
    if (url && !/^(https:\/\/|mailto:)[^\s"<>]+$/.test(url)) problems.push(`${at} must start with https:// or mailto:.`);
    return url;
  };

  const top = isObj(value) ? value : {};
  if (!isObj(value)) problems.push("The content must be an object.");
  if (!validId(top.id)) problems.push("id must be lower-case letters, digits and hyphens, 6 to 80 long.");
  const brandIn = isObj(top.brand) ? top.brand : {};
  const brand = { name: text(brandIn.name, "brand.name", 80), ...theme(top.brand, "brand") };

  const screens = list(top.screens, "screens", 1, MAX_SCREENS, (item, at): Screen => {
    const s = isObj(item) ? item : {};
    const base: Base = {
      eyebrow: text(s.eyebrow, `${at}.eyebrow`, 60, false),
      title: text(s.title, `${at}.title`, 140),
      body: s.body === undefined ? [] : list(s.body, `${at}.body`, 0, 6, (p, pat) => text(p, pat, 600)),
      theme: s.theme === undefined || s.theme === null ? null : theme(s.theme, `${at}.theme`),
      what: text(s.what, `${at}.what`, 240, false),
      where: text(s.where, `${at}.where`, 240, false),
      frame: text(s.frame, `${at}.frame`, 60, false),
      logos: s.logos === undefined ? [] : list(s.logos, `${at}.logos`, 0, 3, (it, iat) => {
        const l = isObj(it) ? it : {};
        // An https address or a data: address is copied onto the server when the showcase is saved (see assets.ts).
        const src = text(l.src, `${iat}.src`, 400_000);
        if (src && !/^(https:\/\/[^\s"<>]+\.(png|webp|jpe?g)|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+|\/show\/asset\/[a-f0-9]{16}\.(png|jpg|webp))$/i.test(src)) problems.push(`${iat}.src must be an https address ending in .png, .webp or .jpg, or a data: address of one.`);
        return { src, alt: text(l.alt, `${iat}.alt`, 80) };
      }),
    };
    if (base.frame && !/^[a-z0-9.-]+(\/[a-z0-9\/_-]*)?$/i.test(base.frame)) problems.push(`${at}.frame must be a site address such as example.co.uk or example.co.uk/page.`);
    switch (s.kind) {
      case "intro":
        return { kind: "intro", ...base };
      case "cards":
        return { kind: "cards", ...base, centre: text(s.centre, `${at}.centre`, 30, false), items: list(s.items, `${at}.items`, 1, 8, (it, iat) => {
          const c = isObj(it) ? it : {};
          const icon = c.icon === undefined || c.icon === "" ? "" : (ICONS as readonly unknown[]).includes(c.icon) ? (c.icon as Icon) : null;
          if (icon === null) problems.push(`${iat}.icon must be one of: ${ICONS.join(", ")}.`);
          return { label: text(c.label, `${iat}.label`, 40), title: text(c.title, `${iat}.title`, 80), text: text(c.text, `${iat}.text`, 320), icon: icon || "" };
        }) };
      case "findings":
        return { kind: "findings", ...base, items: list(s.items, `${at}.items`, 1, 8, (it, iat) => {
          const f = isObj(it) ? it : {};
          return { where: text(f.where, `${iat}.where`, 60), now: text(f.now, `${iat}.now`, 300), better: text(f.better, `${iat}.better`, 300) };
        }) };
      case "scheme3d": {
        const homes = typeof s.homes === "number" && Number.isInteger(s.homes) && s.homes >= 6 && s.homes <= 40 ? s.homes : 0;
        if (!homes) problems.push(`${at}.homes must be a whole number from 6 to 40.`);
        return { kind: "scheme3d", ...base, homes, stages: list(s.stages, `${at}.stages`, 2, 8, (it, iat) => {
          const g = isObj(it) ? it : {};
          const sold = typeof g.sold === "number" && g.sold >= 0 && g.sold <= 1 ? g.sold : -1;
          if (sold < 0) problems.push(`${iat}.sold must be a number from 0 to 1.`);
          return { label: text(g.label, `${iat}.label`, 30), title: text(g.title, `${iat}.title`, 80), text: text(g.text, `${iat}.text`, 300), sold: Math.max(sold, 0) };
        }) };
      }
      case "table3d": {
        const seats = typeof s.seats === "number" && Number.isInteger(s.seats) && s.seats >= 4 && s.seats <= 24 ? s.seats : 0;
        if (!seats) problems.push(`${at}.seats must be a whole number from 4 to 24.`);
        return { kind: "table3d", ...base, seats, stages: list(s.stages, `${at}.stages`, 2, 12, (it, iat) => {
          const g = isObj(it) ? it : {};
          return { label: text(g.label, `${iat}.label`, 30), title: text(g.title, `${iat}.title`, 80), text: text(g.text, `${iat}.text`, 300) };
        }) };
      }
      case "boardroom":
        return { kind: "boardroom", ...base, scenario: text(s.scenario, `${at}.scenario`, 1200), ask: text(s.ask, `${at}.ask`, 200), material: text(s.material, `${at}.material`, 4000, false), fallback: text(s.fallback, `${at}.fallback`, 1200),
          panel: s.panel === undefined ? [] : list(s.panel, `${at}.panel`, 0, 5, (it, iat) => text(it, iat, 30)),
          figures: s.figures === undefined ? [] : list(s.figures, `${at}.figures`, 0, 4, (it, iat) => {
            const f = isObj(it) ? it : {};
            return { value: text(f.value, `${iat}.value`, 14), label: text(f.label, `${iat}.label`, 50) };
          }) };
      case "healthcheck":
        return { kind: "healthcheck", ...base, material: text(s.material, `${at}.material`, 6000, false), fallback: text(s.fallback, `${at}.fallback`, 600), closing: text(s.closing, `${at}.closing`, 400, false), questions: list(s.questions, `${at}.questions`, 2, 10, (it, iat) => {
          const q = isObj(it) ? it : {};
          return { q: text(q.q, `${iat}.q`, 200), short: text(q.short, `${iat}.short`, 22, false), options: list(q.options, `${iat}.options`, 2, 5, (o, oat) => text(o, oat, 120)), advice: text(q.advice, `${iat}.advice`, 400) };
        }) };
      case "chat": {
        const whatsapp = typeof s.whatsapp === "string" && /^[1-9]\d{7,14}$/.test(s.whatsapp) ? s.whatsapp : "";
        if (!whatsapp) problems.push(`${at}.whatsapp must be the number in international form, digits only, for example 447700900123.`);
        return { kind: "chat", ...base, site: text(s.site, `${at}.site`, 80), greeting: text(s.greeting, `${at}.greeting`, 300, false), material: text(s.material, `${at}.material`, 20000), starters: list(s.starters, `${at}.starters`, 0, 4, (o, oat) => text(o, oat, 120)), whatsapp, handover: text(s.handover, `${at}.handover`, 80), fallback: text(s.fallback, `${at}.fallback`, 600) };
      }
      case "outro": {
        // Older content files have one `cta`; it is read as a list of one.
        const given = Array.isArray(s.ctas) ? s.ctas : isObj(s.cta) ? [s.cta] : s.ctas;
        return { kind: "outro", ...base, ctas: list(given, `${at}.ctas`, 1, 3, (it, iat) => {
          const c = isObj(it) ? it : {};
          return { label: text(c.label, `${iat}.label`, 60), url: link(c.url, `${iat}.url`) };
        }) };
      }
      default:
        problems.push(`${at}.kind must be one of: ${KINDS.join(", ")}.`);
        return { kind: "intro", ...base };
    }
  });

  const showcase: Showcase = { id: validId(top.id) ? top.id : "", updatedAt: "", title: text(top.title, "title", 80), from: text(top.from, "from", 80), brand, screens };
  return problems.length ? { problems } : { showcase };
}

export async function load(id: string): Promise<Showcase | null> {
  if (!validId(id)) return null;
  try {
    const raw = JSON.parse(await fs.readFile(fileOf(id), "utf8"));
    const checked = checkShowcase({ ...raw, id });
    return "showcase" in checked ? { ...checked.showcase, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "" } : null;
  } catch {
    return null;
  }
}

export async function save(showcase: Showcase): Promise<Showcase> {
  if (!validId(showcase.id)) throw new Error("bad id");
  showcase.updatedAt = new Date().toISOString();
  await fs.mkdir(SHOWCASE_DIR, { recursive: true });
  // Written beside the file and moved into place, so a crash cannot leave half a file.
  const tmp = path.join(SHOWCASE_DIR, `${showcase.id}.${randomBytes(4).toString("hex")}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(showcase, null, 1));
  await fs.rename(tmp, fileOf(showcase.id));
  return showcase;
}

/** Every showcase on the server, newest change first. A file that no longer passes the checks is left out. */
export async function list(): Promise<Showcase[]> {
  let names: string[] = [];
  try {
    names = await fs.readdir(SHOWCASE_DIR);
  } catch {
    return [];
  }
  const all = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => load(n.slice(0, -5))));
  return all.filter((s): s is Showcase => !!s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The first screen of a kind, or nothing. A showcase is expected to have at most one of each demo. */
export function screenOf<K extends Screen["kind"]>(showcase: Showcase, kind: K): Extract<Screen, { kind: K }> | null {
  return (showcase.screens.find((s) => s.kind === kind) as Extract<Screen, { kind: K }> | undefined) || null;
}
