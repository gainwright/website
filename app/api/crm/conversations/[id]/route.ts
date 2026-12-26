import { change, remove } from "@/lib/crm/conversations";
import { bodyOf, guarded, json } from "@/lib/crm/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const missing = () => json({ ok: false, error: "No such conversation." }, 404);

export const PUT = (req: Request, { params }: Ctx) =>
  guarded(req, async () => {
    const body = await bodyOf(req);
    if (!body) return json({ ok: false, error: "Invalid request" }, 400);
    delete body.source;
    const conversation = await change((await params).id, body);
    return conversation ? json({ ok: true, conversation }) : missing();
  });

export const DELETE = (req: Request, { params }: Ctx) => guarded(req, async () => ((await remove((await params).id)) ? json({ ok: true }) : missing()));
