import { log } from "@/lib/crm/conversations";
import { bodyOf, guarded, json } from "@/lib/crm/guard";
import { get, validId } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = (req: Request) =>
  guarded(req, async () => {
    const body = await bodyOf(req);
    if (!body || !validId(body.personId) || !(await get(body.personId))) return json({ ok: false, error: "No such person." }, 404);
    // Typed in by hand, so it has no source: that belongs to entries Claude logs.
    const [{ entry }] = await log([{ personId: body.personId, body: { ...body, source: "" } }]);
    return json({ ok: true, conversation: entry });
  });
