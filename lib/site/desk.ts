import { JOBS } from "./jobs";

/** The builder whose site it is, and the recruiter's client. Made up, like everyone below. */
export const CLIENT = "Thornmere";
/** From applying to starting. A client sees someone from "sent" on. */
export type Stage = "in" | "short" | "sent" | "booked" | "placed";
export type Person = {
  id: string;
  /** Which job, counting from 1 as the page does. */
  job: number;
  name: string;
  miles?: number;
  ticket: "ok" | "expired" | "booked" | "none";
  until?: string;
  /** When they can start, and whether that is soon enough. */
  free: string;
  onTime: boolean;
  years?: number;
  /** Has been round the site on the candidate's side. */
  stood: boolean;
  /** Seconds it took to land the crane's load, if they had a go. */
  landed?: number;
  stage: Stage;
  slot?: string;
  /** Whoever is looking at the page, once they have applied. */
  mine?: boolean;
};

/** What each job is worth to the recruiter: their margin a day, for how many weeks, and how long it has been open. */
const TERMS: Record<string, { margin: number; weeks: number; open: number }> = {
  digger: { margin: 32, weeks: 16, open: 6 },
  manager: { margin: 55, weeks: 40, open: 11 },
  electrician: { margin: 34, weeks: 20, open: 9 },
  scaffolder: { margin: 36, weeks: 12, open: 16 },
  fixer: { margin: 33, weeks: 10, open: 4 },
  crane: { margin: 45, weeks: 30, open: 19 },
};
export const terms = (job: number) => {
  const t = TERMS[JOBS[job - 1].id];
  return { ...t, worth: t.margin * 5 * t.weeks, charge: JOBS[job - 1].pay + t.margin };
};
export const SLOTS = ["Tuesday 8.00", "Tuesday 12.30", "Wednesday 7.30"];

const row = (job: number, name: string, miles: number, years: number, ticket: Person["ticket"], until: string, free: string, onTime: boolean, stood: boolean, stage: Stage = "in", more: Partial<Person> = {}): Person => ({ id: name, job, name, miles, years, ticket, until, free, onTime, stood, stage, ...more });
export const PEOPLE: Person[] = [
  row(1, "Colin Arkley", 8, 14, "ok", "March 2028", "next Monday", true, true),
  row(1, "Dawn Pellow", 21, 6, "ok", "June 2027", "next Monday", true, false),
  row(1, "Reece Tolland", 12, 3, "expired", "October", "tomorrow", true, true),
  row(2, "Farah Whitlock", 17, 11, "ok", "May 2029", "in two weeks", true, true, "booked", { slot: "Tuesday 12.30" }),
  row(2, "Graham Osei", 34, 19, "ok", "January 2028", "in two weeks", true, false, "sent"),
  row(2, "Lewis Carrow", 9, 4, "booked", "", "in a month", false, true),
  row(3, "Priya Hallam", 6, 8, "ok", "August 2028", "next Monday", true, true, "sent"),
  row(3, "Tom Verrall", 15, 5, "ok", "April 2027", "next Monday", true, true, "sent"),
  row(3, "Nick Osgood", 11, 12, "ok", "July 2027", "in three weeks", false, false),
  row(3, "Ellis Marr", 28, 2, "none", "", "now", true, false),
  row(4, "Sean Tarrow", 19, 9, "ok", "February 2028", "now", true, true),
  row(4, "Mina Radcot", 7, 7, "ok", "November 2027", "now", true, false),
  row(4, "Paul Edgeley", 40, 15, "expired", "September", "now", true, false),
  row(5, "Andre Lisle", 13, 10, "ok", "December 2027", "next Monday", true, true),
  row(5, "Carl Brimmer", 5, 6, "ok", "March 2027", "next Monday", true, true),
  row(6, "Hazel Stroud", 24, 13, "ok", "October 2028", "in two weeks", true, false),
  row(6, "Vic Ambrey", 31, 21, "ok", "May 2027", "in six weeks", false, false),
  row(6, "Jamie Coldrick", 10, 2, "booked", "", "in two weeks", true, true, "in", { landed: 41 }),
];

export type Act =
  | { do: "apply"; person: Person }
  | { do: "short"; id: string }
  | { do: "send"; job: number }
  | { do: "book"; id: string; slot: string }
  | { do: "place"; id: string };

/** One move by one of the three sides. A move that makes no sense from where someone is changes nothing. */
export function act(people: Person[], a: Act): Person[] {
  // Applying twice for a job replaces the first go.
  if (a.do === "apply") return [a.person, ...people.filter((p) => !(p.mine && p.job === a.person.job))];
  if (a.do === "send") return people.map((p) => (p.job === a.job && p.stage === "short" ? { ...p, stage: "sent" } : p));
  const who = people.find((p) => p.id === a.id);
  if (!who || filled(people, who.job)) return people;
  const set = (more: Partial<Person>) => people.map((p) => (p === who ? { ...p, ...more } : p));
  if (a.do === "short") return who.stage === "in" ? set({ stage: "short" }) : who.stage === "short" ? set({ stage: "in" }) : people;
  if (a.do === "book") return who.stage === "sent" && free(people).includes(a.slot) ? set({ stage: "booked", slot: a.slot }) : people;
  return who.stage === "booked" ? set({ stage: "placed" }) : people;
}
/** Times the client hasn't given to anyone yet. */
export const free = (people: Person[]) => SLOTS.filter((s) => !people.some((p) => p.slot === s));
export const filled = (people: Person[], job: number) => people.some((p) => p.job === job && p.stage === "placed");
/** Has the ticket and can start when the job does. */
export const ready = (p: Person) => p.ticket === "ok" && p.onTime;

export type Check = { ok: boolean; say: string };
export function checks(p: Person): Check[] {
  const t = JOBS[p.job - 1].ticket;
  const until = p.until ? ` to ${p.until}` : "";
  const list: Check[] = [
    { ok: p.ticket === "ok", say: { ok: `${t} in date${until}`, expired: `${t} ran out in ${p.until}`, booked: `${t} test booked`, none: `No ${t} yet` }[p.ticket] },
    { ok: p.onTime, say: `Free ${p.free}` },
  ];
  if (p.miles !== undefined) list.push({ ok: p.miles <= 30, say: `${p.miles} miles away` });
  list.push({ ok: p.stood, say: p.landed !== undefined ? `Landed the crane load in ${Math.round(p.landed)} seconds` : p.stood ? "Has stood in the job" : "Hasn't looked round yet" });
  return list;
}
const score = (p: Person) => (p.mine ? 100 : 0) + (ready(p) ? 10 : 0) + checks(p).filter((c) => c.ok).length;
/** Everyone for a job, the best first. The order doesn't change as they move along, so nobody jumps from under your finger. */
export const applied = (people: Person[], job: number) => people.filter((p) => p.job === job).sort((a, b) => score(b) - score(a));
/** The ones a client gets to see. */
export const shown = (people: Person[], job: number) => applied(people, job).filter((p) => p.stage === "sent" || p.stage === "booked" || p.stage === "placed");

export type Mood = "done" | "moving" | "late" | "open";
/** Where a job has got to, for the recruiter's list and the markers on the site. */
export function standing(people: Person[], job: number): { say: string; mood: Mood } {
  const l = people.filter((p) => p.job === job);
  const n = (s: Stage) => l.filter((p) => p.stage === s).length;
  const met = l.find((p) => p.stage === "booked");
  if (n("placed")) return { say: "Filled", mood: "done" };
  if (met) return { say: `Interview ${met.slot}`, mood: "moving" };
  if (n("sent")) return { say: `${n("sent")} with ${CLIENT}`, mood: "moving" };
  if (n("short")) return { say: `${n("short")} shortlisted`, mood: "open" };
  return { say: "Nobody sent yet", mood: terms(job).open > 14 ? "late" : "open" };
}
