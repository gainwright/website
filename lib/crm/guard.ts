import { NextResponse } from "next/server";
import { tellPrivately } from "@/lib/crash/private";
import { errorLabel } from "@/lib/db/client";
import { isAdmin } from "@/lib/prepitch/auth";
import { ConversationError } from "./conversations";
import { CalendarError } from "./google";
import { passwordSet, signedIn } from "./access";

export const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Runs a request only for someone signed in to the CRM. Otherwise the answer says what is needed: the
 * editor key ("key") or a new password ("setup") the first time, and after that the CRM's password.
 */
export async function guarded(req: Request, run: () => Promise<Response>): Promise<Response> {
  try {
    if (!(await signedIn(req))) return json({ ok: false, error: "Sign in first.", needs: (await passwordSet()) ? "password" : isAdmin(req) ? "setup" : "key" }, 401);
    return await run();
  } catch (e) {
    if (e instanceof ConversationError) return json({ ok: false, error: e.message }, 400);
    if (e instanceof CalendarError) return json({ ok: false, error: e.message }, e.status);
    console.error("CRM request failed:", errorLabel(e));
    tellPrivately(e, req);
    return json({ ok: false, error: "The CRM's data could not be read or saved." }, 500);
  }
}

/** The request's JSON object, or null if it is anything else. */
export async function bodyOf(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
