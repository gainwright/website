"use client";

import { useEffect, useState } from "react";

/**
 * The audit picture and an example page from a Gain Audit report, joined up: tick the jobs you would
 * hand over and the page adds up what comes back, while the stopwatch photo names the job being
 * timed. Made-up figures, at 48 working weeks and £50 an hour.
 */
const ROWS: [string, number][] = [
  ["Chasing invoices", 6],
  ["Re-keying orders", 5],
  ["Writing quotes", 4],
  ["Month-end pack", 3],
  ["Booking jobs in", 2],
];
const RATE = 50;
const WEEKS = 48;
const pounds = (n: number) => "£" + n.toLocaleString("en-GB");
const two = (n: number) => String(n).padStart(2, "0");

export default function AuditViz() {
  const [picked, setPicked] = useState<boolean[]>([true, true, false, false, false]);
  const [last, setLast] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const max = ROWS[0][1];
  const hours = ROWS.reduce((sum, [, h], i) => sum + (picked[i] ? h : 0), 0);
  const toggle = (i: number) => {
    setPicked((p) => p.map((v, n) => (n === i ? !v : v)));
    setLast(i);
    setSecs(0);
  };
  return (
    <div className="audit-viz">
      <figure className="audit-photo">
        <img
          src="/images/plate-07-timing-the-work.webp"
          alt="A clipboard with a timing sheet, a stopwatch and a blue pencil on an office desk, with a keyboard and a stack of invoices behind"
          width="1280"
          height="720"
          loading="lazy"
        />
        <figcaption className="audit-clock">
          <span className="mono">On the clock</span>
          <b>{ROWS[last][0]}</b>
          <span className="audit-time" aria-hidden="true">
            {two(Math.floor(secs / 60))}:{two(secs % 60)}
          </span>
        </figcaption>
      </figure>
      <figure className="report-mock">
        <div className="rm-head">
          <span className="mono">
            <b>Gain Audit</b>Where the hours go
          </span>
          <span className="mono">Example · tick what you&apos;d hand over</span>
        </div>
        <ul>
          {ROWS.map(([job, hrs], i) => (
            <li key={job} style={{ ["--w" as string]: `${(hrs / max) * 100}%`, ["--i" as string]: i }}>
              <button type="button" className="rm-row" aria-pressed={picked[i]} onClick={() => toggle(i)}>
                <span className="rm-tick" aria-hidden="true" />
                <span className="rm-job">{job}</span>
                <span className="rm-bar">
                  <i />
                </span>
                <span className="rm-hrs">{hrs} hrs/wk</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="rm-foot" aria-live="polite">
          <span>
            Back: <strong>{hours} hrs a week</strong>
          </span>
          <b>
            {pounds(hours * WEEKS * RATE)} a year at £{RATE} an hour
          </b>
        </div>
      </figure>
    </div>
  );
}
