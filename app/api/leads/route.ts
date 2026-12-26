import { bodyOf, guarded, json } from "@/lib/crm/guard";
import { CHANNELS, checkEdits, create, list, STATUSES } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (req: Request) => guarded(req, async () => json({ ok: true, leads: await list(), statuses: STATUSES, channels: CHANNELS }));

export const POST = (req: Request) =>
  guarded(req, async () => {
    const body = await bodyOf(req);
    if (!body) return json({ ok: false, error: "Invalid request" }, 400);
    if (typeof body.name !== "string" || !body.name.trim()) return json({ ok: false, error: "Enter a name." }, 400);
    const problems = checkEdits(body);
    if (problems.length) return json({ ok: false, error: problems[0].message }, 400);
    const lead = await create(body);
    return lead ? json({ ok: true, lead }) : json({ ok: false, error: "The CRM is full." }, 409);
  });
