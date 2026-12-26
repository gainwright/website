import { removeFor } from "@/lib/crm/conversations";
import { bodyOf, guarded, json } from "@/lib/crm/guard";
import { checkEdits, remove, update, validId } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const missing = () => json({ ok: false, error: "No such person." }, 404);

export const PUT = (req: Request, { params }: Ctx) =>
  guarded(req, async () => {
    const { id } = await params;
    if (!validId(id)) return missing();
    const body = await bodyOf(req);
    if (!body) return json({ ok: false, error: "Invalid request" }, 400);
    const problems = checkEdits(body);
    if (problems.length) return json({ ok: false, error: problems[0].message }, 400);
    const lead = await update(id, body);
    return lead ? json({ ok: true, lead }) : missing();
  });

/** Removes someone and everything said with them. */
export const DELETE = (req: Request, { params }: Ctx) =>
  guarded(req, async () => {
    const { id } = await params;
    if (!validId(id) || !(await remove(id))) return missing();
    await removeFor(id);
    return json({ ok: true });
  });
