// Who booked, from Calendly. When someone books on /book, the calendar tells the page only the
// booking's address (its invitee URI). With CALENDLY_TOKEN set (a personal access token from Calendly,
// Integrations → API and webhooks), the server reads their name, email, call time and reschedule
// link from that address. Without it, the questions after the booking also ask for name and email.

export const CALENDLY_URL = "https://calendly.com/gainwright/20-minute-call";

/** Only ever an invitee of a booking on Calendly's own API, so the token is never sent anywhere else. */
const INVITEE = /^https:\/\/api\.calendly\.com\/scheduled_events\/([A-Za-z0-9-]{8,64})\/invitees\/[A-Za-z0-9-]{8,64}$/;

export function validInvitee(uri: unknown): uri is string {
  return typeof uri === "string" && INVITEE.test(uri);
}

export const canLookUp = () => !!process.env.CALENDLY_TOKEN;

export type Invitee = { name: string; email: string; callAt: string; rescheduleUrl: string };

/** A time as UK local "YYYY-MM-DDTHH:MM", the form the "Before our call" editor uses. */
export function ukLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

async function get(url: string, token: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { resource?: Record<string, unknown> };
  return body.resource && typeof body.resource === "object" ? body.resource : null;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** The person behind a booking, or null if there is no token, the address is not a booking, or Calendly does not answer. */
export async function lookUpInvitee(uri: unknown): Promise<Invitee | null> {
  const token = process.env.CALENDLY_TOKEN;
  if (!token || !validInvitee(uri)) return null;
  try {
    const eventUri = uri.replace(/\/invitees\/[^/]+$/, "");
    const [invitee, event] = await Promise.all([get(uri, token), get(eventUri, token)]);
    if (!invitee) return null;
    return {
      name: str(invitee.name),
      email: str(invitee.email),
      callAt: event ? ukLocal(str(event.start_time)) : "",
      rescheduleUrl: /^https:\/\/calendly\.com\//.test(str(invitee.reschedule_url)) ? str(invitee.reschedule_url) : "",
    };
  } catch (err) {
    console.error("[calendly] lookup failed:", err);
    return null;
  }
}
