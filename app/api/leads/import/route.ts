import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { importMany } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Adds leads from a file chosen on the board: either a list, or the board's own download ({ leads: [...] }). */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "That file is not valid JSON." }, { status: 400 });
  }
  const rows = Array.isArray(body) ? body : Array.isArray((body as { leads?: unknown })?.leads) ? (body as { leads: unknown[] }).leads : null;
  if (!rows) return NextResponse.json({ ok: false, error: "That file has no list of leads in it." }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await importMany(rows.slice(0, 2000))) });
  } catch {
    return NextResponse.json({ ok: false, error: "The lead file could not be read or saved." }, { status: 500 });
  }
}
