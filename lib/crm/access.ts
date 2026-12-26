// Who may open the CRM. It holds what people wrote to us, so it has a password of its own: the editor key
// alone does not open it. The editor key is only needed once, to choose that password.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { jsonFile } from "./file";

type Access = { salt?: string; hash?: string; secret?: string };
export const CRM_COOKIE = "gw_crm";
export const COOKIE_DAYS = 60;
export const MIN_PASSWORD = 10;

const store = jsonFile<Access>("access.json", () => ({}), (v): v is Access => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const a = v as Access;
  return [a.salt, a.hash, a.secret].every((x) => typeof x === "string" && x.length >= 32);
});
const derive = (password: string, salt: string) => new Promise<Buffer>((done, fail) => scrypt(password, salt, 32, (e, key) => (e ? fail(e) : done(key))));
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Throws if the file is there but cannot be read, so a fault never looks like "not set yet". */
export const passwordSet = async () => !!(await store.read()).hash;

export async function passwordMatches(given: string): Promise<boolean> {
  const a = await store.read();
  return !!a.hash && same(await derive(given, a.salt!), Buffer.from(a.hash, "hex"));
}

/** Chooses the password the first time (`current` null), or changes it. A new password signs every browser out. False if refused. */
export async function setPassword(next: string, current: string | null): Promise<boolean> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(next, salt)).toString("hex");
  const refused = new Error("refused");
  return store
    .change(async (a) => {
      // Thrown, not returned, so that a refusal writes nothing.
      if (current === null ? a.hash : !a.hash || !same(await derive(current, a.salt!), Buffer.from(a.hash, "hex"))) throw refused;
      Object.assign(a, { salt, hash, secret: randomBytes(32).toString("hex") });
    })
    .then(() => true, (e) => {
      if (e === refused) return false;
      throw e;
    });
}

const sign = (secret: string, until: string) => createHmac("sha256", secret).update(`crm|${until}`).digest("hex");
export async function newCookie(): Promise<string> {
  const { secret } = await store.read();
  if (!secret) throw new Error("no CRM password is set");
  const until = String(Date.now() + COOKIE_DAYS * 86_400_000);
  return `${until}.${sign(secret, until)}`;
}
export async function signedIn(req: Request): Promise<boolean> {
  const found = (req.headers.get("cookie") || "").split(";").map((c) => c.trim()).find((c) => c.startsWith(`${CRM_COOKIE}=`));
  const [until, mark] = (found?.slice(CRM_COOKIE.length + 1) || "").split(".");
  if (!/^\d{13}$/.test(until || "") || !mark || Number(until) < Date.now()) return false;
  const { secret } = await store.read();
  return !!secret && same(Buffer.from(mark), Buffer.from(sign(secret, until)));
}
