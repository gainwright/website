// Until January 2027 the CRM kept everything in files on the data volume. They are read into the database once,
// the first time it is used, and left where they are.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { Tx } from "@/lib/db/client";
import { calendarLinks, conversations, crmSettings, people, suggestions } from "@/lib/db/schema";

const inProduction = process.env.NODE_ENV === "production";
const CRM_DIR = process.env.CRM_DIR || (inProduction ? "/data/crm" : path.join(process.cwd(), ".data", "crm"));
const LEADS_DIR = process.env.LEADS_DIR || (inProduction ? "/data/leads" : path.join(process.cwd(), ".data", "leads"));
type Row = Record<string, unknown>;

/** What a file holds, or null if there never was one. Anything else wrong stops here, so nothing is lost. */
function fileIn(dir: string, name: string): unknown {
  let raw: string;
  try {
    raw = readFileSync(path.join(dir, name), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
  return JSON.parse(raw);
}
function rowsIn(dir: string, name: string): Row[] {
  const rows = fileIn(dir, name) ?? [];
  if (!Array.isArray(rows)) throw new Error(`${name} is not in the shape expected`);
  return rows;
}
function objectIn(name: string): Row | null {
  const found = fileIn(CRM_DIR, name);
  if (found !== null && (typeof found !== "object" || Array.isArray(found))) throw new Error(`${name} is not in the shape expected`);
  return found as Row | null;
}
/** For a few hours these were in a SQLite file of their own; before that, in suggestions.json. */
async function putForward(): Promise<Row[]> {
  const file = path.join(CRM_DIR, "crm.db");
  if (!existsSync(file)) return rowsIn(CRM_DIR, "suggestions.json");
  const { DatabaseSync } = await import("node:sqlite");
  const old = new DatabaseSync(file, { readOnly: true });
  try {
    return old.prepare("SELECT * FROM suggestions ORDER BY rowid").all() as Row[];
  } finally {
    old.close();
  }
}

const words = (v: unknown) => (typeof v === "string" ? v.replace(/\0/g, "") : "");
const moment = (v: unknown) => (typeof v === "string" && !isNaN(Date.parse(v)) ? new Date(v) : undefined);
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && moment(v) ? v : null);
/** Many rows in one go, in parts small enough for one statement. */
async function inParts<T>(rows: T[], save: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += 500) await save(rows.slice(i, i + 500));
}

export async function bringOver(tx: Tx): Promise<void> {
  if ((await tx.select().from(crmSettings).where(eq(crmSettings.key, "brought over"))).length) return;

  const leads = rowsIn(LEADS_DIR, "leads.json").filter((l) => words(l?.id)).map((l) => ({
    id: words(l.id), createdAt: moment(l.createdAt), updatedAt: moment(l.updatedAt), name: words(l.name), company: words(l.company), relationship: words(l.relationship),
    status: typeof l.status === "string" ? l.status : "To send",
    // People from before there was a client board: whoever is already a client belongs on it.
    clientStage: typeof l.clientStage === "string" ? l.clientStage : l.status === "Client" ? "In progress" : "",
    partnerStage: words(l.partnerStage), emails: Array.isArray(l.emails) ? l.emails.map(words).filter(Boolean) : [], phone: words(l.phone), linkedin: words(l.linkedin),
    channel: words(l.channel), notes: words(l.notes), dateSent: day(l.dateSent), followUp: day(l.followUp),
  }));
  const known = new Set(leads.map((l) => l.id));
  // An entry whose person has since been deleted can be opened nowhere, so it stays behind in the file.
  const talks = rowsIn(CRM_DIR, "conversations.json").filter((c) => known.has(words(c.personId))).map((c) => {
    const at = moment(c.at);
    if (!at) throw new Error("conversations.json has an entry with no time");
    return { id: words(c.id), personId: words(c.personId), at, kind: words(c.kind), direction: words(c.direction), title: words(c.title), summary: words(c.summary), link: words(c.link), source: words(c.source), needsReply: !!c.needsReply, createdAt: moment(c.createdAt) };
  });
  const links = Object.entries(objectIn("calendar-links.json") ?? {}).map(([event, who]) => ({ event, personId: known.has(words(who)) ? words(who) : null }));
  const names = (await putForward()).map((s) => ({
    id: words(s.id), createdAt: moment(s.createdAt), name: words(s.name), email: words(s.email), company: words(s.company), why: words(s.why), linkedin: words(s.linkedin), link: words(s.link),
    comment: words(s.comment), message: words(s.message), near: (s.near || null) as "connected" | null, via: words(s.via), role: words(s.role), place: words(s.place), staff: (s.staff || null) as number | null, ignored: !!s.ignored,
  }));

  await inParts(leads, (part) => tx.insert(people).values(part));
  await inParts(talks, (part) => tx.insert(conversations).values(part));
  await inParts(links, (part) => tx.insert(calendarLinks).values(part));
  await inParts(names, (part) => tx.insert(suggestions).values(part));
  for (const [key, name] of [["password", "access.json"], ["google", "google.json"]]) {
    const value = objectIn(name);
    if (value) await tx.insert(crmSettings).values({ key, value });
  }
  const counts = { people: leads.length, conversations: talks.length, calendarLinks: links.length, suggestions: names.length };
  await tx.insert(crmSettings).values({ key: "brought over", value: { at: new Date().toISOString(), ...counts } });
  if (leads.length || names.length) console.log("The CRM's old files are in the database:", JSON.stringify(counts));
}
