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

// A few wrong keys and the door shuts for a while. Counted per visitor address and, because an
// address can be faked by anyone who reaches the server directly, across everyone as well.
// Held in memory, so it resets on restart.
const WINDOW_MS = 15 * 60 * 1000, MAX_PER_ADDRESS = 8, MAX_OVERALL = 40;
const fails = new Map<string, number[]>();
let allFails: number[] = [];
/** True while sign-in is shut, for this address or for everyone. */
export function lockedOut(address: string): boolean {
  const now = Date.now(), fresh = (t: number) => now - t < WINDOW_MS;
  allFails = allFails.filter(fresh);
  return allFails.length >= MAX_OVERALL || (fails.get(address) || []).filter(fresh).length >= MAX_PER_ADDRESS;
}
export function recordFailure(address: string): void {
  const now = Date.now(), fresh = (t: number) => now - t < WINDOW_MS;
  // Drop addresses with nothing recent, so the table cannot grow without bound.
  if (fails.size > 2000) for (const [key, times] of fails) if (!times.some(fresh)) fails.delete(key);
  if (fails.size > 4000) for (const key of fails.keys()) { fails.delete(key); if (fails.size <= 2000) break; }
  fails.set(address, [...(fails.get(address) || []).filter(fresh), now]);
  allFails.push(now);
}
export function clientAddress(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",").map((p) => p.trim()).filter(Boolean);
  return forwarded[forwarded.length - 1] || "unknown";
}
