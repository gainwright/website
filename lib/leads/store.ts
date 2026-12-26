// The people in the CRM: everyone we are talking to, or mean to, kept as one file on the server's data
// volume. It is for us only. Nothing here is ever served without the CRM's sign-in (lib/crm/access.ts).
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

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

export const LEADS_DIR = process.env.LEADS_DIR || (process.env.NODE_ENV === "production" ? "/data/leads" : path.join(process.cwd(), ".data", "leads"));
const FILE = () => path.join(LEADS_DIR, "leads.json");
/** More than a small firm will ever hold; it only stops the file growing without bound. */
export const MAX_LEADS = 2000;

export const validId = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9]{12}$/.test(id);
const newId = () => Array.from(randomBytes(12), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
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

async function read(): Promise<Lead[]> {
  let raw: string;
  try {
    raw = await fs.readFile(FILE(), "utf8");
  } catch (e) {
    // No file yet is an empty board. Anything else (a full disk, a bad mount) must not look empty,
    // or the next save would write over the real file.
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("leads.json is not a list");
  return parsed.filter((l) => l && validId(l.id)).map((l) => ({
    ...blank(),
    ...l,
    // Records from before there was a client board: whoever is already a client belongs on it.
    clientStage: l.clientStage ?? (l.status === "Client" ? "In progress" : ""),
  }));
}

async function write(leads: Lead[]): Promise<void> {
  await fs.mkdir(LEADS_DIR, { recursive: true });
  // Written beside the file and moved into place, so a crash cannot leave half a file.
  const tmp = path.join(LEADS_DIR, `leads.${randomBytes(4).toString("hex")}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(leads, null, 1));
  await fs.rename(tmp, FILE());
}

// Every change reads the file, alters it and writes it back. They run one after another, so two
// saves at once cannot each write over the other's change.
let queue: Promise<unknown> = Promise.resolve();
function change<T>(fn: (leads: Lead[]) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const leads = await read();
    const out = await fn(leads);
    await write(leads);
    return out;
  });
  queue = run.catch(() => {});
  return run;
}

export const list = (): Promise<Lead[]> => queue.then(read);
export const get = (id: string): Promise<Lead | null> => queue.then(read).then((leads) => leads.find((l) => l.id === id) || null);

/** Today's date in London, as "YYYY-MM-DD", for dating a note. */
const londonDay = (at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(at);

export function create(body: Record<string, unknown>): Promise<Lead | null> {
  return change((leads) => {
    if (leads.length >= MAX_LEADS) return null;
    const lead = applyEdits(blank(), body);
    leads.push(lead);
    return lead;
  });
}

/**
 * Changes a lead. A note, if given, goes on the end of its notes on a new line, dated, in the same
 * save, so it cannot be lost to another change made at the same moment. A note that would take the
 * notes past their limit throws a LeadError and nothing is saved.
 */
export function update(id: string, body: Record<string, unknown>, note = ""): Promise<Lead | null> {
  return change((leads) => {
    const lead = leads.find((l) => l.id === id);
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
    return lead;
  });
}

export function remove(id: string): Promise<boolean> {
  return change((leads) => {
    const at = leads.findIndex((l) => l.id === id);
    if (at < 0) return false;
    leads.splice(at, 1);
    return true;
  });
}

/** The person with this email address, if there is one. */
export const byEmail = (leads: Lead[], email: string) => leads.find((l) => l.emails.includes(email.trim().toLowerCase())) ?? null;

/** Adds leads from a file. `ids` says which new id each added lead's old one became, so what was said with them can follow. One whose name is already on the board is left alone, so importing the same file twice adds nothing. */
export function importMany(rows: unknown[]): Promise<{ added: number; skipped: number; ids: Record<string, string> }> {
  return change((leads) => {
    const have = new Set(leads.map((l) => l.name.toLowerCase()));
    const ids: Record<string, string> = {};
    let added = 0, skipped = 0;
    for (const row of rows) {
      if (!row || typeof row !== "object") { skipped++; continue; }
      const lead = applyEdits(blank(), row as Record<string, unknown>);
      if (!lead.name || have.has(lead.name.toLowerCase()) || leads.length >= MAX_LEADS) { skipped++; continue; }
      have.add(lead.name.toLowerCase());
      leads.push(lead);
      if (validId((row as { id?: unknown }).id)) ids[(row as { id: string }).id] = lead.id;
      added++;
    }
    return { added, skipped, ids };
  });
}
