import { randomUUID } from "node:crypto";
import { DEMO_HOST } from "@/lib/demos";
import { POSTHOG_HOST, POSTHOG_KEY, optedOut } from "@/lib/stats";
import { safeWords } from "./words";

export type Asked = { method: string; headers: Record<string, string | string[] | undefined> };
export type Where = { routePath: string; routeType: string };

const PUBLIC_HOSTS = ["gainwright.ai", DEMO_HOST];
/** Ours alone, whichever address they are asked for on: the CRM, the editors, the content of pages, and the connector. */
const PRIVATE = /^\/(leads|mcp|oauth|\.well-known|before\/admin|proposals|api\/(leads|crm|before)|api\/show\/\[id\]\/?$)(\/|$)/;

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
/** Next.js names a route by its file: /app/for/[id]/route is /for/[id]. An id is part of a private link, so the name is what is sent. */
export const page = (routePath: string) => routePath.replace(/^\/app(?=\/)/, "").replace(/\/(page|route)$/, "") || "/";

/** Only a public page, asked for on a public address. The admin address has rules of its own: ./private.ts. */
export function reportable(asked: Asked, where: Where): boolean {
  const host = one(asked.headers.host).toLowerCase().replace(/:\d+$/, "");
  if (!PUBLIC_HOSTS.includes(host) || PRIVATE.test(page(where.routePath))) return false;
  return !optedOut(one(asked.headers.cookie)) && one(asked.headers.dnt) !== "1";
}

export type Frame = Record<string, unknown>;
export function frames(stack: string): Frame[] {
  const out: Frame[] = [];
  for (const line of stack.split("\n")) {
    const m = /^\s*at (?:(.+?) \()?(?:file:\/\/)?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (m) out.push({ platform: "custom", lang: "javascript", function: m[1] || "?", filename: m[2].split(/[?#]/)[0], lineno: Number(m[3]), colno: Number(m[4]), resolved: true, in_app: !/node_modules|^node:/.test(m[2]) });
  }
  // PostHog wants the oldest call first.
  return out.slice(0, 30).reverse();
}

/** The event for an error, with what caused it after it. */
export function crashEvent(error: unknown, asked: Asked, where: Where) {
  const list: Record<string, unknown>[] = [];
  for (let e: unknown = error; e != null && list.length < 4; ) {
    const known = e instanceof Error ? e : null;
    list.push({
      type: known?.name ?? "Error",
      value: safeWords(known ? known.message : String(e)),
      mechanism: { handled: false, synthetic: !known },
      stacktrace: { type: "raw", frames: frames(known?.stack ?? "") },
    });
    e = known?.cause;
  }
  const host = one(asked.headers.host).toLowerCase();
  const path = page(where.routePath);
  return {
    api_key: POSTHOG_KEY,
    event: "$exception",
    distinct_id: randomUUID(),
    properties: {
      $exception_list: list,
      $exception_level: "error",
      $process_person_profile: false,
      $geoip_disable: true,
      $host: host,
      $pathname: path,
      $current_url: `https://${host}${path}`,
      side: "server",
      kind: where.routeType,
      method: asked.method,
    },
  };
}

/** Sends one event. Never throws, and gives up after three seconds. */
export async function post(event: object, send: typeof fetch = fetch): Promise<void> {
  try {
    await send(`${POSTHOG_HOST}/i/v0/e/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // The error itself is already in the server's log.
  }
}

/** Tells PostHog the server failed to answer someone on a public page. */
export async function reportServerCrash(error: unknown, asked: Asked, where: Where, send: typeof fetch = fetch): Promise<void> {
  if (reportable(asked, where)) await post(crashEvent(error, asked, where), send);
}
