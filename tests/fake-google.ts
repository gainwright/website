// A small stand-in for Google's sign-in and Calendar API, keeping events in memory. install() answers those
// addresses in place of fetch; anything else goes through as before.
type Event = Record<string, any> & { id: string };
export const fake = {
  lists: [
    { id: "don@gainwright.example", summary: "Gainwright", primary: true, accessRole: "owner" },
    { id: "personal@example.com", summary: "Personal", accessRole: "writer" },
    { id: "holidays@example.com", summary: "Holidays", accessRole: "reader" },
  ],
  events: {} as Record<string, Event[]>,
  scope: "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  revoked: false,
  down: false,
  /** Every request, as "METHOD address". */
  calls: [] as string[],
};
export const event = (id: string, start: string, end: string, summary: string, more: Record<string, unknown> = {}): Event => ({ id, status: "confirmed", summary, start: { dateTime: start }, end: { dateTime: end }, htmlLink: `https://www.google.com/calendar/event?eid=${id}`, ...more });
export const COPIED = "synced by SYNCDATE — syncdate.app";

const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
let made = 0;
function answer(url: URL, method: string, body: string, auth: string): Response {
  if (url.pathname === "/revoke") return reply({});
  if (url.pathname === "/token") {
    const form = new URLSearchParams(body);
    if (form.get("grant_type") === "refresh_token") return fake.revoked ? reply({ error: "invalid_grant" }, 400) : reply({ access_token: "token", expires_in: 3600 });
    return form.get("code") === "good" ? reply({ access_token: "token", refresh_token: "refresh", expires_in: 3600, scope: fake.scope }) : reply({ error: "invalid_grant" }, 400);
  }
  if (auth !== "Bearer token") return reply({ error: {} }, 401);
  if (url.pathname.endsWith("/calendarList")) return reply({ items: fake.lists });
  const [, calendar, id] = url.pathname.match(/\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/)!.map((s) => s && decodeURIComponent(s));
  const all = (fake.events[calendar] ??= []);
  if (method === "POST") {
    const input = JSON.parse(body);
    const e = { ...event(`made${++made}`, "", "", ""), ...input, ...(input.conferenceData && { hangoutLink: "https://meet.google.com/abc-defg-hij" }) };
    all.push(e);
    return reply(e);
  }
  if (!id) {
    const from = Date.parse(url.searchParams.get("timeMin")!), to = Date.parse(url.searchParams.get("timeMax")!), t = (x: { dateTime?: string; date?: string }) => Date.parse(x.dateTime ?? x.date!);
    return reply({ items: all.filter((e) => t(e.end) > from && t(e.start) < to) });
  }
  const e = all.find((x) => x.id === id);
  if (!e) return reply({ error: {} }, 404);
  if (method === "PATCH") Object.assign(e, JSON.parse(body));
  if (method === "DELETE") {
    all.splice(all.indexOf(e), 1);
    return reply(null, 204);
  }
  return reply(e);
}
export function install() {
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    if (!["oauth2.googleapis.com", "www.googleapis.com"].includes(url.host)) return real(input, init);
    fake.calls.push(`${init.method ?? "GET"} ${url}`);
    if (fake.down) throw new TypeError("fetch failed");
    return answer(url, init.method ?? "GET", String(init.body ?? ""), new Headers(init.headers).get("authorization") ?? "");
  }) as typeof fetch;
}
