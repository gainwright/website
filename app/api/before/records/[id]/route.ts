import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { defaultMessage, SITE } from "@/lib/prepitch/deck";
import { applyEdits, load, remove, save } from "@/lib/prepitch/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
const missing = () => NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });

export async function GET(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const rec = await load((await params).id);
  if (!rec) return missing();
  return NextResponse.json({ ok: true, record: rec, message: defaultMessage(rec), url: `${SITE}/before/${rec.id}` });
}

export async function PUT(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const rec = await load((await params).id);
  if (!rec) return missing();
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  await save(applyEdits(rec, body));
  return NextResponse.json({ ok: true, record: rec, message: defaultMessage(rec), url: `${SITE}/before/${rec.id}` });
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const { id } = await params;
  if (!(await load(id))) return missing();
  await remove(id);
  return NextResponse.json({ ok: true });
}
