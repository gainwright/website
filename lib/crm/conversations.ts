// What has been said with each person: a short summary of every email, call and message, and a link to the
// original. Also the people Claude came across who are not in the CRM, for Don to add or ignore.
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/lib/db/client";
import { conversations, people, suggestions as putForward } from "@/lib/db/schema";
import { alone, db } from "./db";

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
const asTalk = ({ position: _, ...row }: typeof conversations.$inferSelect) => ({ ...row, at: row.at.toISOString(), createdAt: row.createdAt.toISOString() }) as Conversation;
const asRow = (c: Conversation) => ({ ...c, at: new Date(c.at), createdAt: new Date(c.createdAt) });
const save = (d: Tx, c: Conversation) => d.update(conversations).set(asRow(c)).where(eq(conversations.id, c.id));

export class ConversationError extends Error {}
const FIELDS = ["at", "kind", "direction", "title", "summary", "link", "source", "needsReply"] as const;
type Fields = Pick<Conversation, (typeof FIELDS)[number]>;

/** Reads the fields of an entry, refusing anything wrong rather than dropping it. `base` is the entry being changed. */
export function readFields(body: Record<string, unknown>, base?: Conversation): Fields {
  const str = (key: "title" | "summary" | "link" | "source") => {
    const v = body[key] === undefined ? (base?.[key] ?? "") : body[key];
    if (typeof v !== "string") throw new ConversationError(`${key}: must be text.`);
    const s = (key === "summary" ? v.replace(/\r\n?/g, "\n") : v.replace(/\s+/g, " ")).replace(/\0/g, "").trim();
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
const everything = async (d: Tx) => (await d.select().from(conversations).orderBy(asc(conversations.position))).map(asTalk);
export const listAll = async () => everything(await db());
export const listFor = async (personId: string) => (await (await db()).select().from(conversations).where(eq(conversations.personId, personId)).orderBy(asc(conversations.position))).map(asTalk).sort(newestFirst);

/** Adds entries in one save, or changes the one already there with the same person and source. All of them, or none. */
export function log(rows: { personId: string; body: Record<string, unknown> }[]): Promise<{ entry: Conversation; added: boolean }[]> {
  return alone(async (tx) => {
    const out: { entry: Conversation; added: boolean }[] = [];
    let room = MAX_CONVERSATIONS - (await tx.$count(conversations));
    for (const { personId, body } of rows) {
      const source = typeof body.source === "string" ? body.source.replace(/\s+/g, " ").replace(/\0/g, "").trim() : "";
      const [found] = source ? await tx.select().from(conversations).where(and(eq(conversations.personId, personId), eq(conversations.source, source))).orderBy(asc(conversations.position)).limit(1) : [];
      if (found) {
        const old = asTalk(found);
        // What Don cleared stays cleared when the same email is logged again.
        const entry = { ...old, ...readFields({ ...body, needsReply: old.needsReply && body.needsReply !== false }, old) };
        await save(tx, entry);
        out.push({ entry, added: false });
        continue;
      }
      if (room-- <= 0) throw new ConversationError("The CRM is full.");
      const entry: Conversation = { id: newId(), personId, ...readFields(body), createdAt: new Date().toISOString() };
      await tx.insert(conversations).values(asRow(entry));
      out.push({ entry, added: true });
    }
    return out;
  });
}
export function change(id: string, body: Record<string, unknown>): Promise<Conversation | null> {
  return alone(async (tx) => {
    const [found] = await tx.select().from(conversations).where(eq(conversations.id, id));
    if (!found) return null;
    const old = asTalk(found), entry = { ...old, ...readFields(body, old) };
    await save(tx, entry);
    return entry;
  });
}
export const remove = async (id: string) => (await (await db()).delete(conversations).where(eq(conversations.id, id)).returning({ id: conversations.id })).length > 0;

type Booked = Pick<Conversation, "personId" | "at" | "kind" | "title" | "link" | "source">;
/** Makes the calls booked between two moments the same as the calendar's: adds, moves and takes off. Anything typed on an entry stays. */
export async function syncBooked(wanted: Booked[], from: string, to: string): Promise<void> {
  const mine = (c: Conversation, w: Booked) => c.personId === w.personId && c.source === w.source;
  const gone = (c: Conversation) => c.source.startsWith("calendar:") && c.at > from && c.at < to && !wanted.some((w) => mine(c, w));
  const differs = (c: Conversation, w: Booked) => c.at !== w.at || c.kind !== w.kind || c.title !== w.title || c.link !== w.link;
  const settled = (all: Conversation[]) => !all.some(gone) && wanted.every((w) => all.some((c) => mine(c, w) && !differs(c, w)));
  // Most of the time nothing has changed, and nothing is written.
  if (settled(await listAll())) return;
  await alone(async (tx) => {
    const all = await everything(tx), old = all.filter(gone).map((c) => c.id);
    if (old.length) await tx.delete(conversations).where(inArray(conversations.id, old));
    // Someone may have been deleted while Google was answering.
    const here = new Set((await tx.select({ id: people.id }).from(people)).map((p) => p.id));
    let room = MAX_CONVERSATIONS - (all.length - old.length);
    for (const w of wanted.filter((x) => here.has(x.personId))) {
      const was = all.find((c) => mine(c, w));
      if (was) {
        if (differs(was, w)) await save(tx, { ...was, ...w });
      } else if (room-- > 0) await tx.insert(conversations).values(asRow({ id: newId(), direction: "", summary: "", needsReply: false, createdAt: new Date().toISOString(), ...w }));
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
const everyone = async (d: Tx): Promise<Suggestion[]> =>
  (await d.select().from(putForward).orderBy(asc(putForward.position))).map(({ position: _, near, staff, createdAt, ...row }) => ({ ...row, ...(near && { near }), ...(staff && { staff }), createdAt: createdAt.toISOString() }));
export const suggestions = async () => (await everyone(await db())).filter((s) => !s.ignored);
/** A LinkedIn address without its country, tracking or ending, so the same profile always compares equal. */
export const profile = (url = "") => url.toLowerCase().replace(/^https:\/\/([a-z]+\.)?linkedin\.com/, "").replace(/[?#].*$/, "").replace(/\/+$/, "");
/** By email address, then by LinkedIn profile, and by name only when neither can settle it. */
function same(a: Found, b: Found): boolean {
  if (a.email && a.email === b.email) return true;
  if (a.linkedin && b.linkedin) return profile(a.linkedin) === profile(b.linkedin);
  return !a.email && !b.email && a.name.toLowerCase() === b.name.toLowerCase();
}
/** Keeps people Claude came across. Someone ignored is left as they are, and someone still waiting only has blanks filled in. Returns the ones that are new. */
export function suggest(rows: Found[]): Promise<Suggestion[]> {
  return alone(async (tx) => {
    const all = await everyone(tx), fresh: Suggestion[] = [];
    for (const given of rows) {
      const r = Object.fromEntries(Object.entries(given).map(([key, v]) => [key, typeof v === "string" ? v.replace(/\0/g, "") : v])) as Found;
      const old = all.find((s) => same(s, r));
      if (old) {
        if (old.ignored) continue;
        const blanks = Object.fromEntries(Object.entries(r).filter(([key, value]) => value && !old[key as keyof Found]));
        if (!Object.keys(blanks).length) continue;
        Object.assign(old, blanks);
        await tx.update(putForward).set(blanks).where(eq(putForward.id, old.id));
        continue;
      }
      if (all.length >= MAX_SUGGESTIONS) continue;
      const s: Suggestion = { id: newId(), ...r, createdAt: new Date().toISOString(), ignored: false };
      await tx.insert(putForward).values({ ...s, createdAt: new Date(s.createdAt) });
      all.push(s);
      fresh.push(s);
    }
    return fresh;
  });
}
const mark = async (id: string, ignored: boolean) =>
  (await (await db()).update(putForward).set({ ignored }).where(and(eq(putForward.id, id), eq(putForward.ignored, !ignored))).returning({ id: putForward.id })).length > 0;
/** Takes a suggestion off the list. It is kept, marked, so the same person is not suggested again. */
export const settle = (id: string) => mark(id, true);
/** Puts back someone passed on by mistake. */
export const restore = (id: string) => mark(id, false);
