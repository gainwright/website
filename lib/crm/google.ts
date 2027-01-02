// The CRM's own link to Google Calendar: the app's client file, Don's permission, and the requests.
// Both are uploaded or granted in the browser and kept in the database, in
// crm_settings. Nothing here is ever sent to the page, and the CRM's own backup leaves it out.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { origin } from "@/lib/mcp/config";
import { setting } from "./db";

type Saved = { clientId?: string; clientSecret?: string; refreshToken?: string; account?: string; calendars?: string[]; lapsed?: boolean };
const store = setting<Saved>("google", () => ({}), (v): v is Saved => !!v && typeof v === "object" && !Array.isArray(v));

const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const REVOKE = "https://oauth2.googleapis.com/revoke";
const API = "https://www.googleapis.com/calendar/v3";
const SCOPES = ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.calendarlist.readonly"];
export const STATE_COOKIE = "gw_crm_google";

/** Something Don can put right, in words for the page. */
export class CalendarError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}
export type Calendar = { id: string; name: string; primary: boolean; writable: boolean };

// The short-lived token is only ever in memory. `for` ties it to the permission it came from.
const held = globalThis as { __crmGoogle?: { token: string; until: number; for: string } | null };

export const redirectUri = (req: Request) => `${origin(req)}/api/crm/calendar/callback`;
export async function setup() {
  const s = await store.read();
  return { client: !!s.clientId, connected: !!s.refreshToken && !s.lapsed, lapsed: !!s.lapsed, account: s.account ?? "", calendars: s.calendars ?? [] };
}

/** Takes the file Google gives for a web application. Only the id and secret are kept; its addresses are not trusted. */
export async function saveClient(file: unknown, redirect: string) {
  const web = (file as { web?: Record<string, unknown> } | null)?.web;
  if (!web && (file as { installed?: unknown } | null)?.installed) throw new CalendarError("That file is for a desktop app. In Google, create the client again and choose Web application.");
  const id = web?.client_id, secret = web?.client_secret, uris = web?.redirect_uris;
  if (typeof id !== "string" || !/^[\w.-]{10,200}\.apps\.googleusercontent\.com$/.test(id)) throw new CalendarError("That is not the client file from Google. It is called client_secret_….json.");
  if (typeof secret !== "string" || !/^[\w-]{10,200}$/.test(secret)) throw new CalendarError("That file has no secret in it. Google only gives it once: add a new secret to the client and download the file again.");
  if (!Array.isArray(uris) || !uris.includes(redirect)) throw new CalendarError(`In Google, add this as an authorised redirect URI, then download the file again: ${redirect}`);
  await store.change((s) => {
    for (const k of Object.keys(s)) delete s[k as keyof Saved];
    Object.assign(s, { clientId: id, clientSecret: secret });
  });
}

/** Where to send Don to give permission, and the one-time value that must come back with him. */
export async function startConnect(req: Request) {
  const { clientId } = await store.read();
  if (!clientId) throw new CalendarError("Add the client file first.");
  const state = randomBytes(24).toString("base64url");
  const url = `${AUTH}?${new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri(req), response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", state })}`;
  return { url, state };
}
export function stateMatches(req: Request, given: string): boolean {
  const kept = (req.headers.get("cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(`${STATE_COOKIE}=`))?.slice(STATE_COOKIE.length + 1) || "";
  const a = Buffer.from(kept), b = Buffer.from(given);
  return a.length === 32 && a.length === b.length && timingSafeEqual(a, b);
}

const DOWN = "Google Calendar did not answer. Try again in a moment.";
async function ask(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new CalendarError(DOWN, 502);
  }
}
const form = (body: Record<string, string>): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body).toString() });

export async function finishConnect(req: Request, code: string) {
  const { clientId, clientSecret } = await store.read();
  if (!clientId || !clientSecret) throw new CalendarError("Add the client file first.");
  const res = await ask(TOKEN, form({ client_id: clientId, client_secret: clientSecret, code, grant_type: "authorization_code", redirect_uri: redirectUri(req) }));
  const t = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string };
  if (!res.ok || !t.access_token || !t.refresh_token) {
    console.error("Google refused the calendar sign-in:", res.status, t.error);
    throw new CalendarError(t.error === "invalid_client" ? "Google did not accept the client file. Download it again and upload it." : "Google did not finish the sign-in. Try Connect again.");
  }
  // Google lets people untick what they do not want to give.
  if (!SCOPES.every((s) => (t.scope || "").split(" ").includes(s))) throw new CalendarError("Tick both boxes when Google asks what the CRM may do, then try Connect again.");
  const list = await calendarsWith(t.access_token);
  const main = list.find((c) => c.primary);
  await store.change((s) => {
    const chosen = (s.calendars ?? []).filter((id) => list.some((c) => c.id === id));
    Object.assign(s, { refreshToken: t.refresh_token, account: main?.id ?? "", lapsed: false, calendars: chosen.length ? chosen : list.filter((c) => c.writable).map((c) => c.id) });
  });
  held.__crmGoogle = { token: t.access_token, until: Date.now() + (t.expires_in ?? 3600) * 1000, for: t.refresh_token };
}

/** Forgets the permission here and tells Google to end it. The client file stays. */
export async function disconnect() {
  const { refreshToken } = await store.read();
  await store.change((s) => {
    delete s.refreshToken;
    delete s.lapsed;
    delete s.account;
    delete s.calendars;
  });
  held.__crmGoogle = null;
  if (refreshToken) await ask(REVOKE, form({ token: refreshToken })).catch(() => {});
}

async function token(fresh = false): Promise<string> {
  const { clientId, clientSecret, refreshToken, lapsed } = await store.read();
  if (!clientId || !clientSecret || !refreshToken || lapsed) throw new CalendarError("Connect Google Calendar first.", 409);
  const access = held.__crmGoogle;
  if (!fresh && access && access.for === refreshToken && access.until > Date.now() + 60_000) return access.token;
  const res = await ask(TOKEN, form({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }));
  const t = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (t.error === "invalid_grant") {
    await store.change((s) => {
      if (s.refreshToken === refreshToken) s.lapsed = true;
    });
    throw new CalendarError("Google has ended the CRM's access. Connect it again.", 409);
  }
  if (!res.ok || !t.access_token) {
    console.error("Google refused a calendar token:", res.status, t.error);
    throw new CalendarError(DOWN, 502);
  }
  held.__crmGoogle = { token: t.access_token, until: Date.now() + (t.expires_in ?? 3600) * 1000, for: refreshToken };
  return t.access_token;
}

/** One request to the Calendar API. Null when it answers that the thing is not there. */
export async function google<T>(method: string, path: string, body?: unknown, using?: string): Promise<T | null> {
  const send = (t: string) => ask(`${API}${path}`, { method, headers: { Authorization: `Bearer ${t}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let res = await send(using ?? (await token()));
  if (res.status === 401 && !using) res = await send(await token(true));
  if (res.status === 404 || res.status === 410) return null;
  if (res.status === 204) return {} as T;
  if (!res.ok) {
    const why = ((await res.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } }).error;
    console.error("Google Calendar refused a request:", method, res.status, why?.errors?.[0]?.reason);
    if (why?.errors?.[0]?.reason === "accessNotConfigured") throw new CalendarError("Turn on the Google Calendar API for the project in Google, wait a minute, then try again.");
    throw new CalendarError(res.status === 403 && method !== "GET" ? "Google says the CRM may not change that calendar." : DOWN, 502);
  }
  return (await res.json()) as T;
}

type ListEntry = { id: string; summary?: string; summaryOverride?: string; primary?: boolean; accessRole?: string };
async function calendarsWith(using?: string): Promise<Calendar[]> {
  const page = await google<{ items?: ListEntry[] }>("GET", "/users/me/calendarList?maxResults=250", undefined, using);
  return (page?.items ?? []).filter((c) => c.accessRole !== "freeBusyReader").map((c) => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, primary: !!c.primary, writable: c.accessRole === "owner" || c.accessRole === "writer" }));
}
export const calendars = () => calendarsWith();
export async function chooseCalendars(ids: unknown) {
  const known = (await calendars()).map((c) => c.id);
  if (!Array.isArray(ids) || !ids.length || !ids.every((id) => known.includes(id))) throw new CalendarError("Tick at least one calendar.");
  await store.change((s) => void (s.calendars = [...new Set(ids as string[])]));
}
