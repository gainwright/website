// What has been said with each person: a short summary of every email, call and message, and a link to the
// original. Also the people Claude came across who are not in the CRM, for Don to add or ignore.
import { randomBytes } from "node:crypto";
import { db, put, together } from "./db";
import { jsonFile } from "./file";

export const KINDS = ["Email", "Call", "Meeting", "WhatsApp", "LinkedIn", "Note"] as const;
export type Kind = (typeof KINDS)[number];
export type Conversation = {
  id: string;
  personId: string;
  /** When it happened, or will. ISO, UTC. */
  at: string;
  kind: Kind;
  /** "in" is from them, "out" is from us, empty is both ways (a call) or neither. */
  direction: "" | "in" | "out";
  title: string;
  summary: string;
  link: string;
  /** The original's own id, such as "gmail:18c2…". Logging it again changes this entry instead of adding one. */
  source: string;
  /** They are waiting to hear from us. Cleared by anything we send later, or by Don. */
  needsReply: boolean;
  createdAt: string;
};
export type Suggestion = {
  id: string; name: string; email: string; company: string; why: string; createdAt: string; ignored: boolean;
  /** Only for someone found asking for help in public: their profile, the post, and words for Don to send by hand. */
  linkedin?: string; link?: string; comment?: string; message?: string;
  /** Only for someone Scout found: what they run, and how Don is near them. `via` names the connection whose post they commented on. */
  near?: Near; via?: string; role?: string; place?: string; staff?: number;
};
export const NEAR = ["connected", "mutual", "commented"] as const;
export type Near = (typeof NEAR)[number];
export type Found = Omit<Suggestion, "id" | "createdAt" | "ignored">;

export const LIMITS = { title: 200, summary: 3000, link: 500, source: 200, why: 400, name: 120, company: 120, comment: 1000, message: 1500, via: 120, role: 120, place: 120 } as const;
export const MAX_CONVERSATIONS = 20_000;
const MAX_SUGGESTIONS = 2000;

const newId = () => Array.from(randomBytes(12), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const isList = (v: unknown): v is never[] => Array.isArray(v);
const talks = jsonFile<Conversation[]>("conversations.json", () => [], isList);

export class ConversationError extends Error {}
const FIELDS = ["at", "kind", "direction", "title", "summary", "link", "source", "needsReply"] as const;
type Fields = Pick<Conversation, (typeof FIELDS)[number]>;

/** Reads the fields of an entry, refusing anything wrong rather than dropping it. `base` is the entry being changed. */
export function readFields(body: Record<string, unknown>, base?: Conversation): Fields {
  const str = (key: "title" | "summary" | "link" | "source") => {
    const v = body[key] === undefined ? (base?.[key] ?? "") : body[key];
    if (typeof v !== "string") throw new ConversationError(`${key}: must be text.`);
    const s = key === "summary" ? v.replace(/\r\n?/g, "\n").trim() : v.replace(/\s+/g, " ").trim();
    if (s.length > LIMITS[key]) throw new ConversationError(`${key}: is ${s.length} characters; the most is ${LIMITS[key]}.`);
    return s;
  };
  const when = body.at === undefined ? base?.at : body.at;
  // A time must carry its zone: without one, 14:00 would mean different moments on different machines.
  if (typeof when !== "string" || !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/.test(when) || isNaN(Date.parse(when))) throw new ConversationError("at: must be a date (YYYY-MM-DD) or a time with its zone (2026-12-14T10:00:00Z).");
  const kind = body.kind === undefined ? base?.kind : body.kind;
  if (!(KINDS as readonly unknown[]).includes(kind)) throw new ConversationError(`kind: must be one of: ${KINDS.join(", ")}.`);
  const direction = body.direction === undefined ? (base?.direction ?? "") : body.direction;
  if (direction !== "" && direction !== "in" && direction !== "out") throw new ConversationError('direction: must be "in" (from them), "out" (from us) or empty.');
  const needsReply = body.needsReply === undefined ? (base?.needsReply ?? false) : body.needsReply;
  if (typeof needsReply !== "boolean") throw new ConversationError("needsReply: must be true or false.");
  const link = str("link");
  if (link && !/^https:\/\/[^\s]+$/.test(link)) throw new ConversationError("link: must be an https:// address.");
  const title = str("title"), summary = str("summary");
  if (!title && !summary) throw new ConversationError("title: give a title or a summary.");
  return { at: new Date(when).toISOString(), kind: kind as Kind, direction, title, summary, link, source: str("source"), needsReply };
}

const newestFirst = (a: Conversation, b: Conversation) => b.at.localeCompare(a.at) || b.createdAt.localeCompare(a.createdAt);
export const listAll = () => talks.read();
export const listFor = async (personId: string) => (await talks.read()).filter((c) => c.personId === personId).sort(newestFirst);

/** Adds entries in one save, or changes the one already there with the same person and source. All of them, or none. */
export function log(rows: { personId: string; body: Record<string, unknown> }[]): Promise<{ entry: Conversation; added: boolean }[]> {
  return talks.change((all) => {
    const out = rows.map(({ personId, body }) => {
      const source = typeof body.source === "string" ? body.source.replace(/\s+/g, " ").trim() : "";
      const old = source ? all.find((c) => c.personId === personId && c.source === source) : undefined;
      // What Don cleared stays cleared when the same email is logged again.
      if (old) return { entry: Object.assign(old, readFields({ ...body, needsReply: old.needsReply && body.needsReply !== false }, old)), added: false };
      if (all.length >= MAX_CONVERSATIONS) throw new ConversationError("The CRM is full.");
      const entry: Conversation = { id: newId(), personId, ...readFields(body), createdAt: new Date().toISOString() };
      all.push(entry);
      return { entry, added: true };
    });
    return out;
  });
}
export function change(id: string, body: Record<string, unknown>): Promise<Conversation | null> {
  return talks.change((all) => {
    const c = all.find((x) => x.id === id);
    return c ? Object.assign(c, readFields(body, c)) : null;
  });
}
const cut = (test: (c: Conversation) => boolean) => talks.change((all) => {
  const keep = all.filter((c) => !test(c)), gone = all.length - keep.length;
  all.splice(0, all.length, ...keep);
  return gone;
});
export const remove = async (id: string) => (await cut((c) => c.id === id)) > 0;
export const removeFor = (personId: string) => cut((c) => c.personId === personId);

type Booked = Pick<Conversation, "personId" | "at" | "kind" | "title" | "link" | "source">;
/** Makes the calls booked between two moments the same as the calendar's: adds, moves and takes off. Anything typed on an entry stays. */
export async function syncBooked(wanted: Booked[], from: string, to: string): Promise<void> {
  const mine = (c: Conversation, w: Booked) => c.personId === w.personId && c.source === w.source;
  const gone = (c: Conversation) => c.source.startsWith("calendar:") && c.at > from && c.at < to && !wanted.some((w) => mine(c, w));
  const differs = (c: Conversation, w: Booked) => c.at !== w.at || c.kind !== w.kind || c.title !== w.title || c.link !== w.link;
  const now = await talks.read();
  // Most of the time nothing has changed, and nothing is written.
  if (!now.some(gone) && wanted.every((w) => now.some((c) => mine(c, w) && !differs(c, w)))) return;
  await talks.change((all) => {
    const keep = all.filter((c) => !gone(c));
    all.splice(0, all.length, ...keep);
    for (const w of wanted) {
      const old = all.find((c) => mine(c, w));
      if (old) Object.assign(old, w);
      else if (all.length < MAX_CONVERSATIONS) all.push({ id: newId(), direction: "", summary: "", needsReply: false, createdAt: new Date().toISOString(), ...w });
    }
  });
}

export type Standing = { count: number; last: Conversation | null; next: Conversation | null; waiting: Conversation | null };
/** Where things are with each person: the last thing said, the next thing booked, and anything they are waiting on us for. */
export function standings(all: Conversation[], now = new Date().toISOString()): Record<string, Standing> {
  const out: Record<string, Standing> = {};
  for (const c of [...all].sort(newestFirst)) {
    const s = (out[c.personId] ??= { count: 0, last: null, next: null, waiting: null });
    s.count++;
    if (c.at > now) s.next = c; // newest first, so the one kept is the soonest
    else {
      if (!s.last) s.last = c;
      // Anything we did later answers it, and so does a call.
      const answered = all.some((o) => o.personId === c.personId && o.at > c.at && o.at <= now && (o.direction === "out" || o.kind === "Call" || o.kind === "Meeting"));
      if (c.needsReply && !s.waiting && !answered) s.waiting = c;
    }
  }
  return out;
}

/** Everyone ever put forward, oldest first. Blanks are left off. */
const everyone = (): Suggestion[] =>
  db().prepare("SELECT * FROM suggestions ORDER BY rowid").all().map((row) => {
    const { near, staff, ignored, ...words } = row as Record<string, unknown>;
    return { ...words, ...(near ? { near } : {}), ...(staff ? { staff } : {}), ignored: !!ignored } as Suggestion;
  });
export const suggestions = async () => everyone().filter((s) => !s.ignored);
/** A LinkedIn address without its country, tracking or ending, so the same profile always compares equal. */
export const profile = (url = "") => url.toLowerCase().replace(/^https:\/\/([a-z]+\.)?linkedin\.com/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
/** By email address, then by LinkedIn profile, and by name only when neither can settle it. */
function same(a: Found, b: Found): boolean {
  if (a.email && a.email === b.email) return true;
  if (a.linkedin && b.linkedin) return profile(a.linkedin) === profile(b.linkedin);
  return !a.email && !b.email && a.name.toLowerCase() === b.name.toLowerCase();
}
/** Keeps people Claude came across. Someone ignored is left as they are, and someone still waiting only has blanks filled in. Returns the ones that are new. */
export async function suggest(rows: Found[]): Promise<Suggestion[]> {
  const d = db();
  return together(d, () => {
    const all = everyone(), fresh: Suggestion[] = [];
    for (const r of rows) {
      const old = all.find((s) => same(s, r));
      if (old) {
        if (old.ignored) continue;
        for (const [key, value] of Object.entries(r)) if (value && !old[key as keyof Found]) Object.assign(old, { [key]: value });
        put(d, old);
        continue;
      }
      if (all.length >= MAX_SUGGESTIONS) continue;
      const s: Suggestion = { id: newId(), ...r, createdAt: new Date().toISOString(), ignored: false };
      put(d, s);
      all.push(s);
      fresh.push(s);
    }
    return fresh;
  });
}
const mark = (id: string, ignored: boolean) => db().prepare("UPDATE suggestions SET ignored = ? WHERE id = ? AND ignored = ?").run(Number(ignored), id, Number(!ignored)).changes > 0;
/** Takes a suggestion off the list. It is kept, marked, so the same person is not suggested again. */
export const settle = async (id: string) => mark(id, true);
/** Puts back someone passed on by mistake. */
export const restore = async (id: string) => mark(id, false);
