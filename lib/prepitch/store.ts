// "Before our call" pages: one small record per prospect, kept as files on the server's data volume.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export type Rec = {
  id: string;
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
export const fileOf = (id: string, name: "record.json" | "video.mp4" | "upload.tmp" | "video.tmp.mp4") => path.join(dirOf(id), name);

/** A readable start and a random end, so a page address cannot be guessed from the business name. */
export function newId(company: string): string {
  const slug = company.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
  const tail = Array.from(randomBytes(8), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  return `${slug || "for-you"}-${tail}`;
}

export function blank(id: string): Rec {
  const now = new Date().toISOString();
  return { id, createdAt: now, updatedAt: now, name: "", first: "", email: "", company: "", business: "", never: "", hours: "", systems: "", tried: "", bringJob: "", bringWhere: "", callAt: "", withLee: false, rescheduleUrl: "", video: "", videoV: 0, sentAt: "", answers: [] };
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
