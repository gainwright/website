import { validId } from "@/lib/prepitch/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pages used to live at /before/<id>. They are now at /for/<id>; this keeps any old link working. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validId(id)) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow" } });
  return new Response(null, { status: 308, headers: { Location: `/for/${id}`, "X-Robots-Tag": "noindex, nofollow" } });
}
