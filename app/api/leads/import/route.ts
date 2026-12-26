import { log, readFields } from "@/lib/crm/conversations";
import { guarded, json } from "@/lib/crm/guard";
import { importMany } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Adds people from a file: a list, or the CRM's own backup, whose conversations follow the people it adds. */
export const POST = (req: Request) =>
  guarded(req, async () => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: "That file is not valid JSON." }, 400);
    }
    const file = body as { leads?: unknown; conversations?: unknown } | null;
    const rows = Array.isArray(body) ? body : Array.isArray(file?.leads) ? file.leads : null;
    if (!rows) return json({ ok: false, error: "That file has no list of people in it." }, 400);
    const talks = (Array.isArray(file?.conversations) ? file.conversations : []).filter((c): c is Record<string, unknown> => !!c && typeof c === "object");
    // Checked before anyone is added: a second try would skip the people already here, and lose what was said with them.
    for (const c of talks) readFields(c);
    const { ids, ...counts } = await importMany(rows.slice(0, 2000));
    const mine = talks.filter((c) => typeof c.personId === "string" && Object.hasOwn(ids, c.personId));
    if (mine.length) await log(mine.map((c) => ({ personId: ids[c.personId as string], body: c })));
    return json({ ok: true, ...counts, conversations: mine.length });
  });
