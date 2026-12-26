import { listFor } from "@/lib/crm/conversations";
import { guarded, json } from "@/lib/crm/guard";
import { get, validId } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One person and everything said with them, newest first. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  guarded(req, async () => {
    const { id } = await params;
    const person = validId(id) ? await get(id) : null;
    return person ? json({ ok: true, person, conversations: await listFor(id) }) : json({ ok: false, error: "No such person." }, 404);
  });
