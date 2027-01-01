import { profile, settle, suggestions, type Suggestion } from "@/lib/crm/conversations";
import { bodyOf, guarded, json } from "@/lib/crm/guard";
import { byEmail, create, list } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** What Don needs to hand once they are in the CRM: why they came up, the post, and the words to send. */
const notesFor = (s: Suggestion) => [s.why, s.link && `Post: ${s.link}`, s.comment && `Comment to post:\n${s.comment}`, s.message && `Message to send:\n${s.message}`].filter(Boolean).join("\n\n");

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
      const people = await list();
      person = (s.email && byEmail(people, s.email)) || (s.linkedin && people.find((p) => p.linkedin && profile(p.linkedin) === profile(s.linkedin))) || (await create({
        name: s.name, company: s.company, emails: s.email ? [s.email] : [], linkedin: s.linkedin ?? "", notes: notesFor(s),
        relationship: s.link ? "Asked for help on LinkedIn" : "", channel: s.linkedin ? "LinkedIn" : s.email ? "Email" : "",
      }));
      if (!person) return json({ ok: false, error: "The CRM is full." }, 409);
    }
    await settle(id);
    return json({ ok: true, person });
  });
