import { load } from "@/lib/prepitch/store";
import { renderPage } from "@/lib/prepitch/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The page for one person: "Before our call", or their proposal (which is sent as /proposal/<id>; this address shows it too, for the editor's preview). The address is the only key to it, so it is never listed or indexed. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const rec = await load((await params).id);
  if (!rec) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
  return new Response(renderPage(rec), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" } });
}
