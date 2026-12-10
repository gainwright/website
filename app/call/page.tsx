import type { Metadata } from "next";
import CallCalendar from "@/components/CallCalendar";

export const metadata: Metadata = {
  title: "Pick a time for your 20 minute call · Gainwright",
  description: "A free 20 minute call with Gainwright. Pick a time that suits you.",
  // Sent to people directly; visitors who find the site themselves go through /book.
  robots: { index: false },
};

/** Just the calendar, for people who have already told us about their business. */
export default function Call() {
  return (
    <main>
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
                <CallCalendar />
              </div>
              <p style={{ color: "var(--fg-soft)", marginTop: "14px" }}>
                If the calendar does not appear,{" "}
                <a className="ulink" href="https://calendly.com/gainwright/20-minute-call" target="_blank" rel="noopener">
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
