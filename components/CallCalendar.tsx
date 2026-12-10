"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The booking calendar on its own, without the seven questions. The frame is in the page's first
 * HTML, so Calendly starts loading straight away instead of waiting for our scripts.
 * The height handling matches the one in lib/booking.js.
 */
export default function CallCalendar({ src }: { src: string }) {
  const [height, setHeight] = useState<number>();
  const [loading, setLoading] = useState(true);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (ev.origin !== "https://calendly.com" || ev.source !== frame.current?.contentWindow) return;
      // Sent once the calendar is on screen.
      if (ev.data?.event === "calendly.event_type_viewed") setLoading(false);
      // Calendly reports its own height, so the calendar never needs a scrollbar of its own.
      if (ev.data?.event !== "calendly.page_height") return;
      const h = parseInt(ev.data.payload?.height, 10);
      if (h > 0) setHeight(h);
    }
    window.addEventListener("message", onMessage);
    // Never leave the message over the calendar if Calendly does not say it is ready.
    const giveUp = setTimeout(() => setLoading(false), 10000);
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(giveUp);
    };
  }, []);

  return (
    <div className="book-cal" style={{ position: "relative" }} aria-busy={loading}>
      {loading && (
        <p className="mono cal-wait" role="status">
          Loading the calendar…
        </p>
      )}
      <iframe ref={frame} src={src} title="Pick a time for your 20 minute call" style={height ? { height } : undefined} />
    </div>
  );
}
