import { signedIn } from "@/lib/crm/access";
import { bodyOf, json } from "@/lib/crm/guard";
import { reportPrivateBrowserCrash } from "@/lib/crash/private";
import { isAdmin } from "@/lib/prepitch/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Where public/leads/crash.js says a page of ours broke in the browser. For someone signed in to the CRM or the editors. */
export async function POST(req: Request) {
  if (!isAdmin(req) && !(await signedIn(req).catch(() => false))) return json({ ok: false, error: "Sign in first." }, 401);
  if (Number(req.headers.get("content-length") || 0) > 20_000) return json({ ok: false, error: "Too long." }, 413);
  const told = await bodyOf(req);
  if (!told) return json({ ok: false, error: "Not understood." }, 400);
  await reportPrivateBrowserCrash(told, req);
  return json({ ok: true });
}
