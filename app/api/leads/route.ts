import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { CHANNELS, create, list, STATUSES } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
const broken = () => NextResponse.json({ ok: false, error: "The lead file could not be read or saved." }, { status: 500 });

export async function GET(req: Request) {
  if (!isAdmin(req)) return denied();
  try {
    return NextResponse.json({ ok: true, leads: await list(), statuses: STATUSES, channels: CHANNELS }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return broken();
  }
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return denied();
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (typeof body?.name !== "string" || !body.name.trim()) return NextResponse.json({ ok: false, error: "Enter a name." }, { status: 400 });
  try {
    const lead = await create(body);
    if (!lead) return NextResponse.json({ ok: false, error: "The board is full." }, { status: 409 });
    return NextResponse.json({ ok: true, lead });
  } catch {
    return broken();
  }
}
