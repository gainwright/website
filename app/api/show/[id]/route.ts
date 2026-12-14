// Saving and reading a showcase's content file. For us only: it needs the editor's sign-in cookie,
// and in production proxy.ts serves it on the admin address alone.
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { validId } from "@/lib/prepitch/store";
import { checkShowcase, load, save } from "@/lib/showcase/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const SITE = (process.env.SITE_URL || "https://gainwright.ai").replace(/\/+$/, "");
const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

export async function GET(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const showcase = await load((await params).id);
  if (!showcase) return NextResponse.json({ ok: false, error: "No such showcase." }, { status: 404 });
  return NextResponse.json({ ok: true, showcase, url: `${SITE}/show/${showcase.id}` });
}

/** Saves the whole content file or none of it. The id comes from the address, never from the body. */
export async function PUT(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const id = (await params).id;
  if (!validId(id)) return NextResponse.json({ ok: false, error: "Bad id." }, { status: 400 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  const checked = checkShowcase({ ...(body && typeof body === "object" ? body : {}), id });
  if ("problems" in checked) return NextResponse.json({ ok: false, error: checked.problems.join(" ") }, { status: 400 });
  const showcase = await save(checked.showcase);
  return NextResponse.json({ ok: true, showcase, url: `${SITE}/show/${showcase.id}` });
}
