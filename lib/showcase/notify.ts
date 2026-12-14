// Tells us by email the first time someone new opens a showcase. Uses the site's own mail settings.
import nodemailer from "nodemailer";
import type { Showcase } from "./store";
import { showUrl } from "./page";
import type { Visitor } from "./visits";

const TO = process.env.CONTACT_TO || "hello@gainwright.ai";
const FROM = process.env.CONTACT_FROM || "Gainwright website <hello@gainwright.ai>";
export const MAX_NOTES_PER_DAY = 6;
const sent = new Map<string, { day: string; n: number }>();

export function openedMail(showcase: Showcase, visitor: Visitor) {
  const when = new Date(visitor.first).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return {
    subject: `Opened: ${showcase.title}`,
    text: [`Someone new opened the showcase "${showcase.title}".`, "", `When: ${when}`, `On: a ${visitor.device}`, `Page: ${showUrl(showcase.id)}`, "", "Ask Claude for the showcase's visits to see how far they got and what they tried."].join("\n"),
  };
}

/** Sends the note, at most a few a day for each showcase. Never throws: a visit must not fail because mail did. */
export async function tellOpened(showcase: Showcase, visitor: Visitor): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const count = sent.get(showcase.id);
  const n = count && count.day === day ? count.n : 0;
  if (n >= MAX_NOTES_PER_DAY) return;
  sent.set(showcase.id, { day, n: n + 1 });
  const mail = openedMail(showcase, visitor);
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") console.log(`[showcase] SMTP not configured. Would send to ${TO}:\n${mail.subject}\n${mail.text}`);
    return;
  }
  try {
    const port = Number(SMTP_PORT) || 465;
    await nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } }).sendMail({ from: FROM, to: TO, ...mail });
  } catch (err) {
    console.error("[showcase] could not send the opened note:", err);
  }
}
