// Crashes on admin.gainwright.ai: the CRM, the editors and Claude's connector. What they hold is about real
// people, so a report never says what the error said. It has the page's route, the kind of error and where in
// our code it happened, and nothing else. Don asked for these on 29 December 2026.
import { randomUUID } from "node:crypto";
import { POSTHOG_KEY } from "@/lib/stats";
import { frames, one, page, post, type Frame } from "./server";

type Asked = { headers: Headers | Record<string, string | string[] | undefined> };

const ADMIN = () => (process.env.ADMIN_HOST || "admin.gainwright.ai").toLowerCase().replace(/:\d+$/, "");
const hostOf = ({ headers }: Asked) => (headers instanceof Headers ? headers.get("host") || "" : one(headers.host)).toLowerCase().replace(/:\d+$/, "");

/** An error's own name ("TypeError"). Anything that is not a plain name could be words, so it is dropped. */
const kindOf = (name: unknown) => (typeof name === "string" && /^[A-Za-z]{1,40}$/.test(name) ? name : "Error");
/** A system error's code ("ENOENT", "ERR_INVALID_ARG_TYPE"): it says why, and never whose. */
const codeOf = (code: unknown) => (typeof code === "string" && /^[A-Z][A-Z0-9_]{1,40}$/.test(code) ? code : "");

/** Every word in the routes a `catch` reports from. Anything else in an address could be a person's id, so it is sent as [id]. */
const WORDS = new Set("api crm leads import people conversations suggestions backup calendar connect callback client events login password mcp".split(" "));
export const routeOf = (url: string) => new URL(url).pathname.split("/").map((part) => (!part || WORDS.has(part) ? part : "[id]")).join("/");

type Broke = { type: string; value: string; frames: Frame[] };

/** What may be said of an error on the server, and of what caused it. The stack begins with the message, so that comes off first. */
function brokenBy(error: unknown): Broke[] {
  const out: Broke[] = [];
  for (let e: unknown = error; e != null && out.length < 4; ) {
    const known = e instanceof Error ? e : null;
    const stack = known?.stack ?? "";
    const said = known?.message ?? "";
    const from = said ? stack.indexOf(said) : -1;
    out.push({ type: kindOf(known?.name), value: codeOf((known as { code?: unknown } | null)?.code), frames: frames(from === -1 ? stack : stack.slice(from + said.length)) });
    e = known?.cause;
  }
  return out;
}

export function privateEvent(errors: Broke[], path: string, side: "server" | "browser") {
  const host = ADMIN();
  return {
    api_key: POSTHOG_KEY,
    event: "$exception",
    distinct_id: randomUUID(),
    properties: {
      $exception_list: errors.map(({ type, value, frames }) => ({ type, value: value || "Message left out: private page", mechanism: { handled: false, synthetic: false }, stacktrace: { type: "raw", frames } })),
      $exception_level: "error",
      $process_person_profile: false,
      $geoip_disable: true,
      $host: host,
      $pathname: path,
      $current_url: `https://${host}${path}`,
      side,
    },
  };
}

/**
 * Tells PostHog that something on the admin address broke on the server. Also for a `catch` that answers the
 * person itself, which Next.js never hears about. `route` is the file's route (/api/crm/people/[id]), never the
 * address asked for. The "Don't count my visits" cookie is about visits to the public site, so it has no say here.
 */
export async function reportPrivateCrash(error: unknown, asked: Asked, route: string, send: typeof fetch = fetch): Promise<void> {
  if (hostOf(asked) !== ADMIN()) return;
  await post(privateEvent(brokenBy(error), page(route), "server"), send);
}

/** For the `catch` of a route that has the request to hand. Nobody waits for it. */
export const tellPrivately = (error: unknown, req: Request): void => void reportPrivateCrash(error, req, routeOf(req.url));

const PAGES = ["/", "/leads", "/before/admin", "/proposals/admin"];
type Told = { page?: unknown; type?: unknown; frames?: unknown };

/** The same for a crash in the browser, told by public/leads/crash.js. Every part is checked: only our own scripts and plain names pass. */
export async function reportPrivateBrowserCrash(told: Told, asked: Asked, send: typeof fetch = fetch): Promise<void> {
  if (hostOf(asked) !== ADMIN()) return;
  const list = Array.isArray(told.frames) ? told.frames.slice(0, 30) : [];
  const ours: Frame[] = [];
  for (const f of list as Record<string, unknown>[]) {
    if (!f || typeof f.file !== "string" || !/^\/(leads|before)\/[a-z-]{1,30}\.js$/.test(f.file) || !Number.isInteger(f.line) || !Number.isInteger(f.col)) continue;
    ours.push({ platform: "custom", lang: "javascript", function: typeof f.fn === "string" && /^[\w$.<> ]{1,60}$/.test(f.fn) ? f.fn : "?", filename: f.file, lineno: f.line, colno: f.col, resolved: true, in_app: true });
  }
  await post(privateEvent([{ type: kindOf(told.type), value: "", frames: ours.reverse() }], PAGES.find((p) => p === told.page) ?? "/", "browser"), send);
}
