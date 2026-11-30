import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { isAdmin } from "@/lib/prepitch/auth";
import { SITE } from "@/lib/prepitch/deck";
import { load, save } from "@/lib/prepitch/store";

export const runtime = "nodejs";

const FROM = process.env.PREPITCH_FROM || "Don Demetrius <don@gainwright.ai>";
const isEmail = (v: string) => v.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(v);

/** Emails the page to the person it was written for. Only ever to the address on the record, and only with its link in it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const rec = await load((await params).id);
  if (!rec) return NextResponse.json({ ok: false, error: "No such page." }, { status: 404 });
  if (!isEmail(rec.email)) return NextResponse.json({ ok: false, error: "There is no valid email address on this page." }, { status: 400 });
  if (rec.video === "processing") return NextResponse.json({ ok: false, error: "The video is still being prepared. Try again in a minute." }, { status: 409 });
  let subject = "", text = "";
  try {
    const body = await req.json();
    subject = typeof body?.subject === "string" ? body.subject.replace(/[\r\n]+/g, " ").trim().slice(0, 160) : "";
    text = typeof body?.body === "string" ? body.body.trim().slice(0, 6000) : "";
  } catch {}
  const link = `${SITE}/before/${rec.id}`;
  if (!subject || !text) return NextResponse.json({ ok: false, error: "The message needs a subject and some words." }, { status: 400 });
  if (!text.includes(link)) return NextResponse.json({ ok: false, error: "The message has lost its link to the page. Put it back, or reset the message." }, { status: 400 });

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV === "production") return NextResponse.json({ ok: false, error: "Mail is not configured." }, { status: 503 });
    console.log(`[before] SMTP not configured. Would send to ${rec.email}:\n${subject}\n${text}`);
  } else {
    try {
      const port = Number(SMTP_PORT) || 465;
      const transport = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
      await transport.sendMail({ from: FROM, to: { name: rec.name, address: rec.email }, subject, text });
    } catch (err) {
      console.error("[before] send failed:", err);
      return NextResponse.json({ ok: false, error: "The email did not send." }, { status: 502 });
    }
  }
  rec.sentAt = new Date().toISOString();
  await save(rec);
  return NextResponse.json({ ok: true, sentAt: rec.sentAt });
}
