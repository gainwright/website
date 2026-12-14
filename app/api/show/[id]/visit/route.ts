// What a showcase page sends as it is used: opened, a screen reached, a demo tried, a button pressed.
// Public, like the page. It keeps no words the visitor typed and stores nothing on their device.
import { clientAddress } from "@/lib/prepitch/auth";
import { load } from "@/lib/showcase/store";
import { readEvent, record } from "@/lib/showcase/visits";
import { tellOpened } from "@/lib/showcase/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const done = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const showcase = await load((await params).id);
  if (!showcase) return done(404);
  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 500) return done(400);
    body = JSON.parse(raw);
  } catch {
    return done(400);
  }
  const event = readEvent(body, showcase.screens.length);
  if (!event) return done(400);
  const { isNew, visitor } = await record(showcase.id, { address: clientAddress(req), agent: (req.headers.get("user-agent") || "").slice(0, 300) }, event);
  if (isNew && visitor) await tellOpened(showcase, visitor);
  return done(204);
}
