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

// A few wrong keys and the door shuts for a while. Held in memory, so it resets on restart.
const tries = new Map<string, number[]>();
export function tooManyTries(address: string): boolean {
  const now = Date.now(), recent = (tries.get(address) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (tries.size > 5000) tries.clear();
  recent.push(now);
  tries.set(address, recent);
  return recent.length > 8;
}
export function clientAddress(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",").map((p) => p.trim()).filter(Boolean);
  return forwarded[forwarded.length - 1] || "unknown";
}
