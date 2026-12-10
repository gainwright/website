import type { Metadata } from "next";
import CallCalendar from "@/components/CallCalendar";

export const metadata: Metadata = {
  title: "Pick a time for your 20 minute call · Gainwright",
  description: "A free 20 minute call with Gainwright. Pick a time that suits you.",
  // Sent to people directly; visitors who find the site themselves go through /book.
  robots: { index: false },
};

const CALENDLY = "https://calendly.com/gainwright/20-minute-call";

/**
 * Just the calendar, for people who have already told us about their business. A name and email in
 * the address (/call?name=Jane%20Smith&email=jane@example.com) are filled in on the calendar.
 */
export default async function Call({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const given = await searchParams;
  // The same look as the calendar in lib/booking.js.
  const q = new URLSearchParams({
    embed_domain: "gainwright.ai",
    embed_type: "Inline",
    hide_gdpr_banner: "1",
    hide_event_type_details: "1",
    background_color: "ffffff",
    text_color: "1d2124",
    primary_color: "1f4fd1",
  });
  for (const key of ["name", "email"]) {
    const value = given[key];
    if (typeof value === "string" && value) q.set(key, value);
  }
  // URLSearchParams writes a space as "+", which Calendly may show in the name.
  const src = `${CALENDLY}?${q.toString().replace(/\+/g, "%20")}`;
  return (
    <main>
      <link rel="preconnect" href="https://calendly.com" />
      <link rel="preconnect" href="https://assets.calendly.com" />
      <section className="section" style={{ borderTop: "0" }}>
        <div className="wrap">
          <div className="section-head">
            <div className="mono">
              <b>Free</b>20 minutes · video call
              <a className="ulink" href="/">
                gainwright.ai
              </a>
            </div>
            <div>
              <h1 className="display" style={{ fontSize: "clamp(34px,4.4vw,62px)" }}>
                Pick a time for your 20 minute <span className="ac">call</span>.
              </h1>
              <div style={{ marginTop: "24px" }}>
                <CallCalendar src={src} />
              </div>
              <p style={{ color: "var(--fg-soft)", marginTop: "14px" }}>
                If the calendar does not appear,{" "}
                <a className="ulink" href={CALENDLY} target="_blank" rel="noopener">
                  open it in a new tab
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
