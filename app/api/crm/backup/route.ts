import { listAll } from "@/lib/crm/conversations";
import { guarded, json } from "@/lib/crm/guard";
import { list } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Everyone and everything said, as one file. /api/leads/import reads it back. */
export const GET = (req: Request) =>
  guarded(req, async () => {
    const res = json({ leads: await list(), conversations: await listAll() });
    res.headers.set("Content-Disposition", `attachment; filename="gainwright-crm-${new Date().toISOString().slice(0, 10)}.json"`);
    return res;
  });
