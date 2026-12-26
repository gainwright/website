import { startConnect, STATE_COOKIE } from "@/lib/crm/google";
import { guarded, json } from "@/lib/crm/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Gives the page Google's address to go to, and this browser a value that must come back with it. */
export const POST = (req: Request) =>
  guarded(req, async () => {
    const { url, state } = await startConnect(req);
    const res = json({ ok: true, url });
    res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/crm/calendar", maxAge: 900 });
    return res;
  });
