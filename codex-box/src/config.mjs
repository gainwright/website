// Settings and the one place that touches secrets. The box is off unless TOKEN_SECRET is set.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export const DATA = process.env.DATA_DIR || "/data";
export const CODEX_HOME = path.join(DATA, "codex");
export const PUBLIC_URL = (process.env.PUBLIC_URL || "http://localhost:3000").replace(/\/+$/, "");
export const RESOURCE = `${PUBLIC_URL}/mcp`;
export const CODEX_BIN = process.env.CODEX_BIN || "codex";
export const DEFAULT_MODEL = process.env.CODEX_MODEL || "gpt-6.3-astra";
const SECRET = process.env.TOKEN_SECRET || "";
if (SECRET.length < 32) throw new Error("TOKEN_SECRET must be set, 32 characters or more.");
if (process.env.NODE_ENV === "production" && !PUBLIC_URL.startsWith("https://")) throw new Error("PUBLIC_URL must be https.");

mkdirSync(CODEX_HOME, { recursive: true, mode: 0o700 });

export const sha = (s) => createHash("sha256").update(s).digest("base64url");

export function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return fallback;
    throw e;
  }
}
/** Written beside the file and renamed over it, so a crash never leaves half a file. */
export function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${randomBytes(4).toString("hex")}`;
  writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 });
  renameSync(tmp, file);
}

const keyFor = (kind) => createHmac("sha256", SECRET).update(`codex-box|${kind}`).digest();
/** An encrypted, tamper-proof note of one kind. A token of one kind never opens as another. */
export function seal(kind, body, ttlSeconds) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyFor(kind), iv);
  const full = { ...body, jti: randomBytes(9).toString("base64url"), ...(ttlSeconds ? { exp: Date.now() + ttlSeconds * 1000 } : {}) };
  const data = Buffer.concat([c.update(JSON.stringify(full)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}
export function open(kind, token) {
  try {
    const b = Buffer.from(String(token || ""), "base64url");
    if (b.length < 29) return null;
    const d = createDecipheriv("aes-256-gcm", keyFor(kind), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    const body = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString());
    return body.exp && body.exp < Date.now() ? null : body;
  } catch {
    return null;
  }
}
const used = new Map();
/** True the first time a token's id is seen, false after that. */
export function once(jti, exp) {
  for (const [k, e] of used) if (e < Date.now()) used.delete(k);
  if (used.has(jti)) return false;
  used.set(jti, exp || Date.now() + 3600_000);
  return true;
}
