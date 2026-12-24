"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { applied, checks, CLIENT, filled, free, ready, shown, standing, terms, type Act, type Person } from "@/lib/site/desk";
import { JOBS, pounds } from "@/lib/site/jobs";

export type Side = "candidate" | "recruiter" | "client";
export const SIDES: Side[] = ["candidate", "recruiter", "client"];
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

export const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={back ? "M10 3 5 8l5 5" : "m6 3 5 5-5 5"} />
  </svg>
);
const Tick = ({ ok }: { ok: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={ok ? "m3 8.5 3.5 3.5L13 4.5" : "m4.5 4.5 7 7m0-7-7 7"} />
  </svg>
);

type Props = {
  list: Person[];
  /** The job that is open, or 0 for all of them. */
  job: number;
  onJob: (i: number) => void;
  onAct: (a: Act) => void;
  /** To another side, with the same job open. */
  onSide: (s: Side) => void;
};

/** The panel both of them use: a heading that gets the focus when it changes, something to scroll, and what to do next. */
function Panel({ kind, title, sub, back, children, foot }: { kind: Side; title: string; sub: ReactNode; back?: () => void; children: ReactNode; foot: ReactNode }) {
  const top = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLUListElement>(null);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    if (body.current) body.current.scrollTop = 0;
  }, [title]);
  // The button you pressed may be gone, booked or sent, and the keyboard has to be somewhere.
  useEffect(() => {
    if (document.activeElement === document.body) top.current?.focus({ preventScroll: true });
  });
  return (
    <section className={`sj-form sj-all sj-side ${kind}`} aria-label={kind === "client" ? "What the client sees" : "What the recruiter sees"}>
      <div className="sj-head">
        {kind === "client" && !back && <p className="sj-firm">{CLIENT} Construction</p>}
        {back && (
          <button className="sj-back" onClick={back}>
            <Arrow back /> All six jobs
          </button>
        )}
        <h2 ref={top} tabIndex={-1}>
          {title}
        </h2>
        <div className="sj-sub">{sub}</div>
      </div>
      <ul ref={body}>{children}</ul>
      <footer>{foot}</footer>
    </section>
  );
}
function Row({ job, right, say, mood, chip, onClick }: { job: number; right: string; say: string; mood: string; chip: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick}>
        <span>
          <b>{JOBS[job - 1].name}</b>
          <b>{right}</b>
        </span>
        <span>{say}</span>
        <span className={`sj-chip ${mood}`}>{chip}</span>
        <Arrow />
      </button>
    </li>
  );
}
function Checks({ who }: { who: Person }) {
  return (
    <ul className="sj-checks">
      {checks(who).map((c) => (
        <li key={c.say} className={c.ok ? "sj-yes" : "sj-no"}>
          <Tick ok={c.ok} />
          <span className="sj-hide">{c.ok ? "Yes: " : "No: "}</span>
          {c.say}
        </li>
      ))}
    </ul>
  );
}

/** Every job with what it is worth and who has applied, and for one job, the people themselves. */
export function Recruiter({ list, job, onJob, onAct, onSide }: Props) {
  const jobs = JOBS.map((_, i) => i + 1);
  if (!job) {
    const waiting = jobs.filter((i) => !filled(list, i));
    const won = jobs.filter((i) => filled(list, i)).reduce((s, i) => s + terms(i).worth, 0);
    return (
      <Panel
        kind="recruiter"
        title="Your six jobs"
        sub={
          <p>
            <b>{pounds(waiting.reduce((s, i) => s + terms(i).worth, 0))}</b> of margin is waiting on them{won ? <>, and <b>{pounds(won)}</b> is in the bag</> : null}. {people(list.length)} applied, and {list.filter(ready).length} have the right ticket and can start on time.
          </p>
        }
        foot={<small>The people and the money are made up.</small>}
      >
        {jobs.map((i) => {
          const l = applied(list, i);
          const s = standing(list, i);
          return <Row key={i} job={i} right={pounds(terms(i).worth)} say={s.mood === "done" ? `Took ${terms(i).open} days.` : `${terms(i).open} days open. ${l.length} applied, ${l.filter(ready).length} ready to go.`} mood={s.mood} chip={s.say} onClick={() => onJob(i)} />;
        })}
      </Panel>
    );
  }
  const j = JOBS[job - 1];
  const t = terms(job);
  const l = applied(list, job);
  const short = l.filter((p) => p.stage === "short").length;
  const done = filled(list, job);
  const mine = l.find((p) => p.mine);
  return (
    <Panel
      kind="recruiter"
      title={j.name}
      back={() => onJob(0)}
      sub={
        <>
          <p>
            {pounds(j.pay)} a day to them and {pounds(t.margin)} a day to you. Over {t.weeks} weeks that&apos;s <b>{pounds(t.worth)}</b>.
          </p>
          <p className="sj-news" role="status">
            {done ? `Filled in ${t.open} days.` : mine?.stage === "in" ? `${mine.name} has just applied. ${mine.ticket === "ok" ? "Ticket checked, ready to shortlist." : "No ticket yet, so think before you send them."}` : ""}
          </p>
        </>
      }
      foot={
        done ? (
          <a className="sj-main" href="https://gainwright.ai/book">
            Build this for my jobs
          </a>
        ) : short ? (
          <button className="sj-main" onClick={() => onAct({ do: "send", job })}>
            Send {short} to {CLIENT}
          </button>
        ) : l.some((p) => p.stage === "sent" || p.stage === "booked") ? (
          <button className="sj-main" onClick={() => onSide("client")}>
            See what {CLIENT} sees
          </button>
        ) : (
          <>
            <small>Shortlist someone to send.</small>
            <button onClick={() => onSide("candidate")}>Stand in this job</button>
          </>
        )
      }
    >
      {l.map((p) => (
        <li key={p.id} className={`sj-person ${p.mine ? "mine" : ""} ${p.stage}`}>
          <h3>
            {p.name}
            {p.mine ? <em>Just in</em> : p.years !== undefined && <span>{p.years} years in</span>}
          </h3>
          <Checks who={p} />
          <div className="sj-do">
            {(p.stage === "in" || p.stage === "short") && !done && (
              <button className={`sj-plain ${p.stage === "short" ? "on" : ""}`} aria-pressed={p.stage === "short"} aria-label={`Shortlist ${p.name}`} onClick={() => onAct({ do: "short", id: p.id })}>
                {p.stage === "short" ? (
                  <>
                    <Tick ok /> Shortlisted
                  </>
                ) : (
                  "Shortlist"
                )}
              </button>
            )}
            {p.stage === "sent" && <p>With {CLIENT} now</p>}
            {p.stage === "booked" && (
              <>
                <p>
                  <b>Interview {p.slot}</b>
                </p>
                {!done && (
                  <button className="sj-plain" aria-label={`${p.name} got the job`} onClick={() => onAct({ do: "place", id: p.id })}>
                    Got the job
                  </button>
                )}
              </>
            )}
            {p.stage === "placed" && (
              <p>
                <b>Placed.</b> {pounds(t.worth)} to you.
              </p>
            )}
          </div>
        </li>
      ))}
    </Panel>
  );
}

/** What a recruiter's client gets: their own site, who is lined up for each job, and a time to meet them. */
export function Client({ list, job, onJob, onAct, onSide }: Props) {
  const [asking, setAsking] = useState("");
  const jobs = JOBS.map((_, i) => i + 1);
  if (!job) {
    const meet = jobs.flatMap((i) => shown(list, i)).filter((p) => p.stage === "sent").length;
    return (
      <Panel
        kind="client"
        title="Who's coming to your site"
        sub={<p>{meet ? `${people(meet)} to meet, tickets checked by Brace & Ledger.` : "Nobody waiting on you. Brace & Ledger are on it."}</p>}
        foot={
          <>
            <small>Give each client a page like this.</small>
            <a href="https://gainwright.ai/book">Want one?</a>
          </>
        }
      >
        {jobs.map((i) => {
          const l = shown(list, i);
          const s = standing(list, i);
          const n = l.filter((p) => p.stage === "sent").length;
          const chip = s.mood === "done" ? "Filled" : l.some((p) => p.stage === "booked") ? s.say : n ? `${n} to meet` : "Shortlist on its way";
          return <Row key={i} job={i} right={`${pounds(terms(i).charge)} a day`} say={`${JOBS[i - 1].where}. Starts ${JOBS[i - 1].start.toLowerCase().replace("monday", "Monday")}.`} mood={s.mood === "done" ? "done" : l.length ? "moving" : "open"} chip={chip} onClick={() => onJob(i)} />;
        })}
      </Panel>
    );
  }
  const j = JOBS[job - 1];
  const l = shown(list, job);
  const met = l.find((p) => p.stage === "booked");
  const done = filled(list, job);
  const slots = free(list);
  return (
    <Panel
      kind="client"
      title={j.name}
      back={() => onJob(0)}
      sub={
        <>
          <p>
            {pounds(terms(job).charge)} a day, all in. {j.where}.
          </p>
          <p className="sj-news" role="status">
            {met && !done ? `Booked. ${met.name} has the time and the gate address.` : ""}
          </p>
        </>
      }
      foot={
        met || done ? (
          <button className="sj-main" onClick={() => onSide("recruiter")}>
            Back to the recruiter
          </button>
        ) : (
          <>
            <small>{l.length ? "Pick a time to meet them." : "You'll see them here first."}</small>
            <button onClick={() => onSide(l.length ? "candidate" : "recruiter")}>{l.length ? "Stand in this job" : "Go and shortlist"}</button>
          </>
        )
      }
    >
      {!l.length && (
        <li className="sj-none">
          Brace &amp; Ledger are checking {people(applied(list, job).length)} for this one.
        </li>
      )}
      {l.map((p) => (
        <li key={p.id} className={`sj-person ${p.stage}`}>
          <h3>
            {p.name}
            {p.years !== undefined && <span>{p.years} years in</span>}
          </h3>
          <Checks who={p} />
          <div className="sj-do">
            {p.stage === "sent" && !done && asking !== p.id && slots.length > 0 && (
              <button className="sj-plain" aria-label={`Meet ${p.name}`} onClick={() => setAsking(p.id)}>
                Book an interview
              </button>
            )}
            {p.stage === "sent" && !done && !slots.length && <p>Ask us for another time</p>}
            {p.stage === "sent" &&
              !done &&
              asking === p.id &&
              slots.map((s, i) => (
                <button key={s} autoFocus={!i} className="sj-plain" onClick={() => (onAct({ do: "book", id: p.id, slot: s }), setAsking(""))}>
                  {s}
                </button>
              ))}
            {p.stage === "booked" && (
              <p>
                <b>Interview {p.slot}</b>, in the site office
              </p>
            )}
            {p.stage === "placed" && (
              <p>
                <b>Starts {j.start.toLowerCase().replace("monday", "Monday")}</b>
              </p>
            )}
          </div>
        </li>
      ))}
    </Panel>
  );
}
