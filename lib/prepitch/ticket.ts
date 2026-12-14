import { createHmac, timingSafeEqual } from "node:crypto";
import { mcpEnabled, signingKey } from "@/lib/mcp/config";

// An upload ticket lets Claude put one file on one page without the editor's key. The connector hands
// it out (start_proposal_upload) and it is sent back in the upload address. It names the page and the
// kind of file, so a ticket for one cover film cannot be used for anything else, and it stops working
// after half an hour. It can only add or replace that file: it cannot read, send or delete.

export type UploadKind = "cover" | "video";
export const TICKET_TTL = 30 * 60;

const sign = (id: string, kind: UploadKind, exp: number) =>
  createHmac("sha256", signingKey("upload")).update(`${id}|${kind}|${exp}`).digest("base64url");

export function ticket(id: string, kind: UploadKind, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + TICKET_TTL;
  return `${exp}.${sign(id, kind, exp)}`;
}

export function ticketOk(req: Request, id: string, kind: UploadKind, now = Date.now()): boolean {
  if (!mcpEnabled()) return false;
  const given = new URL(req.url).searchParams.get("ticket") || "";
  const [expText, sig, ...rest] = given.split(".");
  const exp = Number(expText);
  if (rest.length || !sig || !Number.isInteger(exp) || exp * 1000 < now) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(id, kind, exp));
  return a.length === b.length && timingSafeEqual(a, b);
}
