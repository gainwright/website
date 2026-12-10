"use client";

import { useEffect, useRef, useState } from "react";

const CALENDLY = "https://calendly.com/gainwright/20-minute-call";

/**
 * The booking calendar on its own, without the seven questions. A name and email in the page's own
 * address (/call?name=Jane%20Smith&email=jane@example.com) are filled in on the calendar.
 * The calendar's look and height handling match the one in lib/booking.js.
 */
export default function CallCalendar() {
  const [src, setSrc] = useState("");
  const [height, setHeight] = useState<number>();
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const from = new URLSearchParams(window.location.search);
    const q = new URLSearchParams({
      embed_domain: window.location.hostname,
      embed_type: "Inline",
      hide_gdpr_banner: "1",
      hide_event_type_details: "1",
      background_color: "ffffff",
      text_color: "1d2124",
      primary_color: "1f4fd1",
    });
    for (const key of ["name", "email"]) {
      const value = from.get(key);
      if (value) q.set(key, value);
    }
    // Calendly reports its own height, so the calendar never needs a scrollbar of its own.
    function onMessage(ev: MessageEvent) {
      if (ev.origin !== "https://calendly.com" || ev.source !== frame.current?.contentWindow) return;
      if (ev.data?.event !== "calendly.page_height") return;
      const h = parseInt(ev.data.payload?.height, 10);
      if (h > 0) setHeight(h);
    }
    window.addEventListener("message", onMessage);
    // URLSearchParams writes a space as "+", which Calendly may show in the name.
    setSrc(`${CALENDLY}?${q.toString().replace(/\+/g, "%20")}`);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className="book-cal">
      {src ? (
        <iframe ref={frame} src={src} title="Pick a time for your 20 minute call" style={height ? { height } : undefined} />
      ) : (
        <div style={{ height: 720 }} />
      )}
    </div>
  );
}
