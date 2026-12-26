import { londonOf, syncQuietly, week } from "@/lib/crm/calendar";
import { calendars, chooseCalendars, disconnect, redirectUri, setup } from "@/lib/crm/google";
import { bodyOf, guarded, json } from "@/lib/crm/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One week (?day=, or this one), or what is still to be set up. ?settings=1 leaves the events out. */
export const GET = (req: Request) =>
  guarded(req, async () => {
    const now = await setup(), q = new URL(req.url).searchParams;
    const base = { ok: true, setup: { ...now, redirect: redirectUri(req) } };
    if (!now.connected) return json(base);
    return json({ ...base, ...(q.get("settings") ? { calendars: await calendars() } : await week(q.get("day") || londonOf(new Date()).slice(0, 10))) });
  });
/** Which calendars to show. */
export const PUT = (req: Request) =>
  guarded(req, async () => {
    await chooseCalendars((await bodyOf(req))?.calendars);
    await syncQuietly(true);
    return json({ ok: true });
  });
export const DELETE = (req: Request) =>
  guarded(req, async () => {
    await disconnect();
    return json({ ok: true });
  });
