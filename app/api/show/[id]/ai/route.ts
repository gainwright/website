// What a showcase page calls for its demos. Public, like the page: the address is the key.
import { NextResponse } from "next/server";
import { clientAddress } from "@/lib/prepitch/auth";
import { load } from "@/lib/showcase/store";
import { reply } from "@/lib/showcase/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const showcase = await load((await params).id);
  if (!showcase) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404, headers: HEADERS });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400, headers: HEADERS });
  }
  const out = await reply(showcase, body && typeof body === "object" ? (body as Record<string, unknown>) : {}, clientAddress(req));
  if ("error" in out) return NextResponse.json({ ok: false, error: out.error, text: out.error }, { status: 400, headers: HEADERS });
  return NextResponse.json({ ok: true, ...out }, { headers: HEADERS });
}
