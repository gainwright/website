import { fileOf, validId } from "@/lib/prepitch/store";
import { serveFile } from "@/lib/prepitch/serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The first frame of a cover film, shown while the film loads. If it could not be made, the shared cover picture stands in. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validId(id)) return new Response("Not found", { status: 404 });
  const res = await serveFile(req, fileOf(id, "cover.jpg"), "image/jpeg");
  return res.status === 404 ? new Response(null, { status: 307, headers: { Location: "/before/img/proposal-cover.jpg" } }) : res;
}
