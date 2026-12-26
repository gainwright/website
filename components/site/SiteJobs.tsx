"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import AllDemos from "@/components/AllDemos";
import { reportCrash } from "@/lib/crash/browser";
import { JOBS, pounds, type Job, type Note } from "@/lib/site/jobs";
import type { Site } from "@/lib/site/site";

const LAST = JOBS.length + 1;
const PINS = 6;
const secs = (n: number) => (n < 60 ? `${Math.round(n)} seconds` : `${Math.floor(n / 60)} min ${Math.round(n % 60)} s`);

const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={back ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
  </svg>
);

/** A construction recruiter's website. The whole page is a building site: hire someone for yours, or look round the jobs on this one and apply. */
export default function SiteJobs() {
  const host = useRef<HTMLDivElement>(null);
  const site = useRef<Site | null>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const [load, setLoad] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [stop, setStop] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moved, setMoved] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const [form, setForm] = useState(false);
  const [list, setList] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  /** Once you have a stick in your hand you know what they do. */
  const [driven, setDriven] = useState(false);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Site } = await import("@/lib/site/site");
        if (off || !host.current) return;
        const s = new Site(host.current, {
          onStop: (i) => {
            setStop(i);
            setNote(null);
            setForm(false);
            setList(false);
            if (i) setMoved(true);
          },
          onPlay: setPlaying,
          onMoving: (on) => {
            setMoving(on);
            if (on) setNote(null);
          },
          onLand: setLanded,
        });
        site.current = s;
        s.onPins = () => {
          const l = s.pins();
          pins.current.forEach((b, i) => {
            if (!b) return;
            const p = l.find((q) => q.id === i);
            b.hidden = !p;
            if (!p) return;
            b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
            if (b.dataset.name !== p.name) ((b.dataset.name = p.name), (b.lastElementChild!.textContent = p.name));
          });
        };
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Site }).tour = s;
        await s.start((n) => !off && setLoad(n));
        if (off) return;
        setState("ready");
      } catch (e) {
        console.error(e);
        if (off) return;
        setState("failed");
        reportCrash(e, "the site did not open");
      }
    })();
    return () => {
      off = true;
      site.current?.dispose();
      site.current = null;
    };
  }, []);

  const crane = stop === JOBS.length;
  const open = () => (site.current?.play(false), setForm(false), setNote(null), setList(true));
  const shut = () => {
    setList(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    const KEYS: Record<string, { slew: -1 | 1 } | { hook: -1 | 1 }> = { ArrowLeft: { slew: 1 }, ArrowRight: { slew: -1 }, ArrowUp: { hook: 1 }, ArrowDown: { hook: -1 }, a: { slew: 1 }, d: { slew: -1 }, w: { hook: 1 }, s: { hook: -1 } };
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === "Escape" && form) return setForm(false);
      if (list) return void (e.key === "Escape" && shut());
      const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (crane && k) return (site.current?.hold(k), setDriven(true), e.preventDefault());
      if (site.current?.key(e.key)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (k) site.current?.hold("slew" in k ? { slew: 0 } : { hook: 0 });
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
    };
  }, [crane, form, list]);
  const ready = state === "ready";
  const outside = stop === 0;
  const end = stop === LAST;
  const job = JOBS[stop - 1];
  const stick = (name: string, h: { slew: -1 | 1 } | { hook: -1 | 1 }, d: string) => {
    const off = () => site.current?.hold("slew" in h ? { slew: 0 } : { hook: 0 });
    return (
      <button
        aria-label={name}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          site.current?.hold(h);
          setDriven(true);
        }}
        onPointerUp={off}
        onPointerCancel={off}
        onLostPointerCapture={off}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={d} />
        </svg>
      </button>
    );
  };

  return (
    <main className={`sj ${ready ? "ready" : ""} ${outside ? "out" : end ? "end" : "in"} ${moving ? "moving" : ""} ${form || list ? "asking" : ""}`}>
      <div className="sj-stage" ref={host} />
      <div className="sj-shade" aria-hidden="true" />

      <header className="sj-top">
        <AllDemos />
        <button className="sj-brand" onClick={() => site.current?.leave()} aria-label="Brace & Ledger, back outside">
          Brace &amp; Ledger
        </button>
        <a href="https://gainwright.ai/book">
          <span>A made-up recruiter, by Gainwright.</span> <b>Want one<span> for yours</span>?</b>
        </a>
      </header>

      {!ready && (
        <section className="sj-wait">
          <p>{state === "failed" ? "Your browser couldn't open the site. Try it in an up-to-date Chrome, Safari or Edge." : "Opening the gates"}</p>
          {state === "loading" && (
            <div role="progressbar" aria-label="Opening the site" aria-valuenow={Math.round(load * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ transform: `scaleX(${load})` }} />
            </div>
          )}
        </section>
      )}

      {ready && (
        <>
          <div className={`sj-pins ${outside || end ? "jobs" : "notes"}`}>
            {Array.from({ length: PINS }, (_, i) => (
              <button
                key={i}
                hidden
                ref={(b) => void (pins.current[i] = b)}
                aria-pressed={!outside && !end ? note === job?.notes[i] : undefined}
                onClick={() => (outside || end ? site.current?.go(i + 1) : setNote((n) => (n === job.notes[i] ? null : job.notes[i])))}
              >
                <i />
                <span />
              </button>
            ))}
          </div>

          {crane && !moving && !list && landed === null && (
            <div className="sj-sticks">
              <div>
                {stick("Swing left", { slew: 1 }, "M10 3 5 8l5 5")}
                {stick("Swing right", { slew: -1 }, "m6 3 5 5-5 5")}
              </div>
              <div>
                {stick("Raise", { hook: 1 }, "m3 10 5-5 5 5")}
                {stick("Lower", { hook: -1 }, "m3 6 5 5 5-5")}
              </div>
            </div>
          )}

          {crane && !moving && !form && !list && (landed !== null || !driven) && (
            <p className="sj-note sj-try" role="status">
              {landed === null ? (
                <>
                  <b>Have a go.</b> Swing right and set the bar down on the two timbers on the deck.
                </>
              ) : (
                <>
                  <b>Landed in {secs(landed)}.</b> That goes on your application. <button onClick={() => (site.current?.again(), setLanded(null), setDriven(false))}>Go again</button>
                </>
              )}
            </p>
          )}

          {(outside || end) && !list && !form && (
            <section className="sj-dock">
              <div className="sj-hello" key={stop}>
                {outside ? <h1>The right people on your site</h1> : <h2>Short of someone on yours?</h2>}
                <p>{outside ? "Managers, trades and plant operators for building sites across London." : "Tell us who you need and we'll ring you back today."}</p>
              </div>
              <div className="sj-bar">
                <button className="sj-main" onClick={() => (site.current?.play(false), setForm(true))}>
                  Hire someone
                </button>
                <button className="sj-plain" ref={opener} onClick={open}>
                  See the jobs
                </button>
                <button className="sj-plain" aria-pressed={playing} onClick={() => site.current?.play(!playing)}>
                  {playing ? "Pause" : "Show me round"}
                </button>
              </div>
              {outside && !moved && (
                <p className="sj-hint">
                  <span className="sj-touch">Or swipe up to walk the site</span>
                  <span className="sj-mouse">Or scroll to walk the site</span>
                </p>
              )}
            </section>
          )}

          {job && !form && !list && (
            <section className="sj-card" key={job.id}>
              {note && (
                <p className="sj-note" role="status">
                  <b>{note.name}</b> {note.say}
                </p>
              )}
              <div className="sj-tag" aria-live="polite">
                <h2>{job.name}</h2>
                <p className="sj-pay">
                  <b>{pounds(job.pay)}</b> a day
                </p>
                <p className="sj-say">{job.say}</p>
                <dl>
                  <div>
                    <dt>Hours</dt>
                    <dd>{job.hours}</dd>
                  </div>
                  <div>
                    <dt>Start</dt>
                    <dd>{job.start}</dd>
                  </div>
                  <div>
                    <dt>Ticket</dt>
                    <dd>{job.ticket}</dd>
                  </div>
                </dl>
              </div>
              <div className="sj-bar">
                <button className="sj-main" onClick={() => (site.current?.play(false), setForm(true))}>
                  Apply now
                </button>
                {playing ? (
                  <button className="sj-plain" onClick={() => site.current?.play(false)}>
                    Pause
                  </button>
                ) : (
                  <span className="sj-steps">
                    <button aria-label="Previous job" onClick={() => site.current?.step(-1)}>
                      <Arrow back />
                    </button>
                    <button aria-label="Next job" onClick={() => site.current?.step(1)}>
                      <Arrow />
                    </button>
                  </span>
                )}
                <button className="sj-plain" ref={opener} onClick={open}>
                  All jobs
                </button>
              </div>
            </section>
          )}

          {list && (
            <All
              here={stop}
              onPick={(i) => {
                setList(false);
                if (i !== stop) site.current?.go(i);
              }}
              onOut={outside ? undefined : () => (setList(false), site.current?.leave())}
              onClose={shut}
            />
          )}

          {form && (job ? <Apply key={job.id} job={job} landed={crane ? landed : null} onClose={() => setForm(false)} onMore={open} /> : <Hire onClose={() => setForm(false)} />)}
        </>
      )}
    </main>
  );
}

/** Every job at once, to read down and pick from. */
function All({ here, onPick, onOut, onClose }: { here: number; onPick: (i: number) => void; onOut?: () => void; onClose: () => void }) {
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => top.current?.focus({ preventScroll: true }), []);
  return (
    <section className="sj-form sj-all" role="dialog" aria-label="All six jobs">
      <button className="sj-close" aria-label="Close" onClick={onClose}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
      <h2 ref={top} tabIndex={-1}>
        All six jobs
      </h2>
      <ul>
        {JOBS.map((j, i) => (
          <li key={j.id}>
            <button aria-current={here === i + 1 || undefined} onClick={() => onPick(i + 1)}>
              <span>
                <b>{j.name}</b>
                <b>{pounds(j.pay)} a day</b>
              </span>
              <span>
                {j.where}. {j.hours}.
              </span>
              <span>
                Starts {j.start.toLowerCase().replace("monday", "Monday")}. Needs {j.ticket}.
              </span>
              <Arrow />
            </button>
          </li>
        ))}
      </ul>
      <footer>
        {onOut ? <button onClick={onOut}>See the whole site</button> : <small>The jobs and pay are made up.</small>}
        <a href="/scenes/site-jobs/credits.txt" target="_blank" rel="noreferrer">
          3D model credits
        </a>
      </footer>
    </section>
  );
}

const given = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const d = new FormData(e.currentTarget);
  const v = (k: string) => String(d.get(k) ?? "").trim();
  return { name: v("name"), phone: v("phone") };
};
const Close = ({ onClose }: { onClose: () => void }) => (
  <button className="sj-close" aria-label="Close" onClick={onClose}>
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="m4 4 8 8m0-8-8 8" />
    </svg>
  </button>
);
function Pick({ name, title, from }: { name: string; title: string; from: string[] }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {from.map((t, i) => (
        <label key={t}>
          <input type="radio" name={name} value={t} defaultChecked={!i} />
          <span>{t}</span>
        </label>
      ))}
    </fieldset>
  );
}
const Who = () => (
  <>
    <label>
      Your name
      <input name="name" required maxLength={60} autoComplete="off" />
    </label>
    <label>
      Phone
      <input name="phone" type="tel" required maxLength={20} pattern="[\d +\(\)]{7,}" title="A phone number" autoComplete="off" />
    </label>
  </>
);
/** A heading that takes the focus when it appears, so a keyboard or a screen reader goes with it. */
function Head({ children }: { children: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useEffect(() => el.current?.focus({ preventScroll: true }), []);
  return (
    <h2 ref={el} tabIndex={-1}>
      {children}
    </h2>
  );
}

/** For a builder who is short of people. Nothing typed here goes anywhere. */
function Hire({ onClose }: { onClose: () => void }) {
  const [sent, setSent] = useState<{ name: string; phone: string } | null>(null);
  return (
    <section className="sj-form" role="dialog" aria-label="Hire someone">
      <Close onClose={onClose} />
      {!sent ? (
        <form onSubmit={(e) => setSent(given(e))}>
          <Head>Who do you need?</Head>
          <Pick name="who" title="For your site" from={["Site manager", "Trades", "Plant operator", "Someone else"]} />
          <Pick name="when" title="Starting" from={["Straight away", "Next month", "Later"]} />
          <Who />
          <button className="sj-main">Ring me back</button>
          <small>This is a demo. What you type stays on this page.</small>
        </form>
      ) : (
        <div className="sj-sent">
          <Head>{`Thanks, ${sent.name}`}</Head>
          <p>We&apos;ll ring you on {sent.phone} today, with people in mind.</p>
          <button className="sj-main" onClick={onClose}>
            Back to the site
          </button>
          <small>Brace &amp; Ledger is made up, so nobody will really ring.</small>
        </div>
      )}
    </section>
  );
}

/** For someone who wants the job they are standing in. Nothing typed here goes anywhere either. */
function Apply({ job, landed, onClose, onMore }: { job: Job; landed: number | null; onClose: () => void; onMore: () => void }) {
  const [sent, setSent] = useState<{ name: string; phone: string } | null>(null);
  return (
    <section className="sj-form" role="dialog" aria-label={`Apply: ${job.name}`}>
      <Close onClose={onClose} />
      {!sent ? (
        <form onSubmit={(e) => setSent(given(e))}>
          <Head>{job.name}</Head>
          <Who />
          <Pick name="ticket" title={`Got your ${job.ticket}?`} from={["Yes", "Booked in", "Not yet"]} />
          <Pick name="free" title="Free to start" from={[job.start, "Later"]} />
          <button className="sj-main">Apply now</button>
          <small>This is a demo. What you type stays on this page.</small>
        </form>
      ) : (
        <div className="sj-sent">
          <Head>{`Thanks, ${sent.name}`}</Head>
          <p>
            We&apos;ll ring you on {sent.phone} about the {job.name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} job.{landed !== null && ` We'll tell them you landed the load in ${secs(landed)}.`}
          </p>
          <button className="sj-main" onClick={onMore}>
            See the other jobs
          </button>
          <small>Brace &amp; Ledger is made up, so nobody will really ring.</small>
        </div>
      )}
    </section>
  );
}
