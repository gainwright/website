"use client";

import { useCallback, useRef, useState } from "react";
import CallCalendar from "@/components/CallCalendar";

/** The jobs offered in question 2. lib/prepitch/derive.ts turns these into the "Before our call" page. */
const JOBS = [
  "Bookkeeping and reconciliation",
  "Chasing invoices",
  "Quoting and proposals",
  "Inbox and customer replies",
  "Reports and month end",
  "Scheduling and admin",
  "Data entry between systems",
  "Something else",
];

type Props = {
  src: string;
  /** True when the server cannot read their name and email from Calendly, so the form asks. */
  askWho: boolean;
  name: string;
  email: string;
};

/**
 * /book: straight to the calendar. Once they have booked, two short questions appear above
 * Calendly's confirmation, so the call starts on their business. Answering is optional.
 */
export default function BookFlow({ src, askWho, name, email }: Props) {
  const [invitee, setInvitee] = useState<string | null>(null);
  const [state, setState] = useState<"asking" | "sending" | "sent" | "failed" | "skipped">("asking");
  const [never, setNever] = useState("");
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  const onScheduled = useCallback((uri: string) => {
    setInvitee(uri);
    setTimeout(() => box.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k: string) => String(f.get(k) || "").trim();
    const missing: string[] = [];
    if (askWho && !val("name")) missing.push("your name");
    if (askWho && !/^\S+@\S+\.\S+$/.test(val("email"))) missing.push("your email");
    if (!val("about")) missing.push("question 1");
    if (!never) missing.push("question 2");
    if (missing.length) {
      setError(`${missing.length === 1 ? "One answer is missing" : `${missing.length} answers are missing`}: ${missing.join(", ")}.`);
      return;
    }
    setError("");
    setState("sending");
    const payload = {
      type: "after-booking",
      invitee,
      name: askWho ? val("name") : name,
      email: askWho ? val("email") : email,
      company: val("company"),
      about: val("about"),
      never,
      neverOther: never === "Something else" ? val("neverOther") : "",
    };
    const ok = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then((r) => r.ok)
      .catch(() => false);
    setState(ok ? "sent" : "failed");
  }

  return (
    <>
      <div ref={box} style={{ scrollMarginTop: "88px" }}>
        {invitee !== null && state !== "skipped" && (
          <div className="form" style={{ marginTop: "24px" }}>
            {state === "sent" || state === "failed" ? (
              <div className="done">
                <div className={`mono ${state === "sent" ? "ok" : "form-err"}`}>{state === "sent" ? "Received" : "Not sent"}</div>
                <div className="verdict">{state === "sent" ? "Thank you. See you on the call." : "Your answers did not reach us. No matter, we will ask on the call."}</div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate style={{ display: "grid", gap: "30px" }}>
                <div className="done" style={{ padding: 0 }}>
                  <div className="mono ok">Booked</div>
                  <div className="verdict">You are booked in. Two quick questions so the call starts on your business.</div>
                  <p style={{ color: "var(--fg-soft)", margin: 0 }}>The confirmation and calendar invite are on their way by email.</p>
                </div>
                {askWho && (
                  <div className="f3">
                    <div className="field">
                      <label htmlFor="aName">Your name</label>
                      <input id="aName" name="name" type="text" autoComplete="name" defaultValue={name} required />
                    </div>
                    <div className="field">
                      <label htmlFor="aEmail">Email you booked with</label>
                      <input id="aEmail" name="email" type="email" autoComplete="email" defaultValue={email} required />
                    </div>
                    <div className="field">
                      <label htmlFor="aCo">Business</label>
                      <input id="aCo" name="company" type="text" autoComplete="organization" />
                    </div>
                  </div>
                )}
                {!askWho && (
                  <div className="field">
                    <label htmlFor="aCo">Business</label>
                    <input id="aCo" name="company" type="text" autoComplete="organization" placeholder="Holm &amp; Co Ltd" />
                  </div>
                )}
                <div className="field askf">
                  <label className="ask" htmlFor="aAbout">
                    <b>1</b>What does the business do, and roughly how many people work in it?
                  </label>
                  <textarea id="aAbout" name="about" rows={1} />
                </div>
                <div className="field askf">
                  <label className="ask" id="lblNever">
                    <b>2</b>Which job would you most like to never do again?
                  </label>
                  <div className="chips" role="group" aria-labelledby="lblNever">
                    {JOBS.map((j) => (
                      <button key={j} type="button" aria-pressed={never === j} onClick={() => setNever(j)}>
                        {j}
                      </button>
                    ))}
                  </div>
                  {never === "Something else" && <input name="neverOther" type="text" placeholder="What is the something else?" aria-label="What is the something else?" autoFocus />}
                </div>
                {error && (
                  <p className="mono form-err" role="alert" style={{ margin: 0 }}>
                    {error}
                  </p>
                )}
                <div className="foot">
                  <p>We read every answer ourselves. We do not sell or share your details and we do not add you to a list.</p>
                  <div style={{ display: "flex", gap: "18px", alignItems: "center" }}>
                    <button type="button" className="ulink" onClick={() => setState("skipped")}>
                      Skip
                    </button>
                    <button className="btn" type="submit" disabled={state === "sending"}>
                      Send <span className="arr">→</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
      <div style={{ marginTop: "24px" }}>
        <CallCalendar src={src} onScheduled={onScheduled} />
      </div>
    </>
  );
}
