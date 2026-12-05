import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { remove, update, validId } from "@/lib/leads/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
const missing = () => NextResponse.json({ ok: false, error: "No such lead." }, { status: 404 });
const broken = () => NextResponse.json({ ok: false, error: "The lead file could not be read or saved." }, { status: 500 });

export async function PUT(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const { id } = await params;
  if (!validId(id)) return missing();
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if ("name" in body && (typeof body.name !== "string" || !body.name.trim())) return NextResponse.json({ ok: false, error: "Enter a name." }, { status: 400 });
  try {
    const lead = await update(id, body);
    return lead ? NextResponse.json({ ok: true, lead }) : missing();
  } catch {
    return broken();
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const { id } = await params;
  if (!validId(id)) return missing();
  try {
    return (await remove(id)) ? NextResponse.json({ ok: true }) : missing();
  } catch {
    return broken();
  }
}
