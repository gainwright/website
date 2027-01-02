import { errorLabel } from "@/lib/db/client";
import { tellPrivately } from "@/lib/crash/private";
import { COOKIE_DAYS, CRM_COOKIE, MIN_PASSWORD, newCookie, passwordSet, setPassword } from "@/lib/crm/access";
import { bodyOf, json } from "@/lib/crm/guard";
import { clientAddress, forgiveFailure, isAdmin, keyMatches, lockedOut, recordFailure } from "@/lib/prepitch/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Chooses the CRM's password: the first time with the editor's sign-in, after that with the current password. */
export async function POST(req: Request) {
  const address = clientAddress(req);
  const body = await bodyOf(req);
  const next = typeof body?.password === "string" ? body.password : "";
  if (next.length < MIN_PASSWORD || next.length > 200) return json({ ok: false, error: `Use ${MIN_PASSWORD} characters or more.` }, 400);
  if (keyMatches(next)) return json({ ok: false, error: "Choose something other than the editor key." }, 400);
  if (lockedOut(address)) return json({ ok: false, error: "Too many tries. Wait a quarter of an hour." }, 429);
  try {
    const first = !(await passwordSet());
    if (first && !isAdmin(req)) return json({ ok: false, error: "Sign in with the editor key first." }, 401);
    const current = typeof body?.current === "string" ? body.current.slice(0, 200) : "";
    if (!first) recordFailure(address);
    if (!(await setPassword(next, first ? null : current))) return json({ ok: false, error: first ? "A password has just been set. Sign in with it." : "The current password is not right." }, first ? 409 : 401);
    if (!first) forgiveFailure(address);
    const res = json({ ok: true });
    res.cookies.set(CRM_COOKIE, await newCookie(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: COOKIE_DAYS * 86_400 });
    return res;
  } catch (e) {
    console.error("Setting the CRM password failed:", errorLabel(e));
    tellPrivately(e, req);
    return json({ ok: false, error: "The CRM's data could not be read or saved." }, 500);
  }
}
