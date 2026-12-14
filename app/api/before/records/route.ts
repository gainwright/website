import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { applyEdits, blank, list, newId, save } from "@/lib/prepitch/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

export async function GET(req: Request) {
  if (!isAdmin(req)) return denied();
  const records = (await list()).map((r) => ({ id: r.id, kind: r.kind, name: r.name, company: r.company, callAt: r.callAt, video: r.video, cover: r.cover, sentAt: r.sentAt, createdAt: r.createdAt }));
  return NextResponse.json({ ok: true, records });
}

/** A page started by hand, for someone who has not been through the booking form. */
export async function POST(req: Request) {
  if (!isAdmin(req)) return denied();
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {}
  const rec = applyEdits(blank(newId(typeof body.company === "string" ? body.company : "")), body);
  if (!rec.first && rec.name) rec.first = rec.name.split(" ")[0];
  await save(rec);
  return NextResponse.json({ ok: true, id: rec.id });
}
