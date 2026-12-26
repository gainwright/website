"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AllDemos from "@/components/AllDemos";
import { reportCrash } from "@/lib/crash/browser";
import type { Tour } from "@/lib/school/tour";
import { ROOMS, type Room } from "@/lib/school/places";

type Where = { room: Room; spot: string } | null;

/** The whole page: a live 3D school, with labels, a room card and ways round it on top. */
export default function SchoolTour() {
  const host = useRef<HTMLDivElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const tour = useRef<Tour | null>(null);
  const [load, setLoad] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [where, setWhere] = useState<Where>(null);
  const [flying, setFlying] = useState(false);
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState<{ in: number; of: number }>({ in: 0, of: 0 });

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Tour } = await import("@/lib/school/tour");
        if (off || !host.current) return;
        const t = new Tour(host.current, pins.current!, { onWhere: setWhere, onFlying: setFlying, onRoof: setOpen, onScore: setScore });
        tour.current = t;
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Tour }).tour = t;
        await t.start((s) => !off && setLoad(s));
        if (!off) setState("ready");
      } catch (e) {
        console.error(e);
        if (off) return;
        setState("failed");
        reportCrash(e, "the school did not open");
      }
    })();
    return () => {
      off = true;
      tour.current?.dispose();
      tour.current = null;
    };
  }, []);

  const go = useCallback((id: string) => tour.current?.enter(id), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (tour.current?.key(e.key)) e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const ready = state === "ready";
  return (
    <main className={`school ${where ? "in" : "out"} ${flying ? "flying" : ""} ${ready ? "ready" : ""}`}>
      <div className="school-stage" ref={host} />
      <div className="school-shade" aria-hidden="true" />
      <div className="school-pins" ref={pins}>
        {ROOMS.map((r) => (
          <button key={r.id} data-pin={r.id} className="school-pin" onClick={() => go(r.id)} disabled={!ready} tabIndex={where ? -1 : 0}>
            <span>{r.name}</span>
          </button>
        ))}
      </div>

      <header className="school-top">
        <AllDemos />
        <button className="school-brand" onClick={() => tour.current?.leave()} aria-label="Tarnbeck School, back to the outside view">
          <svg viewBox="0 0 512 512" aria-hidden="true">
            <path d="M96 90H416V270Q416 390 256 450Q96 390 96 270Z" fill="none" stroke="currentColor" strokeWidth="26" />
            <path d="M256 380V210M256 250Q170 250 150 170Q236 160 256 250Q276 160 362 170Q342 250 256 250" fill="currentColor" stroke="currentColor" strokeWidth="16" />
          </svg>
          Tarnbeck School
        </button>
        <a className="school-made" href="https://gainwright.ai/book">
          <span>A made-up school, built by Gainwright.</span> <b>Want one<span> for yours</span>?</b>
        </a>
      </header>

      {!where && (
        <section className="school-intro">
          <h1>Come and have a look round</h1>
          <p>{ready ? "Tap a room to step inside it. Drag to walk round the outside." : state === "failed" ? "Your browser couldn't open the 3D school. Try it in an up-to-date Chrome, Safari or Edge." : "Opening the school"}</p>
          {state === "loading" && (
            <div className="school-load" role="progressbar" aria-label="Opening the school" aria-valuenow={Math.round(load * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ transform: `scaleX(${load})` }} />
            </div>
          )}
          {ready && (
            <button className="school-main" onClick={() => tour.current?.lid(!open)}>
              {open ? "Put the roof back" : "Lift the roof off"}
            </button>
          )}
        </section>
      )}

      {where && (
        <section className="school-card" key={where.room.id} aria-live="polite">
          <h2>{where.room.name}</h2>
          <p>{where.room.shot && score.of > 0 ? `${score.in} in from ${score.of}` : where.room.line}</p>
          {where.room.shot && (
            <button className="school-main" onClick={() => tour.current?.shoot()} disabled={flying}>
              Take a shot
            </button>
          )}
          <div className="school-spots">
            {where.room.spots.map((s) => (
              <button key={s.name} aria-pressed={where.spot === s.name} onClick={() => tour.current?.spot(s.name)}>
                {s.name}
              </button>
            ))}
            {!where.room.spots.some((s) => s.name === where.spot) && <span className="school-seat">{where.spot}</span>}
          </div>
        </section>
      )}

      {ready && (
        <nav className="school-rooms" aria-label="Rooms">
          <button aria-current={!where} onClick={() => tour.current?.leave()}>
            Outside
          </button>
          {ROOMS.map((r) => (
            <button key={r.id} aria-current={where?.room.id === r.id} onClick={() => go(r.id)}>
              {r.name}
            </button>
          ))}
        </nav>
      )}
    </main>
  );
}
