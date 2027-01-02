import { errorLabel } from "@/lib/db/client";
import { tellPrivately } from "@/lib/crash/private";
import { signedIn } from "@/lib/crm/access";
import { syncQuietly } from "@/lib/crm/calendar";
import { CalendarError, finishConnect, stateMatches, STATE_COOKIE } from "@/lib/crm/google";
import { origin } from "@/lib/mcp/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Where Google sends the browser back to. It always ends on the calendar's settings, with a word on how it went. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  let how = "connected";
  try {
    if (!(await signedIn(req))) how = "signin";
    else if (!stateMatches(req, q.get("state") || "")) how = "stale";
    else if (q.get("error") || !q.get("code")) how = q.get("error") === "access_denied" ? "refused" : "failed";
    else {
      await finishConnect(req, q.get("code")!);
      await syncQuietly(true);
    }
  } catch (e) {
    if (!(e instanceof CalendarError)) {
      console.error("Connecting the calendar failed:", errorLabel(e));
      tellPrivately(e, req);
    }
    how = e instanceof CalendarError ? `failed/${encodeURIComponent(e.message)}` : "failed";
  }
  return new Response(null, { status: 303, headers: { Location: `${origin(req)}/leads#/calendar/settings/${how}`, "Cache-Control": "no-store", "Set-Cookie": `${STATE_COOKIE}=; Path=/api/crm/calendar; Max-Age=0; HttpOnly; SameSite=Lax` } });
}
