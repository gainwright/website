import { add, cancel, change } from "@/lib/crm/calendar";
import { bodyOf, guarded, json } from "@/lib/crm/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = Record<string, unknown>;
const run = (req: Request, what: (body: Body) => Promise<void>) =>
  guarded(req, async () => {
    const body = await bodyOf(req);
    if (!body) return json({ ok: false, error: "Invalid request" }, 400);
    await what(body);
    return json({ ok: true });
  });
export const POST = (req: Request) => run(req, add);
export const PUT = (req: Request) => run(req, change);
export const DELETE = (req: Request) => run(req, (b) => cancel(b.calendar, b.id));
