import { settle, suggestions } from "@/lib/crm/conversations";
import { bodyOf, guarded, json } from "@/lib/crm/guard";
import { byEmail, create, list } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Adds someone Claude came across, or ignores them for good. */
export const POST = (req: Request, { params }: { params: Promise<{ id: string }> }) =>
  guarded(req, async () => {
    const { id } = await params;
    const action = (await bodyOf(req))?.action;
    if (action !== "add" && action !== "ignore") return json({ ok: false, error: "Invalid request" }, 400);
    const s = (await suggestions()).find((x) => x.id === id);
    if (!s) return json({ ok: false, error: "That name has already been dealt with." }, 404);
    let person = null;
    if (action === "add") {
      person = (s.email && byEmail(await list(), s.email)) || (await create({ name: s.name, company: s.company, emails: s.email ? [s.email] : [], notes: s.why, channel: s.email ? "Email" : "" }));
      if (!person) return json({ ok: false, error: "The CRM is full." }, 409);
    }
    await settle(id);
    return json({ ok: true, person });
  });
