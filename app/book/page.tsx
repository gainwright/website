import type { Metadata } from "next";
import BookFlow from "@/components/BookFlow";
import { CALENDLY_URL, canLookUp } from "@/lib/calendly";

export const metadata: Metadata = {
  title: "Book your 20 minute call · Gainwright",
  description: "A free 20 minute call with Gainwright. Pick a time that suits you.",
};

/**
 * Straight to the calendar, then two short questions once they have booked. A name and email in the
 * address (/book?name=Jane%20Smith&email=jane@example.com) are filled in on the calendar. /call sends
 * people here.
 */
export default async function Book({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const given = await searchParams;
  const pick = (key: string) => (typeof given[key] === "string" ? (given[key] as string).slice(0, 254) : "");
  // The calendar uses the site's light colours on both themes: on a dark background Calendly's guest
  // email box shows dark text on dark, so what people type cannot be read.
  const q = new URLSearchParams({
    embed_domain: "gainwright.ai",
    embed_type: "Inline",
    hide_gdpr_banner: "1",
    hide_event_type_details: "1",
    background_color: "ffffff",
    text_color: "1d2124",
    primary_color: "1f4fd1",
  });
  for (const key of ["name", "email"]) if (pick(key)) q.set(key, pick(key));
  // URLSearchParams writes a space as "+", which Calendly may show in the name.
  const src = `${CALENDLY_URL}?${q.toString().replace(/\+/g, "%20")}`;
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
                Book your 20 minute <span className="ac">call</span>.
              </h1>
              <div className="book-intro">
                <p className="lede">
                  Pick a time that suits you. You leave the call with a rough figure for what the work eating into your week is
                  costing you each year, and a straight answer on whether it is worth going any further.
                </p>
              </div>
              <BookFlow src={src} askWho={!canLookUp()} name={pick("name")} email={pick("email")} />
              <p style={{ color: "var(--fg-soft)", marginTop: "14px" }}>
                If the calendar does not appear,{" "}
                <a className="ulink" href={CALENDLY_URL} target="_blank" rel="noopener">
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
