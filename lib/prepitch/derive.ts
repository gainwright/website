// Turns the booking answers into the first draft of a "Before our call" page.
import { blank, newId, save, type Rec } from "./store";

const line = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const items = (v: unknown) => (Array.isArray(v) ? v.slice(0, 12).map((x) => line(x, 60)).filter(Boolean) : []);
/** "A", "A and B", "A, B and C". */
export function andList(xs: string[]): string {
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

// The job named in question 3, as it reads in "How we would take ... off your desk".
const JOB: Record<string, string> = {
  "Bookkeeping and reconciliation": "reconciliation",
  "Chasing invoices": "invoice chasing",
  "Quoting and proposals": "proposals",
  "Inbox and customer replies": "the inbox",
  "Reports and month end": "month end reporting",
  "Scheduling and admin": "scheduling",
  "Data entry between systems": "data entry",
};
const ACCOUNTS = ["Xero", "QuickBooks", "Sage"], CRM = ["HubSpot", "Salesforce"], OFFICE = ["Google Workspace", "Microsoft 365"];

/** Which of their systems the first job would be built into. */
function where(job: string, systems: string[]): string {
  const pick = (from: string[]) => systems.find((s) => from.includes(s));
  const accounts = pick(ACCOUNTS), crm = pick(CRM), office = pick(OFFICE);
  let found: (string | undefined)[];
  if (job === "Quoting and proposals") found = [crm, accounts ? "your accounts" : undefined];
  else if (job === "Inbox and customer replies" || job === "Scheduling and admin") found = [office, crm];
  else if (job === "Data entry between systems") found = systems.filter((s) => s !== "Spreadsheets").slice(0, 2);
  else found = [accounts, job === "Chasing invoices" ? office : undefined];
  const named = found.filter((s): s is string => !!s);
  return named.length ? andList(named) : "the systems you already run";
}

/** Fills a record from a booking form submission. */
export function fromAnswers(rec: Rec, body: Record<string, unknown>, answers: string[]): Rec {
  rec.name = line(body.name, 120);
  rec.first = rec.name.split(" ")[0] || "";
  rec.email = line(body.email, 254);
  rec.company = line(body.company, 120);
  rec.business = line(body.about, 220);
  const never = line(body.never, 60), neverOther = line(body.neverOther, 120);
  rec.never = never === "Something else" ? neverOther || never : never;
  const week = line(body.week, 30);
  rec.hours = week ? `${week} hours, across everyone who touches it` : "";
  const systems = items(body.systems), systemsOther = line(body.systemsOther, 120);
  rec.systems = andList(systems.map((s) => (s === "Other" ? systemsOther : s)).filter(Boolean));
  const triedOther = line(body.triedOther, 120);
  rec.tried = items(body.tried).map((s) => (s === "Something else" ? triedOther : s)).filter(Boolean).join(", ");
  rec.bringJob = JOB[never] || (never === "Something else" ? neverOther : "");
  rec.bringWhere = where(never, systems);
  rec.answers = answers;
  return rec;
}

/**
 * Called when someone sends the booking form. Always starts a new page: the form is open to anyone,
 * so a submission must never be able to change a page that already exists. Returns the page id.
 */
export async function draftFromBooking(body: Record<string, unknown>, answers: string[], call: { callAt?: string; rescheduleUrl?: string } = {}): Promise<string> {
  const rec = fromAnswers(blank(newId(line(body.company, 120) || line(body.name, 120))), body, answers);
  if (call.callAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(call.callAt)) rec.callAt = call.callAt;
  if (call.rescheduleUrl) rec.rescheduleUrl = call.rescheduleUrl;
  await save(rec);
  return rec.id;
}
