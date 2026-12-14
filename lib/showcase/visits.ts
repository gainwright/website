// Who has opened a showcase and what they did there: when, on what kind of device, which screens
// they reached and which demos they tried. Nothing is stored on the visitor's device and nothing they
// type is kept; a visitor is told apart by a hash of their address and browser that cannot be reversed.
import { createHash, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { validId } from "@/lib/prepitch/store";
import { SHOWCASE_DIR, type Showcase } from "./store";

const DIR = path.join(SHOWCASE_DIR, "visits");
export const MAX_VISITORS = 200;
/** One network address can add only this many visitors, however many browsers it claims to be. */
export const MAX_PER_ADDRESS = 5;
export const DEMOS = ["scheme3d", "table3d", "boardroom", "healthcheck", "chat", "wheel"] as const;

export type Visitor = {
  first: string;
  last: string;
  device: "phone" | "tablet" | "computer";
  /** Screen numbers seen, counted from 1. */
  screens: number[];
  /** How many times each demo was used. */
  tried: Record<string, number>;
  /** The buttons pressed on the last screen. */
  pressed: string[];
  /** A hash of the network address alone, to count visitors from one place. Never shown. */
  from?: string;
};
type Visits = { visitors: Record<string, Visitor> };
export type VisitEvent = { type: "open" } | { type: "screen"; screen: number } | { type: "try"; demo: string } | { type: "press"; label: string };

const fileOf = (id: string) => path.join(DIR, `${id}.json`);
async function read(id: string): Promise<Visits> {
  try {
    const raw = JSON.parse(await fs.readFile(fileOf(id), "utf8"));
    return raw && typeof raw.visitors === "object" && raw.visitors ? raw : { visitors: {} };
  } catch {
    return { visitors: {} };
  }
}

// A secret mixed into every visitor's hash, so the hash cannot be worked back to an address.
let savedSalt = "";
async function saltOf(): Promise<string> {
  if (savedSalt) return savedSalt;
  await fs.mkdir(DIR, { recursive: true });
  const file = path.join(DIR, ".salt");
  try {
    savedSalt = (await fs.readFile(file, "utf8")).trim();
  } catch {
    savedSalt = randomBytes(24).toString("hex");
    await fs.writeFile(file, savedSalt, { flag: "wx" }).catch(async () => (savedSalt = (await fs.readFile(file, "utf8")).trim()));
  }
  return savedSalt;
}

export function deviceOf(agent: string): Visitor["device"] {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(agent)) return "tablet";
  return /Mobi|iPhone|Android/i.test(agent) ? "phone" : "computer";
}

/**
 * Turns what the page sent into an event we know, or nothing. A pressed button must be one of the
 * showcase's own closing buttons, so no text of a visitor's choosing is ever kept or read back.
 */
export function readEvent(body: unknown, showcase: Showcase): VisitEvent | null {
  const screens = showcase.screens.length;
  const labels = showcase.screens.flatMap((s) => (s.kind === "outro" ? s.ctas.map((c) => c.label) : []));
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (b.type === "open") return { type: "open" };
  if (b.type === "screen" && Number.isInteger(b.screen) && (b.screen as number) >= 1 && (b.screen as number) <= screens) return { type: "screen", screen: b.screen as number };
  if (b.type === "try" && typeof b.demo === "string" && (DEMOS as readonly string[]).includes(b.demo)) return { type: "try", demo: b.demo };
  if (b.type === "press" && typeof b.label === "string" && labels.includes(b.label.trim())) return { type: "press", label: b.label.trim() };
  return null;
}

// One write at a time for each showcase, so two events arriving together cannot lose one.
const queue = new Map<string, Promise<unknown>>();

/** Records one event. Says whether this visitor is new, so the first open can be announced. */
export function record(id: string, who: { address: string; agent: string }, event: VisitEvent, now = new Date()): Promise<{ isNew: boolean; visitor: Visitor | null }> {
  if (!validId(id)) return Promise.resolve({ isNew: false, visitor: null });
  const run = (queue.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
    const hash = (text: string) => createHash("sha256").update(`${salt}|${id}|${text}`).digest("hex").slice(0, 16);
    const salt = await saltOf();
    const key = hash(`${who.address}|${who.agent}`);
    const from = hash(who.address);
    const visits = await read(id);
    let v = visits.visitors[key];
    const isNew = !v;
    if (!v) {
      const all = Object.entries(visits.visitors);
      if (all.filter(([, x]) => x.from === from).length >= MAX_PER_ADDRESS) return { isNew: false, visitor: null };
      // When the record is full, a visitor who only opened the page makes way, oldest first. One who
      // went further is never dropped, so a flood of made-up visitors cannot wipe out the real ones.
      if (all.length >= MAX_VISITORS) {
        const idle = all.filter(([, x]) => x.screens.length <= 1 && !Object.keys(x.tried).length && !x.pressed.length).sort((a, b) => a[1].last.localeCompare(b[1].last))[0];
        if (!idle) return { isNew: false, visitor: null };
        delete visits.visitors[idle[0]];
      }
      v = visits.visitors[key] = { first: now.toISOString(), last: now.toISOString(), device: deviceOf(who.agent), screens: [1], tried: {}, pressed: [], from };
    }
    v.last = now.toISOString();
    if (event.type === "screen" && !v.screens.includes(event.screen)) v.screens = [...v.screens, event.screen].sort((a, b) => a - b);
    if (event.type === "try") v.tried[event.demo] = Math.min(999, (v.tried[event.demo] || 0) + 1);
    if (event.type === "press" && !v.pressed.includes(event.label) && v.pressed.length < 6) v.pressed.push(event.label);
    await fs.mkdir(DIR, { recursive: true });
    const tmp = `${fileOf(id)}.${randomBytes(4).toString("hex")}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(visits));
    await fs.rename(tmp, fileOf(id));
    return { isNew, visitor: v };
  });
  queue.set(id, run);
  return run;
}

/** The visits to one showcase, newest first, with each screen named. */
export async function visitsTo(showcase: Showcase) {
  const all = Object.values((await read(showcase.id)).visitors).sort((a, b) => b.last.localeCompare(a.last));
  return {
    visitors: all.length,
    firstOpened: all.length ? all.map((v) => v.first).sort()[0] : null,
    lastSeen: all.length ? all[0].last : null,
    visits: all.map((v) => ({
      firstOpened: v.first,
      lastSeen: v.last,
      device: v.device,
      screensSeen: `${v.screens.length} of ${showcase.screens.length}`,
      reachedTheEnd: v.screens.includes(showcase.screens.length),
      screens: v.screens.map((n) => `${n}. ${showcase.screens[n - 1]?.title || "(removed)"}`),
      tried: v.tried,
      pressed: v.pressed,
    })),
  };
}

export async function clearVisits(id: string): Promise<void> {
  if (validId(id)) await fs.rm(fileOf(id), { force: true });
}
