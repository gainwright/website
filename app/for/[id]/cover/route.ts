import { fileOf, validId } from "@/lib/prepitch/store";
import { serveFile } from "@/lib/prepitch/serve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The cover film made for one person's proposal. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!validId(id)) return new Response("Not found", { status: 404 });
  return serveFile(req, fileOf(id, "cover.mp4"), "video/mp4");
}
