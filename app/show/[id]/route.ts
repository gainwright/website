import { load } from "@/lib/showcase/store";
import { renderShowcase } from "@/lib/showcase/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" };

/** One client's showcase. The address is the only key to it, so it is never listed or indexed. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const showcase = await load((await params).id);
  if (!showcase) return new Response("Not found", { status: 404, headers: PRIVATE });
  return new Response(renderShowcase(showcase), { headers: { ...PRIVATE, "Content-Type": "text/html; charset=utf-8" } });
}
