// The box's password. The first visit needs SETUP_CODE and chooses a password; the code is dead after
// that. A forgotten password is replaced by putting a new SETUP_CODE in Coolify and restarting.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import { DATA, readJson, sha, writeJson } from "./config.mjs";

const hash = promisify(scrypt);
const FILE = path.join(DATA, "password.json");
const code = () => (process.env.SETUP_CODE || "").trim();
const fails = new Map();
const WINDOW = 15 * 60_000;

export function needsSetup() {
  const saved = readJson(FILE, null);
  return code().length >= 12 && saved?.setup !== sha(code());
}
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

function blocked(from) {
  const now = Date.now();
  for (const [k, v] of fails) if (v.until < now) fails.delete(k);
  const f = fails.get(from) || { n: 0, until: now + WINDOW };
  if (f.n >= 8) return true;
  // Counted before the check, so many tries at once can't slip past the limit.
  f.n++;
  fails.set(from, f);
  return false;
}

/** Checks what was typed on a form. Returns null when it's right, or what to say when it isn't. */
export async function checkForm(form, from) {
  if (blocked(from)) return "Too many tries. Wait a quarter of an hour.";
  const password = String(form.get("password") || "").slice(0, 200);
  if (needsSetup()) {
    if (!same(String(form.get("setup") || "").trim(), code())) return "That setup code isn't right.";
    if (password.length < 10) return "Choose a password of 10 characters or more.";
    const salt = randomBytes(16).toString("base64url");
    const h = (await hash(password, salt, 32)).toString("base64url");
    if (!needsSetup()) return "The password has just been chosen. Use that one.";
    writeJson(FILE, { salt, hash: h, setup: sha(code()) });
  } else {
    const saved = readJson(FILE, null);
    if (!saved) return "The box isn't set up yet.";
    const h = await hash(password, saved.salt, 32);
    if (!timingSafeEqual(h, Buffer.from(saved.hash, "base64url"))) return "That password isn't right.";
  }
  fails.delete(from);
  return null;
}
/** Part of every token, so choosing a new password signs everything out. */
export const passwordRef = () => (readJson(FILE, null)?.hash || "none").slice(0, 12);
