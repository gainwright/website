// Copies of the pictures a showcase uses, kept on the server so the page does not depend on anyone
// else's website. A logo arrives as an https address or as a data: address; either way its bytes are
// saved beside the content files under a name made from the bytes, and the content points there.
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";
import path from "node:path";
import { SHOWCASE_DIR, type Showcase } from "./store";

const DIR = path.join(SHOWCASE_DIR, "assets");
export const ASSET_NAME = /^[a-f0-9]{16}\.(png|jpg|webp)$/;
export const KEPT = /^\/show\/asset\/[a-f0-9]{16}\.(png|jpg|webp)$/;
export const MAX_ASSET_BYTES = 600_000;
const TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

export class AssetError extends Error {}

/** What kind of picture the bytes are, judged by the bytes and not by what anyone says they are. */
function kindOf(b: Buffer): keyof typeof TYPES | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** True for an address that is not on the public internet: this machine, a private network, link-local and the like. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
  }
  if (v === 6) {
    const low = ip.toLowerCase();
    const mapped = low.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return low === "::" || low === "::1" || /^f[cd]/.test(low) || /^fe[89ab]/.test(low) || low.startsWith("ff") || low.startsWith("::ffff:") || low.startsWith("64:ff9b:");
  }
  return true;
}

/**
 * Fetches a public https address and nothing else. The host is resolved once; every address it gives
 * must be public, and the connection is then made to that same checked address, so the name cannot
 * give a different answer between the check and the connection. A redirect is not followed.
 */
const publicFetch: Fetcher = async (url, init) => {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new AssetError("must be an https address");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true });
  if (!found.length || found.some((f) => isPrivateAddress(f.address))) throw new AssetError("is not a public address");
  const pinned = found[0];
  return new Promise<Response>((resolve, reject) => {
    const req = httpsRequest(
      u,
      {
        method: "GET",
        headers: (init?.headers as Record<string, string>) || {},
        signal: init?.signal || undefined,
        // Node asks this for the address to connect to: it gets the one that was checked, and no other.
        lookup: (_name, options, done) => {
          if (typeof options === "object" && options.all) (done as (e: null, a: { address: string; family: number }[]) => void)(null, [pinned]);
          else (done as (e: null, a: string, f: number) => void)(null, pinned.address, pinned.family);
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.destroy();
          return resolve(new Response(null, { status: 502 }));
        }
        const length = res.headers["content-length"];
        resolve(new Response(Readable.toWeb(res) as ReadableStream<Uint8Array>, { status: 200, headers: length ? { "content-length": String(length) } : {} }));
      },
    );
    req.on("error", reject);
    req.end();
  });
};

async function bytesOf(src: string, fetcher: Fetcher): Promise<Buffer> {
  if (src.startsWith("data:")) return Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
  const res = await fetcher(src, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (compatible; showcase)" } });
  if (!res.ok || !res.body) throw new AssetError("could not be fetched");
  const tooBig = new AssetError(`is larger than ${MAX_ASSET_BYTES / 1000} KB`);
  if (Number(res.headers.get("content-length") || 0) > MAX_ASSET_BYTES) throw tooBig;
  // Read a piece at a time and stop as soon as it is too big, so nothing large is ever held in memory.
  const parts: Uint8Array[] = [];
  let total = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_ASSET_BYTES) {
      await reader.cancel();
      throw tooBig;
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

/** Saves a copy of every logo that is not yet kept, and returns the showcase pointing at the copies. */
export async function keepLogos(showcase: Showcase, fetcher: Fetcher = publicFetch): Promise<Showcase> {
  for (const [i, screen] of showcase.screens.entries()) {
    for (const [k, logo] of screen.logos.entries()) {
      if (KEPT.test(logo.src)) continue;
      const at = `screens[${i}].logos[${k}].src`;
      let bytes: Buffer;
      try {
        bytes = await bytesOf(logo.src, fetcher);
      } catch (e) {
        throw new AssetError(`${at} ${e instanceof AssetError ? e.message : "could not be fetched"}.`);
      }
      const kind = kindOf(bytes);
      if (!kind) throw new AssetError(`${at} is not a PNG, JPEG or WebP picture.`);
      if (bytes.length > MAX_ASSET_BYTES) throw new AssetError(`${at} is larger than ${MAX_ASSET_BYTES / 1000} KB.`);
      const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}.${kind}`;
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(path.join(DIR, name), bytes);
      logo.src = `/show/asset/${name}`;
    }
  }
  return showcase;
}

export async function readAsset(name: string): Promise<{ bytes: Buffer; type: string } | null> {
  if (!ASSET_NAME.test(name)) return null;
  try {
    return { bytes: await fs.readFile(path.join(DIR, name)), type: TYPES[name.split(".")[1] as keyof typeof TYPES] };
  } catch {
    return null;
  }
}
