import { NextResponse } from "next/server";
import { adminEnabled, clientAddress, COOKIE, cookieValue, keyMatches, lockedOut, recordFailure } from "@/lib/prepitch/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!adminEnabled()) return NextResponse.json({ ok: false, error: "The editor is not switched on: PREPITCH_KEY is not set." }, { status: 503 });
  const address = clientAddress(req);
  if (lockedOut(address)) return NextResponse.json({ ok: false, error: "Too many tries. Wait a quarter of an hour." }, { status: 429 });
  let key = "";
  try {
    const body = await req.json();
    if (typeof body?.key === "string") key = body.key.trim().slice(0, 200);
  } catch {}
  if (!keyMatches(key)) {
    recordFailure(address);
    return NextResponse.json({ ok: false, error: "That key is not right." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, cookieValue(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
  return res;
}
