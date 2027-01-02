// The people in the CRM: everyone we are talking to, or mean to, kept in the database (lib/db/).
// It is for us only. Nothing here is ever served without the CRM's sign-in (lib/crm/access.ts).
import { randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { alone, db } from "@/lib/crm/db";
import type { Tx } from "@/lib/db/client";
import { people } from "@/lib/db/schema";

export const STATUSES = ["To send", "Sent", "Replied", "Call booked", "Intro made", "Awaiting payment", "Client", "No / closed"] as const;
/** The other two boards. Someone with no stage on a board is not on it. */
export const CLIENT_STAGES = ["To start", "In progress", "Waiting on them", "Delivered"] as const;
export const PARTNER_STAGES = ["To ask", "Asked", "Introduced someone", "Working together"] as const;
export const CHANNELS = ["", "LinkedIn", "WhatsApp", "Email", "Telegram", "Other"] as const;
/** Empty means they are not on the sales board (a partner, or someone at a client). */
export type Status = (typeof STATUSES)[number] | "";
export type Channel = (typeof CHANNELS)[number];

export type Lead = {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  company: string;
  /** How we know them, or who sent them. */
  relationship: string;
  status: Status;
  clientStage: (typeof CLIENT_STAGES)[number] | "";
  partnerStage: (typeof PARTNER_STAGES)[number] | "";
  /** Lower case. Conversations are matched to a person by these. */
  emails: string[];
  phone: string;
  linkedin: string;
  channel: Channel;
  notes: string;
  /** Dates as "YYYY-MM-DD", or empty. */
  dateSent: string;
  followUp: string;
};

/** More than a small firm will ever hold; it only stops the list growing without bound. */
export const MAX_LEADS = 2000;

export const validId = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9]{12}$/.test(id);
const newId = () => Array.from(randomBytes(12), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

// A null character is the one thing Postgres will not keep in text.
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\0/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\0/g, "").replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
const day = (v: unknown) => {
  const s = line(v, 10);
  // Checked by turning it back into text: Date.parse alone accepts 2026-02-30 and rolls it into March.
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s ? s : "";
};

export function blank(): Lead {
  const now = new Date().toISOString();
  return { id: newId(), createdAt: now, updatedAt: now, name: "", company: "", relationship: "", status: "To send", clientStage: "", partnerStage: "", emails: [], phone: "", linkedin: "", channel: "", notes: "", dateSent: "", followUp: "" };
}

/** The longest each field may be. applyEdits cuts anything longer to this. */
export const LIMITS = { name: 120, company: 120, relationship: 200, notes: 4000, phone: 40, linkedin: 300 } as const;
/** The fields applyEdits will change. */
export const EDITABLE = ["name", "company", "relationship", "status", "channel", "notes", "dateSent", "followUp", "clientStage", "partnerStage", "emails", "phone", "linkedin"] as const;
export const MAX_EMAILS = 5;
const isEmail = (v: unknown): v is string => typeof v === "string" && v.trim().length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(v.trim());
const isLinkedin = (v: string) => /^https:\/\/([a-z]+\.)?linkedin\.com\/\S*$/i.test(v);
const oneOf = (list: readonly string[], v: unknown) => v === "" || (list as readonly unknown[]).includes(v);

/** Something wrong with one field of an edit, said so a person (or a model) can put it right. */
export class LeadError extends Error {
  constructor(public field: string, message: string) {
    super(`${field}: ${message}`);
  }
}

/**
 * Lists what applyEdits would quietly cut, drop or ignore in an edit, one message per field. The board
 * does not call this (it only ever sends what its own form allows); callers that take edits from
 * elsewhere, such as the MCP tools, check first so a bad value is refused rather than lost.
 */
export function checkEdits(body: Record<string, unknown>): LeadError[] {
  const out: LeadError[] = [];
  for (const key of Object.keys(body)) {
    if (!(EDITABLE as readonly string[]).includes(key)) out.push(new LeadError(key, `not a field of a lead. The fields are: ${EDITABLE.join(", ")}.`));
  }
  for (const key of ["name", "company", "relationship", "notes", "phone", "linkedin"] as const) {
    if (!(key in body)) continue;
    const v = body[key];
    if (typeof v !== "string") out.push(new LeadError(key, "must be text."));
    else if (v.trim().length > LIMITS[key]) out.push(new LeadError(key, `is ${v.trim().length} characters; the most is ${LIMITS[key]}.`));
  }
  if ("name" in body && typeof body.name === "string" && !body.name.trim()) out.push(new LeadError("name", "cannot be empty."));
  if ("status" in body && !oneOf(STATUSES, body.status)) out.push(new LeadError("status", `must be one of: ${STATUSES.map((s) => `"${s}"`).join(", ")} (empty for not on the sales board).`));
  if ("clientStage" in body && !oneOf(CLIENT_STAGES, body.clientStage)) out.push(new LeadError("clientStage", `must be one of: ${CLIENT_STAGES.map((s) => `"${s}"`).join(", ")} (empty for not on the client board).`));
  if ("partnerStage" in body && !oneOf(PARTNER_STAGES, body.partnerStage)) out.push(new LeadError("partnerStage", `must be one of: ${PARTNER_STAGES.map((s) => `"${s}"`).join(", ")} (empty for not on the partner board).`));
  if ("emails" in body && !(Array.isArray(body.emails) && body.emails.length <= MAX_EMAILS && body.emails.every(isEmail))) out.push(new LeadError("emails", `must be a list of up to ${MAX_EMAILS} email addresses.`));
  if (typeof body.linkedin === "string" && body.linkedin.trim() && !isLinkedin(body.linkedin.trim())) out.push(new LeadError("linkedin", "must be an https://linkedin.com address, or empty."));
  if ("channel" in body && !(CHANNELS as readonly unknown[]).includes(body.channel)) out.push(new LeadError("channel", `must be one of: ${CHANNELS.map((s) => `"${s}"`).join(", ")} (empty for none).`));
  for (const key of ["dateSent", "followUp"] as const) {
    if (!(key in body)) continue;
    const v = body[key];
    if (typeof v !== "string" || (v.trim() !== "" && day(v) === "")) out.push(new LeadError(key, "must be a date written YYYY-MM-DD, or empty to clear it."));
  }
  return out;
}

/** Applies edits from the board. Only the fields listed here can be changed, each capped in length. */
export function applyEdits(lead: Lead, body: Record<string, unknown>): Lead {
  if ("name" in body) lead.name = line(body.name, LIMITS.name);
  if ("company" in body) lead.company = line(body.company, LIMITS.company);
  if ("relationship" in body) lead.relationship = line(body.relationship, LIMITS.relationship);
  if ("notes" in body) lead.notes = text(body.notes, LIMITS.notes);
  if ("clientStage" in body && oneOf(CLIENT_STAGES, body.clientStage)) lead.clientStage = body.clientStage as Lead["clientStage"];
  if ("partnerStage" in body && oneOf(PARTNER_STAGES, body.partnerStage)) lead.partnerStage = body.partnerStage as Lead["partnerStage"];
  if (Array.isArray(body.emails)) lead.emails = [...new Set(body.emails.filter(isEmail).map((e) => e.trim().toLowerCase()))].slice(0, MAX_EMAILS);
  if ("phone" in body) lead.phone = line(body.phone, LIMITS.phone);
  if ("linkedin" in body) lead.linkedin = isLinkedin(line(body.linkedin, LIMITS.linkedin)) ? line(body.linkedin, LIMITS.linkedin) : "";
  if ("status" in body && oneOf(STATUSES, body.status)) {
    // Winning someone puts them on the client board, unless the same edit says where they go.
    if (body.status === "Client" && lead.status !== "Client" && !lead.clientStage && !("clientStage" in body)) lead.clientStage = "To start";
    lead.status = body.status as Status;
  }
  if ("channel" in body && (CHANNELS as readonly unknown[]).includes(body.channel)) lead.channel = body.channel as Channel;
  if ("dateSent" in body) lead.dateSent = day(body.dateSent);
  if ("followUp" in body) lead.followUp = day(body.followUp);
  return lead;
}

function asLead({ position: _, ...row }: typeof people.$inferSelect): Lead {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), dateSent: row.dateSent ?? "", followUp: row.followUp ?? "" } as Lead;
}
const asRow = (l: Lead) => ({ ...l, createdAt: new Date(l.createdAt), updatedAt: new Date(l.updatedAt), dateSent: l.dateSent || null, followUp: l.followUp || null });
const everyone = async (d: Tx) => (await d.select().from(people).orderBy(asc(people.position))).map(asLead);
async function find(d: Tx, id: string): Promise<Lead | null> {
  const [row] = await d.select().from(people).where(eq(people.id, id));
  return row ? asLead(row) : null;
}

export const list = async (): Promise<Lead[]> => everyone(await db());
export const get = async (id: string): Promise<Lead | null> => find(await db(), id);

/** Today's date in London, as "YYYY-MM-DD", for dating a note. */
const londonDay = (at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(at);

export function create(body: Record<string, unknown>): Promise<Lead | null> {
  return alone(async (tx) => {
    if ((await tx.$count(people)) >= MAX_LEADS) return null;
    const lead = applyEdits(blank(), body);
    await tx.insert(people).values(asRow(lead));
    return lead;
  });
}

/**
 * Changes a lead. A note, if given, goes on the end of its notes on a new line, dated, in the same
 * save, so it cannot be lost to another change made at the same moment. A note that would take the
 * notes past their limit throws a LeadError and nothing is saved.
 */
export function update(id: string, body: Record<string, unknown>, note = ""): Promise<Lead | null> {
  return alone(async (tx) => {
    const lead = await find(tx, id);
    if (!lead) return null;
    const added = text(note, LIMITS.notes);
    if (added) {
      const base = "notes" in body ? text(body.notes, LIMITS.notes) : lead.notes;
      const notes = (base ? `${base}\n` : "") + `${londonDay()}: ${added}`;
      if (notes.length > LIMITS.notes) throw new LeadError("note", `would make the notes ${notes.length} characters; the most is ${LIMITS.notes}. Shorten the note, or tidy the notes first.`);
      body = { ...body, notes };
    }
    applyEdits(lead, body);
    lead.updatedAt = new Date().toISOString();
    await tx.update(people).set(asRow(lead)).where(eq(people.id, id));
    return lead;
  });
}

/** Takes someone out, and everything said with them. */
export const remove = async (id: string): Promise<boolean> => (await (await db()).delete(people).where(eq(people.id, id)).returning({ id: people.id })).length > 0;

/** The person with this email address, if there is one. */
export const byEmail = (leads: Lead[], email: string) => leads.find((l) => l.emails.includes(email.trim().toLowerCase())) ?? null;

/** Adds leads from a file. `ids` says which new id each added lead's old one became, so what was said with them can follow. One whose name is already on the board is left alone, so importing the same file twice adds nothing. */
export function importMany(rows: unknown[]): Promise<{ added: number; skipped: number; ids: Record<string, string> }> {
  return alone(async (tx) => {
    const leads = await everyone(tx);
    const have = new Set(leads.map((l) => l.name.toLowerCase()));
    const ids: Record<string, string> = {};
    let added = 0, skipped = 0;
    for (const row of rows) {
      if (!row || typeof row !== "object") { skipped++; continue; }
      const lead = applyEdits(blank(), row as Record<string, unknown>);
      if (!lead.name || have.has(lead.name.toLowerCase()) || leads.length >= MAX_LEADS) { skipped++; continue; }
      have.add(lead.name.toLowerCase());
      leads.push(lead);
      await tx.insert(people).values(asRow(lead));
      if (validId((row as { id?: unknown }).id)) ids[(row as { id: string }).id] = lead.id;
      added++;
    }
    return { added, skipped, ids };
  });
}
