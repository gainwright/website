// The editor for "Before our call" pages is for us only. One shared key, set as PREPITCH_KEY on the
// server, signs you in; the browser then holds a cookie derived from it.
import { createHash, timingSafeEqual } from "node:crypto";

export const COOKIE = "gw_before";
const KEY = () => process.env.PREPITCH_KEY || "";
const sha = (v: string) => createHash("sha256").update(v).digest();

export const adminEnabled = () => KEY().length >= 12;
export const cookieValue = () => sha(`${KEY()}|before-editor`).toString("hex");
export function keyMatches(given: string): boolean {
  return adminEnabled() && timingSafeEqual(sha(given), sha(KEY()));
}
export function isAdmin(req: Request): boolean {
  if (!adminEnabled()) return false;
  const found = (req.headers.get("cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  return !!found && timingSafeEqual(sha(found.slice(COOKIE.length + 1)), sha(cookieValue()));
}

// A few wrong keys from one address and sign-in shuts for that address for a while. There is no
// limit across all addresses on purpose: it would let anyone lock us out by sending wrong keys.
// The key itself is long and random, so guessing it is not practical at any rate this allows.
// Held in memory, so it resets on restart.
const WINDOW_MS = 15 * 60 * 1000, MAX_PER_ADDRESS = 8;
const fails = new Map<string, number[]>();
const fresh = (t: number) => Date.now() - t < WINDOW_MS;
export function lockedOut(address: string): boolean {
  return (fails.get(address) || []).filter(fresh).length >= MAX_PER_ADDRESS;
}
export function recordFailure(address: string): void {
  // Drop addresses with nothing recent, then the oldest, so the table cannot grow without bound.
  if (fails.size > 2000) for (const [key, times] of fails) if (!times.some(fresh)) fails.delete(key);
  if (fails.size > 4000) for (const key of fails.keys()) { fails.delete(key); if (fails.size <= 2000) break; }
  fails.set(address, [...(fails.get(address) || []).filter(fresh), Date.now()]);
}
/** Takes back the latest count, for a sign-in that is counted before a slow check and then turns out right. */
export function forgiveFailure(address: string): void {
  fails.get(address)?.pop();
}
export function clientAddress(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",").map((p) => p.trim()).filter(Boolean);
  return forwarded[forwarded.length - 1] || "unknown";
}
