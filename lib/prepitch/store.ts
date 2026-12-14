// "Before our call" pages and proposals: one small record per prospect, kept as files on the server's
// data volume. A proposal is the same kind of record with its words in `proposal`, so the video, the
// editor and the send all work for it unchanged.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

/** What a proposal says, slide by slide. Everything in it is plain text. */
export type Proposal = {
  /** The day of the call it follows, as "YYYY-MM-DD", or empty. */
  callOn: string;
  /** "What you told me": a short label and their line. */
  heard: { k: string; v: string }[];
  /** What the work is for, in their terms. */
  aims: string[];
  /** What is proposed. The heading reads "<name>. <line>". */
  offer: { name: string; line: string; how: string; when: string; parts: { title: string; body: string; out: string }[] };
  /** The agreed price, the price before any reduction, what it buys, what they give in return, and any guarantee. */
  price: { amount: string; was: string; unit: string; inReturn: string[]; note: string; guarantee: string };
  /** What could follow. Nothing here is agreed. */
  later: { title: string; body: string; tag: string }[];
  /** What happens next, in order: who does it, and what. */
  next: { who: string; text: string }[];
  /** Where they pick their date (a Calendly link). With one, the last slide's main button is "Pick your date". */
  bookUrl: string;
  /** Ways of taking the same work, when they have a choice (one day, or two half days). Each gets a
   *  card on its own slide and, with a link, its own booking button there and on the last slide. */
  ways: { name: string; body: string; cta: string; bookUrl: string }[];
};

export type Rec = {
  id: string;
  /** "before" is the page sent ahead of a call; "proposal" is the one sent after it. */
  kind: "before" | "proposal";
  proposal: Proposal | null;
  createdAt: string;
  updatedAt: string;
  /** Who it is for. */
  name: string;
  first: string;
  email: string;
  company: string;
  /** The five rows of "What you told us". An empty row is left off the page. */
  business: string;
  never: string;
  hours: string;
  systems: string;
  tried: string;
  /** "How we would take <bringJob> off your desk, built into <bringWhere>". */
  bringJob: string;
  bringWhere: string;
  /** The call, as UK local time "YYYY-MM-DDTHH:MM", or empty if none is booked yet. */
  callAt: string;
  withLee: boolean;
  rescheduleUrl: string;
  /** Don's video message. */
  video: "" | "processing" | "ready" | "failed";
  videoV: number;
  /** A cover film made for this person (a proposal's first slide). Without one the shared cover picture is used. */
  cover: "" | "ready";
  coverV: number;
  sentAt: string;
  /** The booking form answers as they were sent, for reference in the editor. */
  answers: string[];
};

export const DATA_DIR = process.env.PREPITCH_DIR || (process.env.NODE_ENV === "production" ? "/data/prepitch" : path.join(process.cwd(), ".data", "prepitch"));

/** Ids are used as folder names, so only ever lower-case letters, digits and hyphens. */
export function validId(id: unknown): id is string {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{5,79}$/.test(id);
}
export function dirOf(id: string): string {
  if (!validId(id)) throw new Error("bad id");
  return path.join(DATA_DIR, id);
}
export const fileOf = (id: string, name: "record.json" | "video.mp4" | "upload.tmp" | "video.tmp.mp4" | "cover.mp4" | "cover.tmp" | "cover.jpg") => path.join(dirOf(id), name);

/** A readable start and a random end, so a page address cannot be guessed from the business name. */
export function newId(company: string): string {
  const slug = company.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
  const tail = Array.from(randomBytes(8), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  return `${slug || "for-you"}-${tail}`;
}

/** Today's date in London, as YYYY-MM-DD. */
export const londonDay = (at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(at);

/**
 * A proposal's address: the business and the day of the call, for example inspire-homes-2026-12-14.
 * Don asked for an address he can read over a random one. It can be guessed by someone who knows the
 * business and the day, so nothing on a proposal should be more private than that allows. A second
 * proposal for the same business and day gets -2, and so on. One with no business keeps a random ending.
 */
export async function proposalId(company: string, callOn: string): Promise<string> {
  const slug = company.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
  // With no business there is nothing to tell proposals apart but the day, so keep the random ending.
  if (!slug) return newId("");
  const base = `${slug}-${/^\d{4}-\d{2}-\d{2}$/.test(callOn) ? callOn : londonDay()}`;
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!(await load(id))) return id;
  }
}

export function blank(id: string): Rec {
  const now = new Date().toISOString();
  return { id, kind: "before", proposal: null, createdAt: now, updatedAt: now, name: "", first: "", email: "", company: "", business: "", never: "", hours: "", systems: "", tried: "", bringJob: "", bringWhere: "", callAt: "", withLee: false, rescheduleUrl: "", video: "", videoV: 0, cover: "", coverV: 0, sentAt: "", answers: [] };
}

export async function load(id: string): Promise<Rec | null> {
  if (!validId(id)) return null;
  try {
    return { ...blank(id), ...JSON.parse(await fs.readFile(fileOf(id, "record.json"), "utf8")), id };
  } catch {
    return null;
  }
}

export async function save(rec: Rec): Promise<Rec> {
  rec.updatedAt = new Date().toISOString();
  await fs.mkdir(dirOf(rec.id), { recursive: true });
  // Written beside the record and moved into place, so a crash cannot leave half a file.
  const tmp = path.join(dirOf(rec.id), `record.${randomBytes(4).toString("hex")}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(rec, null, 1));
  await fs.rename(tmp, fileOf(rec.id, "record.json"));
  return rec;
}

export async function remove(id: string): Promise<void> {
  await fs.rm(dirOf(id), { recursive: true, force: true });
}

export async function list(): Promise<Rec[]> {
  let names: string[] = [];
  try {
    names = await fs.readdir(DATA_DIR);
  } catch {
    return [];
  }
  const recs = await Promise.all(names.filter(validId).map((n) => load(n)));
  return recs.filter((r): r is Rec => !!r).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const one = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Applies edits from the editor. Only the fields listed here can be changed, each capped in length. */
export function applyEdits(rec: Rec, body: Record<string, unknown>): Rec {
  const text: [keyof Rec, number][] = [["name", 120], ["first", 60], ["email", 254], ["company", 120], ["business", 220], ["never", 120], ["hours", 120], ["systems", 200], ["tried", 200], ["bringJob", 80], ["bringWhere", 120]];
  for (const [k, max] of text) if (k in body) (rec[k] as string) = one(body[k], max);
  if ("callAt" in body) {
    const v = one(body.callAt, 16);
    rec.callAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? v : "";
  }
  if ("withLee" in body) rec.withLee = body.withLee === true;
  if ("rescheduleUrl" in body) {
    const v = one(body.rescheduleUrl, 400);
    rec.rescheduleUrl = /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "";
  }
  return rec;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Checks a proposal sent by the editor or by Claude. Returns it tidied (spaces collapsed, nothing but
 * the fields above), or a list of what is wrong, each naming its field, so the sender can put it right.
 */
export function checkProposal(input: unknown): { proposal: Proposal } | { problems: string[] } {
  const problems: string[] = [];
  if (!isObj(input)) return { problems: ["proposal: must be an object."] };
  const text = (v: unknown, at: string, max: number, required = false): string => {
    if (v === undefined || v === null) v = "";
    if (typeof v !== "string") { problems.push(`${at}: must be text.`); return ""; }
    const t = v.replace(/\s+/g, " ").trim();
    if (t.length > max) problems.push(`${at}: at most ${max} characters (this is ${t.length}).`);
    else if (required && !t) problems.push(`${at}: required.`);
    return t;
  };
  const rows = <T>(v: unknown, at: string, min: number, max: number, each: (item: unknown, at: string) => T): T[] => {
    if (v === undefined || v === null) v = [];
    if (!Array.isArray(v)) { problems.push(`${at}: must be a list.`); return []; }
    if (v.length < min || v.length > max) problems.push(`${at}: needs ${min === max ? min : `${min} to ${max}`} item${max === 1 ? "" : "s"} (this has ${v.length}).`);
    return v.slice(0, max).map((item, i) => each(item, `${at}[${i}]`));
  };
  const obj = (v: unknown, at: string): Record<string, unknown> => {
    if (isObj(v)) return v;
    problems.push(`${at}: must be an object.`);
    return {};
  };
  const known = (v: Record<string, unknown>, at: string, keys: string[]) => {
    for (const k of Object.keys(v)) if (!keys.includes(k)) problems.push(`${at}${k}: not a field of a proposal. The fields here are: ${keys.join(", ")}.`);
  };

  known(input, "", ["callOn", "heard", "aims", "offer", "price", "later", "next", "bookUrl", "ways"]);
  const callOn = text(input.callOn, "callOn", 10);
  if (callOn && !/^\d{4}-\d{2}-\d{2}$/.test(callOn)) problems.push("callOn: the day of the call as YYYY-MM-DD, or empty.");
  const heard = rows(input.heard, "heard", 1, 6, (item, at) => {
    const o = obj(item, at);
    known(o, `${at}.`, ["k", "v"]);
    return { k: text(o.k, `${at}.k`, 24, true), v: text(o.v, `${at}.v`, 170, true) };
  });
  const aims = rows(input.aims, "aims", 1, 3, (item, at) => text(item, at, 200, true));
  const o = obj(input.offer, "offer");
  known(o, "offer.", ["name", "line", "how", "when", "parts"]);
  const offer = {
    name: text(o.name, "offer.name", 40, true),
    line: text(o.line, "offer.line", 60),
    how: text(o.how, "offer.how", 260),
    when: text(o.when, "offer.when", 80),
    parts: rows(o.parts, "offer.parts", 1, 3, (item, at) => {
      const part = obj(item, at);
      known(part, `${at}.`, ["title", "body", "out"]);
      return { title: text(part.title, `${at}.title`, 40, true), body: text(part.body, `${at}.body`, 260, true), out: text(part.out, `${at}.out`, 160) };
    }),
  };
  const pr = obj(input.price, "price");
  known(pr, "price.", ["amount", "was", "unit", "inReturn", "note", "guarantee"]);
  const price = {
    amount: text(pr.amount, "price.amount", 16, true),
    was: text(pr.was, "price.was", 16),
    unit: text(pr.unit, "price.unit", 60),
    inReturn: rows(pr.inReturn, "price.inReturn", 0, 4, (item, at) => text(item, at, 160, true)),
    note: text(pr.note, "price.note", 240),
    guarantee: text(pr.guarantee, "price.guarantee", 200),
  };
  const later = rows(input.later, "later", 0, 4, (item, at) => {
    const l = obj(item, at);
    known(l, `${at}.`, ["title", "body", "tag"]);
    return { title: text(l.title, `${at}.title`, 60, true), body: text(l.body, `${at}.body`, 220, true), tag: text(l.tag, `${at}.tag`, 50) };
  });
  const next = rows(input.next, "next", 1, 4, (item, at) => {
    const n = obj(item, at);
    known(n, `${at}.`, ["who", "text"]);
    return { who: text(n.who, `${at}.who`, 24, true), text: text(n.text, `${at}.text`, 180, true) };
  });
  const bookUrl = text(input.bookUrl, "bookUrl", 300);
  const link = (v: string, at: string) => { if (v && !/^https:\/\/[^\s"'<>]+$/.test(v)) problems.push(`${at}: a full https:// address, or empty.`); return v; };
  link(bookUrl, "bookUrl");
  const ways = rows(input.ways, "ways", 0, 3, (item, at) => {
    const w = obj(item, at);
    known(w, `${at}.`, ["name", "body", "cta", "bookUrl"]);
    return { name: text(w.name, `${at}.name`, 40, true), body: text(w.body, `${at}.body`, 260, true), cta: text(w.cta, `${at}.cta`, 30), bookUrl: link(text(w.bookUrl, `${at}.bookUrl`, 300), `${at}.bookUrl`) };
  });
  if (ways.length === 1) problems.push("ways: two or three, or none. One way is not a choice.");
  return problems.length ? { problems } : { proposal: { callOn, heard, aims, offer, price, later, next, bookUrl, ways } };
}
