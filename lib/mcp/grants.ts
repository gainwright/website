// Refresh tokens: the only part of the MCP sign-in that is stored. Each works once and is swapped for
// a new one when used. If a used one turns up again, someone has a copy, so every token from that
// sign-in is cancelled and Claude has to be approved again. Kept as one small file beside the leads,
// holding only hashes of the tokens, never the tokens themselves.
import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { REFRESH_TTL } from "./config";

export const MCP_DIR = process.env.MCP_DIR || (process.env.NODE_ENV === "production" ? "/data/mcp" : path.join(process.cwd(), ".data", "mcp"));
const FILE = () => path.join(MCP_DIR, "grants.json");

type Grant = { hash: string; family: string; clientId: string; resource: string; scope: string; expiresAt: number; usedAt?: number };
export type Granted = { clientId: string; resource: string; scope: string };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const now = () => Math.floor(Date.now() / 1000);

async function read(): Promise<Grant[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE(), "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}
async function write(grants: Grant[]): Promise<void> {
  await fs.mkdir(MCP_DIR, { recursive: true });
  const tmp = path.join(MCP_DIR, `grants.${randomBytes(4).toString("hex")}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(grants));
  await fs.rename(tmp, FILE());
}

// One change at a time, as with the lead file.
let queue: Promise<unknown> = Promise.resolve();
function change<T>(fn: (grants: Grant[]) => T): Promise<T> {
  const run = queue.then(async () => {
    const all = (await read()).filter((g) => g.expiresAt > now());
    const out = fn(all);
    await write(all);
    return out;
  });
  queue = run.catch(() => {});
  return run;
}

function mint(grants: Grant[], family: string, g: Granted): string {
  const token = randomBytes(32).toString("base64url");
  grants.push({ hash: hash(token), family, ...g, expiresAt: now() + REFRESH_TTL });
  // A used token is kept until it expires, so a second use can be recognised.
  return token;
}

/** A new refresh token, starting a new sign-in. */
export const issueRefresh = (g: Granted) => change((grants) => mint(grants, randomBytes(9).toString("base64url"), g));

/**
 * Swaps a refresh token for a new one. Null if it is unknown, expired or for another client; null
 * too, and the whole sign-in cancelled, if it has been used before.
 */
export function rotateRefresh(token: string, clientId: string): Promise<{ token: string; grant: Granted } | null> {
  return change((grants) => {
    const g = grants.find((x) => x.hash === hash(token));
    if (!g || g.clientId !== clientId) return null;
    if (g.usedAt) {
      for (let i = grants.length - 1; i >= 0; i--) if (grants[i].family === g.family) grants.splice(i, 1);
      return null;
    }
    g.usedAt = now();
    const grant = { clientId: g.clientId, resource: g.resource, scope: g.scope };
    return { token: mint(grants, g.family, grant), grant };
  });
}

/** Cancels the sign-in a refresh token belongs to. */
export const revokeRefresh = (token: string) =>
  change((grants) => {
    const g = grants.find((x) => x.hash === hash(token));
    if (g) for (let i = grants.length - 1; i >= 0; i--) if (grants[i].family === g.family) grants.splice(i, 1);
    return !!g;
  });
