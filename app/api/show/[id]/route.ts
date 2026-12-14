// Saving and reading a showcase's content file. For us only: it needs the editor's sign-in cookie,
// and in production proxy.ts serves it on the admin address alone.
import { AssetError, keepLogos } from "@/lib/showcase/assets";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/prepitch/auth";
import { validId } from "@/lib/prepitch/store";
import { checkShowcase, load, save } from "@/lib/showcase/store";
import { showUrl } from "@/lib/showcase/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const denied = () => NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

export async function GET(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return denied();
  const showcase = await load((await params).id);
  if (!showcase) return NextResponse.json({ ok: false, error: "No such showcase." }, { status: 404 });
  return NextResponse.json({ ok: true, showcase, url: showUrl(showcase.id) });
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
  let kept;
  try {
    kept = await keepLogos(checked.showcase);
  } catch (e) {
    if (e instanceof AssetError) return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    throw e;
  }
  const showcase = await save(kept);
  return NextResponse.json({ ok: true, showcase, url: showUrl(showcase.id) });
}
