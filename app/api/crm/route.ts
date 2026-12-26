import { syncQuietly } from "@/lib/crm/calendar";
import { listAll, standings, suggestions, KINDS } from "@/lib/crm/conversations";
import { guarded, json } from "@/lib/crm/guard";
import { CHANNELS, CLIENT_STAGES, list, PARTNER_STAGES, STATUSES } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Everything the pages need except each person's full history. */
export const GET = (req: Request) =>
  guarded(req, async () => {
    await syncQuietly();
    const [people, talks, found] = await Promise.all([list(), listAll(), suggestions()]);
    return json({ ok: true, people, standings: standings(talks), suggestions: found, stages: { status: STATUSES, clientStage: CLIENT_STAGES, partnerStage: PARTNER_STAGES }, channels: CHANNELS, kinds: KINDS });
  });
