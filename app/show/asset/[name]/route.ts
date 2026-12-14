import { readAsset } from "@/lib/showcase/assets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A picture kept for a showcase page. Its name is made from its bytes, so it never changes. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const asset = await readAsset((await params).name);
  if (!asset) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
  return new Response(new Uint8Array(asset.bytes), {
    headers: { "Content-Type": asset.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow", "Content-Security-Policy": "default-src 'none'" },
  });
}
