"use client";

import { useEffect, useState } from "react";
import { noStatsCookie, optedOut } from "@/lib/stats";

/** The way to say no to being counted: one press on the privacy page, and one to undo it. */
export default function CountMe() {
  const [off, setOff] = useState(false);
  useEffect(() => setOff(optedOut(document.cookie)), []);
  const press = () => {
    document.cookie = noStatsCookie(!off, location.hostname);
    setOff(optedOut(document.cookie));
  };
  return (
    <div className="count-me">
      <button type="button" className="btn ghost" onClick={press}>
        {off ? "Count my visits again" : "Don't count my visits"}
      </button>
      <span role="status">{off ? "Done. PostHog is off for you on this site and in our demo." : ""}</span>
    </div>
  );
}
