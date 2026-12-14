// Settings for the MCP server at admin.gainwright.ai/mcp and the OAuth sign-in that guards it.
// It is switched on only when both PREPITCH_KEY (the admin key, which approves a connection) and
// MCP_TOKEN_SECRET (which signs the tokens) are set.
import { createHash, createHmac } from "node:crypto";
import { adminEnabled } from "@/lib/prepitch/auth";

const bare = (host: string) => host.toLowerCase().replace(/:\d+$/, "");
export const ADMIN_HOST = bare(process.env.ADMIN_HOST || "admin.gainwright.ai");

const SECRET = () => process.env.MCP_TOKEN_SECRET || "";
export const mcpEnabled = () => adminEnabled() && SECRET().length >= 32;

/** The only thing a token lets Claude do: use the lead and proposal tools. */
export const SCOPE = "leads";

export const ACCESS_TTL = 60 * 60; // an hour
export const REFRESH_TTL = 60 * 60 * 24 * 30; // thirty days, renewed each time it is used
export const CODE_TTL = 120;
export const CONSENT_TTL = 15 * 60;

/**
 * The key that signs tokens of one kind. It mixes in a hash of the admin key, so changing either
 * PREPITCH_KEY or MCP_TOKEN_SECRET signs Claude out everywhere.
 */
export function signingKey(kind: string): Buffer {
  const admin = createHash("sha256").update(process.env.PREPITCH_KEY || "").digest("hex");
  return createHmac("sha256", SECRET()).update(`gainwright-mcp|${kind}|${admin}`).digest();
}

/**
 * The address Claude reaches us at, with no trailing slash. In production it is the admin address;
 * locally it is wherever the request came in. ADMIN_URL overrides both (for a local production build).
 */
export function origin(req: Request): string {
  const set = process.env.ADMIN_URL;
  if (set) return set.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return `https://${ADMIN_HOST}`;
  const url = new URL(req.url);
  const host = req.headers.get("host") || url.host;
  return `${url.protocol}//${host}`;
}
export const resourceUrl = (req: Request) => `${origin(req)}/mcp`;

/** Claude's sign-in callbacks (web and the apps use the same ones). Others can be added with MCP_REDIRECT_URIS. */
const CLAUDE_CALLBACKS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];

/**
 * Where a sign-in may send its code. Only Claude's callbacks, any listed in MCP_REDIRECT_URIS
 * (comma-separated), and, outside production, a callback on this machine (for the MCP Inspector).
 */
export function redirectAllowed(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash) return false;
  const extra = (process.env.MCP_REDIRECT_URIS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if ([...CLAUDE_CALLBACKS, ...extra].includes(uri)) return true;
  const loopback = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return loopback && process.env.NODE_ENV !== "production";
}
