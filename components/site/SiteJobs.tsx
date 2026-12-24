"use client";

import { useEffect, useReducer, useRef, useState, type FormEvent, type PointerEvent } from "react";
import AllDemos from "@/components/AllDemos";
import { Arrow, Client, Recruiter, SIDES, type Side } from "@/components/site/Sides";
import { act, PEOPLE, standing, terms, type Person } from "@/lib/site/desk";
import { JOBS, pounds, type Note } from "@/lib/site/jobs";
import type { Site } from "@/lib/site/site";

const LAST = JOBS.length + 1;
const PINS = 6;
const secs = (n: number) => (n < 60 ? `${Math.round(n)} seconds` : `${Math.floor(n / 60)} min ${Math.round(n % 60)} s`);

/** Someone to follow, for a recruiter who only wants to see how it goes. The number is one that is kept for made-up people. */
const EXAMPLE = { name: "Jo Brennan", phone: "07700 900123" };
/** The job that shows it best: the longest open, and the one with a crane to drive. */
const FOLLOW = JOBS.length;

/** The whole page: a building site and the six jobs going on it, for whoever wants one, the recruiter and the recruiter's client. */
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
  const [seen, setSeen] = useState<number[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const [form, setForm] = useState(false);
  const [list, setList] = useState(false);
  const [side, setSide] = useState<Side>("candidate");
  const [people, move] = useReducer(act, PEOPLE);
  /** The job that the recruiter or the client has open. */
  const [open, setOpen] = useState(0);
  /** Off to the job to follow someone through it: the form opens by itself when we get there. */
  const [follow, setFollow] = useState(false);
  const pick = useRef<(i: number) => void>(() => {});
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
          onPick: (i) => pick.current(i),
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
        if (!off) setState("failed");
      }
    })();
    return () => {
      off = true;
      site.current?.dispose();
      site.current = null;
    };
  }, []);

  const see = (to: Side, job = open) => {
    const s = site.current;
    setSide(to);
    setOpen(job);
    setForm(false);
    setList(false);
    setNote(null);
    setFollow(false);
    history.replaceState(null, "", to === "candidate" ? location.pathname : `${location.pathname}?side=${to}`);
    s?.outside(to !== "candidate", innerWidth <= 900 || innerWidth / innerHeight < 1.1 ? 2.9 : 1.7);
    if (to === "candidate" && job) s?.go(job);
  };
  useEffect(() => {
    pick.current = (i) => (side === "candidate" ? site.current?.go(i) : setOpen(i));
    const s = site.current;
    if (!s) return;
    const late = (i: number) => innerWidth < 600 ? JOBS[i - 1].short : JOBS[i - 1].name + (standing(people, i).mood === "done" ? ", filled" : `, ${terms(i).open} days`);
    s.label = side === "recruiter" ? late : undefined;
    s.stage.wake();
  }, [side, people, state]);
  // A link can open on either of the other sides.
  useEffect(() => {
    const to = new URLSearchParams(location.search).get("side") as Side;
    if (state === "ready" && SIDES.includes(to) && to !== "candidate") see(to, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const crane = stop === JOBS.length;
  const showAll = () => (site.current?.play(false), setForm(false), setNote(null), setList(true));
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
      if (side !== "candidate") return void (e.key === "Escape" && setOpen(0));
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
  }, [crane, form, list, side]);
  // A job counts as looked at once you have got there.
  useEffect(() => {
    if (stop > 0 && stop < LAST && !moving) setSeen((s) => (s.includes(stop) ? s : [...s, stop]));
  }, [stop, moving]);
  useEffect(() => {
    if (follow && stop === FOLLOW && !moving) setForm(true);
  }, [follow, stop, moving]);

  const ready = state === "ready";
  const mine = side === "candidate";
  const outside = stop === 0;
  const end = mine && stop === LAST;
  const job = mine ? JOBS[stop - 1] : undefined;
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
    <main className={`sj ${ready ? "ready" : ""} ${outside ? "out" : end ? "end" : "in"} ${moving ? "moving" : ""} ${form || list ? "asking" : ""} ${side}`}>
      <div className="sj-stage" ref={host} />
      <div className="sj-shade" aria-hidden="true" />

      <header className="sj-top">
        <AllDemos />
        <button className="sj-brand" onClick={() => (mine ? site.current?.leave() : setOpen(0))} aria-label="Brace & Ledger, back outside">
          Brace &amp; Ledger
        </button>
        <div className="sj-sides" role="group" aria-label="Whose side to see it from">
          {SIDES.map((v) => (
            <button key={v} disabled={!ready} aria-pressed={side === v} onClick={() => side !== v && see(v, v === "candidate" ? 0 : open || (job ? stop : 0))}>
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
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
          <div className={`sj-pins ${!mine || outside || end ? "jobs" : "notes"}`}>
            {Array.from({ length: PINS }, (_, i) => (
              <button
                key={i}
                hidden
                ref={(b) => void (pins.current[i] = b)}
                className={side === "recruiter" ? standing(people, i + 1).mood : undefined}
                aria-pressed={!mine ? open === i + 1 : job ? note === job.notes[i] : undefined}
                onClick={() => (job ? setNote((n) => (n === job.notes[i] ? null : job.notes[i])) : pick.current(i + 1))}
              >
                <i />
                <span />
              </button>
            ))}
          </div>

          {job && crane && !moving && !list && landed === null && (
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

          {job && crane && !moving && !form && !list && (landed !== null || !driven) && (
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

          {mine && (outside || end) && !list && (
            <section className="sj-dock">
              <div className="sj-hello" key={stop}>
                {outside ? <h1>Let them stand in the job before they apply</h1> : <h2>Six jobs, one site</h2>}
                <p>{outside ? "For construction recruiters. Follow one person from applying to an interview, from all three sides." : "The recruiter, the jobs and the pay are made up. We could build this for the sites you're filling."}</p>
              </div>
              <div className="sj-bar">
                {outside ? (
                  <>
                    <button className="sj-main" onClick={() => (site.current?.go(FOLLOW), setFollow(true))}>
                      Follow one hire
                    </button>
                    <button className="sj-plain" ref={opener} onClick={showAll}>
                      All six jobs
                    </button>
                  </>
                ) : (
                  <>
                    <a className="sj-main" href="https://gainwright.ai/book">
                      Book a call
                    </a>
                    <button className="sj-plain" ref={opener} onClick={showAll}>
                      All jobs
                    </button>
                  </>
                )}
                <button className="sj-plain" aria-pressed={playing} onClick={() => site.current?.play(!playing)}>
                  {playing ? "Pause" : "Show me round"}
                </button>
              </div>
              {outside && !moved && (
                <p className="sj-hint">
                  <span className="sj-touch">Or swipe up to go round them all</span>
                  <span className="sj-mouse">Or scroll to go round them all</span>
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
                <button className="sj-main" onClick={() => (site.current?.play(false), setFollow(false), setForm(true))}>
                  Put me forward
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
                <button className="sj-plain" ref={opener} onClick={showAll}>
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
                setFollow(false);
                if (i !== stop) site.current?.go(i);
              }}
              onOut={outside ? undefined : () => (setList(false), site.current?.leave())}
              onClose={shut}
            />
          )}

          {job && form && (
            <Forward
              key={job.id}
              stop={stop}
              example={follow}
              onClose={() => (setForm(false), setFollow(false))}
              onSend={(p) => {
                move({ do: "apply", person: { ...p, id: `mine-${stop}`, job: stop, stood: seen.includes(stop), landed: crane && landed !== null ? landed : undefined, stage: "in", mine: true } });
                see("recruiter", stop);
              }}
            />
          )}

          {side === "recruiter" && <Recruiter list={people} job={open} onJob={setOpen} onAct={move} onSide={see} />}
          {side === "client" && <Client key={open} list={people} job={open} onJob={setOpen} onAct={move} onSide={see} />}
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
        {onOut && <button onClick={onOut}>See the whole site</button>}
        <a href="/scenes/site-jobs/credits.txt" target="_blank" rel="noreferrer">
          3D model credits
        </a>
      </footer>
    </section>
  );
}

/** Putting yourself forward. It lands on the recruiter's side of the page, and nothing typed here goes any further. */
function Forward({ stop, example, onClose, onSend }: { stop: number; example: boolean; onClose: () => void; onSend: (p: Pick<Person, "name" | "ticket" | "free" | "onTime">) => void }) {
  const job = JOBS[stop - 1];
  const top = useRef<HTMLHeadingElement>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => (example ? top.current : first.current)?.focus({ preventScroll: true }), [example]);
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const v = (k: string) => String(d.get(k) ?? "").trim();
    const ticket = ({ Yes: "ok", "Booked in": "booked" } as const)[v("ticket")] ?? "none";
    onSend({ name: v("name"), ticket, free: v("free") === "Later" ? "later on" : job.start.toLowerCase().replace("monday", "Monday"), onTime: v("free") !== "Later" });
  };
  return (
    <section className="sj-form" role="dialog" aria-label={`Put me forward: ${job.name}`}>
      <button className="sj-close" aria-label="Close" onClick={onClose}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
      <form onSubmit={send}>
        <h2 ref={top} tabIndex={-1}>
          {job.name}
        </h2>
        {example && <p className="sj-eg">We&apos;ve filled this in for Jo, who wants the job. Send it and see where it goes.</p>}
        <label>
          Your name
          <input ref={first} name="name" required maxLength={40} autoComplete="off" defaultValue={example ? EXAMPLE.name : ""} />
        </label>
        <label>
          Mobile
          <input name="phone" type="tel" required maxLength={20} pattern="[\d +\(\)]{7,}" title="A phone number" autoComplete="off" defaultValue={example ? EXAMPLE.phone : ""} />
        </label>
        <fieldset>
          <legend>Got your {job.ticket}?</legend>
          {["Yes", "Booked in", "Not yet"].map((t, i) => (
            <label key={t}>
              <input type="radio" name="ticket" value={t} defaultChecked={!i} />
              <span>{t}</span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Free to start</legend>
          {[job.start, "Later"].map((t, i) => (
            <label key={t}>
              <input type="radio" name="free" value={t} defaultChecked={!i} />
              <span>{t}</span>
            </label>
          ))}
        </fieldset>
        <button className="sj-main">Put me forward</button>
        <small>This is a demo. What you type stays on this page.</small>
      </form>
    </section>
  );
}
