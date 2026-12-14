import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import { isAdmin } from "@/lib/prepitch/auth";
import { ticketOk } from "@/lib/prepitch/ticket";
import { fileOf, load, save } from "@/lib/prepitch/store";
import { MAX_COVER, poster } from "@/lib/prepitch/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };
const PART = 6 * 1024 * 1024;

/**
 * The cover film for one proposal: a short, silent MP4 made for that person, played on a loop behind
 * the first slide. It arrives in parts like Don's video (see ../video), but is kept exactly as sent:
 * converting it would soften it, and it is made for the web to begin with.
 */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  // From the editor, or from Claude with an upload ticket for this page and this kind of file.
  if (!isAdmin(req) && !ticketOk(req, id, "cover")) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load(id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const offset = Number(q.get("offset") || "0");
  const tmp = fileOf(rec.id, "cover.tmp");
  if (!Number.isInteger(offset) || offset < 0) return NextResponse.json({ ok: false, error: "Bad offset" }, { status: 400 });
  if (offset === 0) await fs.rm(tmp, { force: true });
  const have = await fs.stat(tmp).then((s) => s.size, () => 0);
  if (have !== offset) return NextResponse.json({ ok: false, error: "Out of order", have }, { status: 409 });
  const part = Buffer.from(await req.arrayBuffer());
  if (part.length > PART || have + part.length > MAX_COVER) return NextResponse.json({ ok: false, error: "Too large. A cover film is at most 60 MB." }, { status: 413 });
  // Only an MP4 is taken: the page plays the file as it is, so it must be one every browser plays.
  if (offset === 0 && part.subarray(4, 8).toString("latin1") !== "ftyp") return NextResponse.json({ ok: false, error: "That is not an MP4 file." }, { status: 400 });
  await fs.appendFile(tmp, part);
  if (q.get("done") === "1") {
    await fs.rename(tmp, fileOf(rec.id, "cover.mp4"));
    await fs.rm(fileOf(rec.id, "cover.jpg"), { force: true });
    await poster(rec.id);
    rec.cover = "ready";
    rec.coverV = Date.now();
    await save(rec);
  }
  return NextResponse.json({ ok: true, have: have + part.length, cover: rec.cover, coverV: rec.coverV });
}

/** Takes the cover film off, back to the shared picture. */
export async function DELETE(req: Request, { params }: Ctx) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load((await params).id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  for (const name of ["cover.mp4", "cover.jpg", "cover.tmp"] as const) await fs.rm(fileOf(rec.id, name), { force: true });
  rec.cover = "";
  await save(rec);
  return NextResponse.json({ ok: true });
}
