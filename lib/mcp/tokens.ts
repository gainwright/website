// Signed, self-contained tokens: registered client ids, sign-in codes, access tokens and the consent
// form's guard. Each is base64url(JSON) + "." + base64url(HMAC), signed with a key for its kind, so one
// kind can never be passed off as another. Nothing about them is stored except used sign-in codes.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { signingKey } from "./config";

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (kind: string, body: string) => createHmac("sha256", signingKey(kind)).update(body).digest();

export type Kind = "client" | "code" | "access" | "consent";

export function seal(kind: Kind, payload: Record<string, unknown>, ttlSeconds?: number): string {
  const now = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ ...payload, iat: now, ...(ttlSeconds ? { exp: now + ttlSeconds } : {}), jti: randomBytes(9).toString("base64url") }));
  return `${body}.${b64(mac(kind, body))}`;
}

/** The payload of a token of this kind, or null if it is not one, has been tampered with, or has expired. */
export function open<T = Record<string, unknown>>(kind: Kind, token: unknown): (T & { iat: number; exp?: number; jti: string }) | null {
  if (typeof token !== "string" || token.length > 4096) return null;
  const [body, sig, more] = token.split(".");
  if (!body || !sig || more !== undefined) return null;
  const want = mac(kind, body);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data || typeof data !== "object") return null;
    if (typeof data.exp === "number" && data.exp <= Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

// A sign-in code works once. Codes live two minutes, so remembering used ones in memory for that
// long is enough (a restart in between forgets them, and the code would still need its PKCE verifier).
const usedCodes = new Map<string, number>();
export function useCodeOnce(jti: string, exp: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  for (const [k, e] of usedCodes) if (e <= now) usedCodes.delete(k);
  if (usedCodes.has(jti)) return false;
  usedCodes.set(jti, exp);
  return true;
}
