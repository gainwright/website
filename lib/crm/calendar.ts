// Don's week, each call linked to the person it is with. Copies that his calendar sync makes of his other
// calendars show only as "Busy" unless they are with someone in the CRM: some are not Gainwright business,
// and nothing on a copy says which. The words are withheld here, not hidden on the page.
import { list, type Lead } from "@/lib/leads/store";
import { syncBooked, type Kind } from "./conversations";
import { errorLabel } from "@/lib/db/client";
import { calendarLinks } from "@/lib/db/schema";
import { db } from "./db";
import { CalendarError, calendars, google, setup, type Calendar } from "./google";

export const ZONE = "Europe/London";
const COPY = /synced by SYNCDATE/i;
const CALENDLY = /https:\/\/calendly\.com\/(?:reschedulings|cancellations)\/[\w-]+/g;
const LOOK_AHEAD = 60; // days of booked calls kept on people's pages

type Time = { dateTime?: string; date?: string };
export type GoogleEvent = {
  id: string; status?: string; summary?: string; description?: string; location?: string; htmlLink?: string; hangoutLink?: string; eventType?: string;
  transparency?: string; recurringEventId?: string; start: Time; end: Time; attendees?: { email?: string; self?: boolean; responseStatus?: string; resource?: boolean }[];
};
export type View = {
  id: string; calendar: string; title: string; start: string; end: string; allDay: boolean; busy: boolean; free: boolean; repeats: boolean;
  person: string; link: string; open: string; reschedule: string; cancel: string;
  /** Why it cannot be moved or cancelled here: a copy, booked through Calendly, has guests, or a calendar we can only read. Empty if it can. */
  fixed: "" | "copy" | "calendly" | "guests" | "readonly";
};

// Which person an event is with, when Don has said so. An empty id means "no one", whatever the title says.
const links = async () => Object.fromEntries((await (await db()).select().from(calendarLinks)).map((l) => [l.event, l.personId ?? ""]));
async function linkTo(event: string, who: string) {
  const personId = who || null;
  await (await db()).insert(calendarLinks).values({ event, personId }).onConflictDoUpdate({ target: calendarLinks.event, set: { personId } });
}
const keyOf = (calendar: string, e: GoogleEvent) => `${calendar}|${e.recurringEventId || e.id}`;

/* London time */
const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const londonOf = (d: Date) => {
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
/** The moment a London clock shows this. */
export function fromLondon(local: string): Date {
  const guess = Date.parse(`${local}:00Z`);
  return new Date(guess - (Date.parse(`${londonOf(new Date(guess))}:00Z`) - guess));
}
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const plain = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
/** Who an event is with: whoever Don picked, then a guest's address, then a full name in the title. A first name alone is not enough. */
function personFor(e: GoogleEvent, picked: string | undefined, people: Lead[]): string {
  if (picked !== undefined) return people.some((p) => p.id === picked) ? picked : "";
  const guests = (e.attendees ?? []).filter((a) => !a.self && a.email).map((a) => a.email!.toLowerCase());
  const byAddress = people.find((p) => p.emails.some((m) => guests.includes(m)));
  if (byAddress) return byAddress.id;
  const title = plain(e.summary ?? "");
  const named = people.filter((p) => plain(p.name).trim().includes(" ") && title.includes(plain(p.name)));
  return named.length === 1 ? named[0].id : "";
}
const https = (s: string | undefined) => (s && /^https:\/\/[^\s]{1,480}$/.test(s) ? s : "");
const isCopy = (e: GoogleEvent) => COPY.test(e.description ?? "");
const calendly = (e: GoogleEvent) => (e.description ?? "").match(CALENDLY) ?? [];
const fixedBy = (e: GoogleEvent, writable: boolean): View["fixed"] =>
  !writable ? "readonly" : isCopy(e) ? "copy" : calendly(e).length ? "calendly" : (e.attendees ?? []).some((a) => !a.self && !a.resource) ? "guests" : "";

function view(e: GoogleEvent, calendar: string, writable: boolean, person: string): View {
  const allDay = !e.start.dateTime, copy = isCopy(e), busy = copy && !person, booking = busy ? [] : calendly(e);
  const video = `${e.location ?? ""} ${e.description ?? ""}`.match(/https:\/\/(?:meet\.google\.com|calendly\.com\/events|[\w.-]*zoom\.us|teams\.microsoft\.com)\/[^\s<>"]+/)?.[0];
  return {
    id: e.id, calendar, title: busy ? "Busy" : (e.summary || "No title").slice(0, 200),
    start: allDay ? e.start.date! : new Date(e.start.dateTime!).toISOString(), end: allDay ? e.end.date! : new Date(e.end.dateTime!).toISOString(),
    allDay, busy, free: e.transparency === "transparent", repeats: !!e.recurringEventId, person,
    link: busy ? "" : https(e.hangoutLink) || https(video), open: https(e.htmlLink),
    reschedule: booking.find((u) => u.includes("/reschedulings/")) ?? "", cancel: booking.find((u) => u.includes("/cancellations/")) ?? "",
    fixed: fixedBy(e, writable),
  };
}

async function eventsIn(calendar: string, from: Date, to: Date): Promise<GoogleEvent[]> {
  const out: GoogleEvent[] = [];
  let next = "";
  do {
    const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250", ...(next && { pageToken: next }) });
    const page = await google<{ items?: GoogleEvent[]; nextPageToken?: string }>("GET", `/calendars/${encodeURIComponent(calendar)}/events?${q}`);
    if (!page) throw new CalendarError("One of your calendars is no longer shared with the CRM. Check Calendar settings.", 409);
    out.push(...(page.items ?? []));
    next = page.nextPageToken ?? "";
  } while (next);
  return out.filter((e) => e.status !== "cancelled" && e.eventType !== "workingLocation" && !e.attendees?.some((a) => a.self && a.responseStatus === "declined"));
}

/** Everything in the chosen calendars between two moments. The same thing in two calendars shows once, the original before a copy. */
async function between(from: Date, to: Date, all: Calendar[]): Promise<View[]> {
  const chosen = (await setup()).calendars;
  const [people, picked, ...found] = await Promise.all([list(), links(), ...chosen.map((c) => eventsIn(c, from, to))] as [Promise<Lead[]>, Promise<Record<string, string>>, ...Promise<GoogleEvent[]>[]]);
  const rows = found.flatMap((events, i) => events.map((e) => ({ e, calendar: chosen[i] }))).sort((a, b) => Number(isCopy(a.e)) - Number(isCopy(b.e)));
  const seen = new Set<string>(), out: View[] = [];
  for (const { e, calendar } of rows) {
    const moment = (t: Time) => t.date ?? new Date(t.dateTime!).toISOString();
    const same = `${moment(e.start)}|${moment(e.end)}|${plain(e.summary ?? "")}`;
    if (isCopy(e) && seen.has(same)) continue;
    seen.add(same);
    out.push(view(e, calendar, !!all.find((c) => c.id === calendar)?.writable, personFor(e, picked[keyOf(calendar, e)], people)));
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** The week with this day in it, Monday to Sunday. */
export async function week(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(Date.parse(day))) throw new CalendarError("That is not a date.");
  const monday = addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  const all = await calendars();
  return { monday, calendars: all, events: await between(fromLondon(`${monday}T00:00`), fromLondon(`${addDays(monday, 7)}T00:00`), all) };
}

/* people's pages */
const state = globalThis as { __crmSynced?: number; __crmSyncing?: Promise<void> | null };
async function syncNow() {
  const from = new Date(), to = new Date(from.getTime() + LOOK_AHEAD * 864e5);
  const wanted = (await between(from, to, await calendars()))
    .filter((v) => v.person && !v.allDay && !v.free && v.start > from.toISOString())
    .map((v) => ({ personId: v.person, at: v.start, kind: (v.link || /\bcall\b/i.test(v.title) ? "Call" : "Meeting") as Kind, title: v.title, link: v.link, source: `calendar:${v.id}` }));
  await syncBooked(wanted, from.toISOString(), to.toISOString());
  state.__crmSynced = Date.now();
}
/** Puts booked calls on people's pages, and takes off ones that are gone. At most every five minutes unless something has just changed. */
export async function syncCalls(force = false): Promise<void> {
  if (!(await setup()).connected) return;
  if (!force && Date.now() - (state.__crmSynced ?? 0) < 300_000) return;
  if (state.__crmSyncing && !force) return state.__crmSyncing;
  await state.__crmSyncing?.catch(() => {});
  const run = syncNow().finally(() => {
    if (state.__crmSyncing === run) state.__crmSyncing = null;
  });
  state.__crmSyncing = run;
  return run;
}
/** The same, for a page that must not wait long or fail because Google is slow. */
export const syncQuietly = (force = false) => Promise.race([syncCalls(force).catch((e) => console.error("Calendar sync failed:", errorLabel(e))), new Promise<void>((done) => setTimeout(done, 3000).unref?.())]);

/* changes */
const text = (v: unknown, name: string, most: number) => {
  if (v !== undefined && typeof v !== "string") throw new CalendarError(`${name} must be text.`);
  const s = (v ?? "").trim();
  if (s.length > most) throw new CalendarError(`${name} is too long.`);
  return s;
};
function times(body: Record<string, unknown>) {
  const { start, minutes } = body;
  if (typeof start !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) || isNaN(Date.parse(`${start}:00Z`))) throw new CalendarError("Say when it starts.");
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 5 || minutes > 1440) throw new CalendarError("Say how long it is.");
  const from = fromLondon(start);
  return { start: { dateTime: from.toISOString(), timeZone: ZONE }, end: { dateTime: new Date(from.getTime() + minutes * 60_000).toISOString(), timeZone: ZONE } };
}
async function personIn(body: Record<string, unknown>): Promise<string> {
  const id = text(body.person, "Person", 40);
  if (id && !(await list()).some((p) => p.id === id)) throw new CalendarError("That person is not in the CRM.");
  return id;
}
async function writable(calendar: unknown): Promise<string> {
  if (typeof calendar !== "string" || !(await setup()).calendars.includes(calendar) || !(await calendars()).some((c) => c.id === calendar && c.writable)) throw new CalendarError("The CRM cannot change that calendar.");
  return calendar;
}
const at = (calendar: string, id = "") => `/calendars/${encodeURIComponent(calendar)}/events${id ? `/${encodeURIComponent(id)}` : ""}`;

/** Puts a call in the calendar. No one is invited: the CRM never sends anything. */
export async function add(body: Record<string, unknown>) {
  const calendar = await writable(body.calendar), when = times(body), person = await personIn(body);
  const summary = text(body.title, "The title", 200), description = text(body.notes, "The note", 2000);
  if (!summary) throw new CalendarError("Give it a title.");
  const meet = body.meet === true;
  const made = await google<GoogleEvent>("POST", `${at(calendar)}?sendUpdates=none${meet ? "&conferenceDataVersion=1" : ""}`, {
    summary, ...(description && { description }), ...when,
    ...(meet && { conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } }),
  });
  if (!made) throw new CalendarError("That calendar is no longer there.", 404);
  if (person) await linkTo(keyOf(calendar, made), person);
  await syncQuietly(true);
}
async function eventAt(calendar: unknown, id: unknown): Promise<{ calendar: string; e: GoogleEvent }> {
  if (typeof id !== "string" || !/^[\w@.-]{1,1024}$/.test(id) || typeof calendar !== "string" || !(await setup()).calendars.includes(calendar)) throw new CalendarError("That is no longer in the calendar.", 404);
  const e = await google<GoogleEvent>("GET", at(calendar, id));
  if (!e || e.status === "cancelled") throw new CalendarError("That is no longer in the calendar.", 404);
  return { calendar, e };
}
// Checked against the event as Google has it now, not as the page last saw it.
async function movable(calendar: string, e: GoogleEvent) {
  if (fixedBy(e, (await calendars()).some((c) => c.id === calendar && c.writable))) throw new CalendarError("That one has to be changed where it was booked.");
}
/** Moves or renames an event, and says who it is with. Only the last of these is allowed for one that is a copy or has guests. */
export async function change(body: Record<string, unknown>) {
  const { calendar, e } = await eventAt(body.calendar, body.id);
  const patch: Record<string, unknown> = {};
  if (body.start !== undefined) Object.assign(patch, times(body));
  if (body.title !== undefined && !(patch.summary = text(body.title, "The title", 200))) throw new CalendarError("Give it a title.");
  const person = body.person === undefined ? null : await personIn(body);
  if (Object.keys(patch).length) {
    await movable(calendar, e);
    if (!(await google("PATCH", `${at(calendar, e.id)}?sendUpdates=none`, patch))) throw new CalendarError("That is no longer in the calendar.", 404);
  }
  if (person !== null) await linkTo(keyOf(calendar, e), person);
  await syncQuietly(true);
}
/** Takes an event out of the calendar. For one that repeats, only that day's. */
export async function cancel(calendarId: unknown, id: unknown) {
  const { calendar, e } = await eventAt(calendarId, id);
  await movable(calendar, e);
  await google("DELETE", `${at(calendar, e.id)}?sendUpdates=none`);
  await syncQuietly(true);
}
