// Copies of the pictures a showcase uses, kept on the server so the page does not depend on anyone
// else's website. A logo arrives as an https address or as a data: address; either way its bytes are
// saved beside the content files under a name made from the bytes, and the content points there.
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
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

async function bytesOf(src: string, fetcher: Fetcher): Promise<Buffer> {
  if (src.startsWith("data:")) return Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
  const res = await fetcher(src, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 (compatible; showcase)" } });
  if (!res.ok) throw new AssetError(`could not be fetched (${res.status})`);
  const b = Buffer.from(await res.arrayBuffer());
  return b;
}

/** Saves a copy of every logo that is not yet kept, and returns the showcase pointing at the copies. */
export async function keepLogos(showcase: Showcase, fetcher: Fetcher = fetch): Promise<Showcase> {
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
