import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { draftFromBooking } from "@/lib/prepitch/derive";
import { lookUpInvitee, type Invitee } from "@/lib/calendly";

export const runtime = "nodejs";

const TO = process.env.CONTACT_TO || "hello@gainwright.ai";
const FROM = process.env.CONTACT_FROM || "Gainwright website <hello@gainwright.ai>";

type Fields = Record<string, unknown>;

/** One short line of text: no line breaks, capped length. */
function line(v: unknown, max = 200): string {
  return typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
}
/** Free text: line breaks kept, capped length. */
function text(v: unknown, max = 4000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
/** A list of short answers, joined on one line. */
function list(v: unknown): string {
  return Array.isArray(v) ? v.slice(0, 12).map((x) => line(x, 60)).filter(Boolean).join("; ") : "";
}
/**
 * One plain address and nothing else: no commas, semicolons, brackets, quotes or spaces that a mail
 * library could read as a second recipient or a display name.
 */
function isEmail(v: string): boolean {
  return v.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(v);
}

type Mail = { subject: string; lines: string[]; replyTo: string };

/** The day and time of a call, for the email: "Tue 16 Dec, 14:30". */
function when(callAt: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(callAt);
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}, ${m[4]} UK time`;
}

/**
 * Turns the questions answered after a Calendly booking into an email, or returns null if it is not a
 * valid submission. Name and email come from Calendly when the server can look them up, otherwise from
 * the form.
 */
function compose(body: Fields, booked: Invitee | null): Mail | null {
  if (body.type !== "after-booking") return null;
  const email = line(booked?.email || body.email, 254);
  if (!isEmail(email)) return null;
  const name = line(booked?.name || body.name), company = line(body.company), about = text(body.about, 1500);
  const never = line(body.never), neverOther = line(body.neverOther);
  if (!name || (!about && !never)) return null;
  const call = booked ? when(booked.callAt) : "";
  return {
    subject: `Call booked: ${name}${company ? `, ${company}` : ""}`,
    replyTo: email,
    lines: [
      `Name: ${name}`,
      `Email: ${email}`,
      `Business: ${company || "-"}`,
      `Call: ${call || "see the Calendly email"}`,
      "",
      "1. What the business does, and how many people:",
      about || "-",
      "",
      `2. Would most like never to do again: ${never || "-"}${neverOther ? ` (${neverOther})` : ""}`,
      "",
      "They booked on Calendly first, then answered these two questions.",
    ],
  };
}

// Limits so the form cannot be used to flood the inbox. Held in memory, so they reset on restart.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_ADDRESS = 5; // per visitor address, per window
const MAX_OVERALL = 40; // across all visitors, per window; holds even if addresses are faked
const hits = new Map<string, number[]>();
let overall: number[] = [];

/**
 * The visitor's address. The site sits behind Cloudflare, which sets CF-Connecting-IP itself and
 * overwrites any value the visitor sends. Failing that, use the last X-Forwarded-For entry, which is
 * the one added by our own proxy; earlier entries are whatever the visitor chose to send.
 */
function clientAddress(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",").map((p) => p.trim()).filter(Boolean);
  return forwarded[forwarded.length - 1] || "unknown";
}

function limited(address: string): boolean {
  const now = Date.now();
  const fresh = (t: number) => now - t < WINDOW_MS;
  overall = overall.filter(fresh);
  if (hits.size > 2000) {
    // Drop addresses with nothing recent, oldest first, so the table cannot grow without bound.
    for (const [key, times] of hits) {
      if (!times.some(fresh) || hits.size > 2000) hits.delete(key);
      if (hits.size <= 1000) break;
    }
  }
  const recent = (hits.get(address) || []).filter(fresh);
  if (recent.length >= MAX_PER_ADDRESS || overall.length >= MAX_OVERALL) {
    hits.set(address, recent);
    return true;
  }
  recent.push(now);
  hits.set(address, recent);
  overall.push(now);
  return false;
}

export async function POST(req: Request) {
  let body: Fields;
  try {
    const raw = await req.text();
    if (raw.length > 20000) return NextResponse.json({ ok: false, error: "Too large" }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  const booked = body.type === "after-booking" ? await lookUpInvitee(body.invitee) : null;
  const mail = compose(body, booked);
  if (!mail) return NextResponse.json({ ok: false, error: "Invalid submission" }, { status: 400 });
  // Counted only once a submission is valid, so junk requests cannot use up the allowance.
  if (limited(clientAddress(req))) return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });

  // A booking also starts that person's "Before our call" page, ready for us to finish and send.
  // If that fails the answers still reach us; the page can be started by hand.
  {
    try {
      const who = booked ? { ...body, name: booked.name || body.name, email: booked.email || body.email } : body;
      const id = await draftFromBooking(who, mail.lines.slice(0, -2), booked ? { callAt: booked.callAt, rescheduleUrl: booked.rescheduleUrl } : {});
      mail.lines.push("", `Their "Before our call" page is drafted. ${booked?.callAt ? "The call time is filled in. Add" : "Add the call time and"} your video, then send it: https://${process.env.ADMIN_HOST || "admin.gainwright.ai"}/before/admin?id=${id}`);
    } catch (err) {
      console.error("[contact] could not draft the Before our call page:", err);
    }
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV !== "production") {
      // Local development without mail settings: show the email in the terminal instead of sending it.
      console.log(`[contact] SMTP not configured. Would send to ${TO}:\n${mail.subject}\n${mail.lines.join("\n")}`);
      return NextResponse.json({ ok: true, delivered: false });
    }
    console.error("[contact] SMTP_HOST, SMTP_USER and SMTP_PASS are not set; submission not sent.");
    return NextResponse.json({ ok: false, error: "Mail is not configured" }, { status: 503 });
  }

  try {
    const port = Number(SMTP_PORT) || 465;
    const transport = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    await transport.sendMail({ from: FROM, to: TO, replyTo: mail.replyTo, subject: mail.subject, text: mail.lines.join("\n") });
    return NextResponse.json({ ok: true, delivered: true });
  } catch (err) {
    console.error("[contact] send failed:", err);
    return NextResponse.json({ ok: false, error: "Send failed" }, { status: 502 });
  }
}
