import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { isAdmin } from "@/lib/prepitch/auth";
import { ticketOk } from "@/lib/prepitch/ticket";
import { fileOf, load, save } from "@/lib/prepitch/store";
import { convert, MAX_UPLOAD } from "@/lib/prepitch/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const PART = 6 * 1024 * 1024;

/**
 * A video arrives in parts, each a few megabytes, because a phone recording is too large for one
 * request. `offset` is where the part starts; it has to match what has arrived so far, so a part
 * sent twice or out of order is refused and nothing is corrupted. `done=1` marks the last part.
 */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  // From the editor, or from Claude with an upload ticket for this page and this kind of file.
  if (!isAdmin(req) && !ticketOk(req, id, "video")) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load(id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const offset = Number(q.get("offset") || "0");
  const tmp = fileOf(rec.id, "upload.tmp");
  if (!Number.isInteger(offset) || offset < 0) return NextResponse.json({ ok: false, error: "Bad offset" }, { status: 400 });
  if (offset === 0) await fs.rm(tmp, { force: true });
  const have = await fs.stat(tmp).then((s) => s.size, () => 0);
  if (have !== offset) return NextResponse.json({ ok: false, error: "Out of order", have }, { status: 409 });
  const part = Buffer.from(await req.arrayBuffer());
  if (part.length > PART || have + part.length > MAX_UPLOAD) return NextResponse.json({ ok: false, error: "Too large" }, { status: 413 });
  await fs.appendFile(tmp, part);
  if (q.get("done") === "1") {
    if (have + part.length < 1000) return NextResponse.json({ ok: false, error: "That file is empty." }, { status: 400 });
    rec.video = "processing";
    await save(rec);
    convert(rec.id);
  }
  return NextResponse.json({ ok: true, have: have + part.length });
}

/** Takes the video off the page. */
export async function DELETE(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load((await params).id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  await fs.rm(fileOf(rec.id, "video.mp4"), { force: true });
  await fs.rm(fileOf(rec.id, "upload.tmp"), { force: true });
  rec.video = "";
  await save(rec);
  return NextResponse.json({ ok: true });
}
