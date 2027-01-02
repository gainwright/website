import { errorLabel } from "@/lib/db/client";
import { tellPrivately } from "@/lib/crash/private";
import { COOKIE_DAYS, CRM_COOKIE, newCookie, passwordMatches } from "@/lib/crm/access";
import { bodyOf, json } from "@/lib/crm/guard";
import { clientAddress, forgiveFailure, lockedOut, recordFailure } from "@/lib/prepitch/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const address = clientAddress(req);
  const body = await bodyOf(req);
  const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";
  if (lockedOut(address)) return json({ ok: false, error: "Too many tries. Wait a quarter of an hour." }, 429);
  // Counted before the slow check and taken back if it was right, so a burst cannot slip past the limit while it runs.
  recordFailure(address);
  try {
    if (!(await passwordMatches(password))) return json({ ok: false, error: "That password is not right." }, 401);
    forgiveFailure(address);
    const res = json({ ok: true });
    res.cookies.set(CRM_COOKIE, await newCookie(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: COOKIE_DAYS * 86_400 });
    return res;
  } catch (e) {
    console.error("CRM sign-in failed:", errorLabel(e));
    tellPrivately(e, req);
    return json({ ok: false, error: "The CRM's data could not be read." }, 500);
  }
}
