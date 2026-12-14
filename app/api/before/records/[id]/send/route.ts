import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isAdmin } from "@/lib/prepitch/auth";
import { urlFor } from "@/lib/prepitch/page";
import { load, save } from "@/lib/prepitch/store";

export const runtime = "nodejs";

const FROM = process.env.PREPITCH_FROM || "Don Demetrius <don@gainwright.ai>";
/** Where a test goes: Don's own address, which is the one the page is sent from unless PREPITCH_TEST_TO says otherwise. */
const TEST_TO = process.env.PREPITCH_TEST_TO || (/<([^>]+)>/.exec(FROM)?.[1] ?? FROM);
const isEmail = (v: string) => v.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(v);

/**
 * Emails the page to the person it was written for. Only ever to the address on the record, and only with its link in it.
 * With `test: true` it goes to Don instead, marked as a test, and the page is not recorded as sent.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load((await params).id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  let given: { subject?: unknown; body?: unknown; test?: unknown } | null = null;
  try { given = await req.json(); } catch {}
  const test = given?.test === true;
  if (!test && !isEmail(rec.email)) return NextResponse.json({ ok: false, error: "There is no valid email address on this page." }, { status: 400 });
  if (rec.video === "processing") return NextResponse.json({ ok: false, error: "The video is still being prepared. Try again in a minute." }, { status: 409 });
  const subject = typeof given?.subject === "string" ? given.subject.replace(/[\r\n]+/g, " ").trim().slice(0, 160) : "";
  const text = typeof given?.body === "string" ? given.body.trim().slice(0, 6000) : "";
  const link = urlFor(rec);
  if (!subject || !text) return NextResponse.json({ ok: false, error: "The message needs a subject and some words." }, { status: 400 });
  if (!text.includes(link)) return NextResponse.json({ ok: false, error: "The message has lost its link to the page. Put it back, or reset the message." }, { status: 400 });

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: false, error: "Mail is not configured." }, { status: 503 });
    console.log(`[before] SMTP not configured. Would send to ${test ? TEST_TO : rec.email}:\n${subject}\n${text}`);
  } else {
    try {
      const port = Number(SMTP_PORT) || 465;
      const transport = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
      await transport.sendMail(test ? { from: FROM, to: TEST_TO, subject: `[Test] ${subject}`, text } : { from: FROM, to: { name: rec.name, address: rec.email }, subject, text });
    } catch (err) {
      console.error("[before] send failed:", err);
      return NextResponse.json({ ok: false, error: "The email did not send." }, { status: 502 });
    }
  }
  if (test) return NextResponse.json({ ok: true, test: true, to: TEST_TO });
  rec.sentAt = new Date().toISOString();
  await save(rec);
  return NextResponse.json({ ok: true, sentAt: rec.sentAt });
}
