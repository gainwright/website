import { redirectUri, saveClient } from "@/lib/crm/google";
import { bodyOf, guarded, json } from "@/lib/crm/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Takes the client file from Google. */
export const POST = (req: Request) =>
  guarded(req, async () => {
    await saveClient(await bodyOf(req), redirectUri(req));
    return json({ ok: true });
  });
