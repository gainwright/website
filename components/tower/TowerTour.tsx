"use client";

import { useEffect, useRef, useState } from "react";
import AllDemos from "@/components/AllDemos";
import { reportCrash } from "@/lib/crash/browser";
import { ROOMS, SIZES, sizeOf } from "@/lib/tower/drawing";
import { HOMES, height, home, pounds } from "@/lib/tower/homes";
import { keepPlan } from "@/lib/tower/sheet";
import type { Tower } from "@/lib/tower/tower";
import BookVisit from "./BookVisit";
import FloorPlan from "./FloorPlan";
import Sheet from "./Sheet";

const MARKS = 3;
const STOPS = ["The tower", "Terrace", "Living room", "Dining room", "Kitchen", "Bedroom", "Bathroom", "Poolside", "From the water"];

/** The whole page: a tower on a bay, any floor of it, and the walk round the home up there. */
export default function TowerTour() {
  const host = useRef<HTMLDivElement>(null);
  const tower = useRef<Tower | null>(null);
  const tag = useRef<HTMLDivElement>(null);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);
  const you = useRef<SVGGElement>(null);
  const youBig = useRef<SVGGElement>(null);
  const [sheet, setSheet] = useState<"plan" | "visit" | null>(null);
  const [calm, setCalm] = useState(true);
  const [load, setLoad] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [level, setLevel] = useState(HOMES);
  const [over, setOver] = useState<number | null>(null);
  const [stop, setStop] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moved, setMoved] = useState(false);
  const [rise, setRise] = useState<{ floors: number; says: string } | null>(null);
  const [walked, setWalked] = useState(false);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Tower } = await import("@/lib/tower/tower");
        if (off || !host.current) return;
        const t = new Tower(host.current, { onStop: (i) => (setStop(i), i > 0 && setMoved(true)), onLevel: setLevel, onOver: setOver, onPlay: setPlaying, onTouch: () => {}, onMoving: setMoving, onRise: setRise });
        tower.current = t;
        t.onLabels = () => {
          const at = t.tag();
          const el = tag.current;
          if (el) {
            el.style.visibility = at ? "visible" : "hidden";
            if (at) el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
          }
          const me = t.spot();
          for (const g of [you.current, youBig.current]) {
            if (!g) continue;
            g.setAttribute("visibility", me ? "visible" : "hidden");
            if (me) g.setAttribute("transform", `translate(${me.x.toFixed(2)} ${(-me.y).toFixed(2)}) rotate(${me.turn.toFixed(1)})`);
          }
          const l = t.labels();
          spots.current.forEach((b, i) => {
            if (!b) return;
            b.hidden = !l[i];
            if (!l[i]) return;
            b.style.transform = `translate(${l[i].x.toFixed(1)}px, ${l[i].y.toFixed(1)}px)`;
            if (b.dataset.to !== l[i].name) ((b.dataset.to = l[i].name), (b.lastElementChild!.textContent = l[i].name));
          });
        };
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Tower }).tour = t;
        setCalm(t.stage.still);
        await t.start((s) => !off && setLoad(s));
        if (!off) setState("ready");
      } catch (e) {
        console.error(e);
        if (off) return;
        setState("failed");
        reportCrash(e, "the tower did not open");
      }
    })();
    return () => {
      off = true;
      tower.current?.dispose();
      tower.current = null;
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // A sheet has the keyboard to itself.
      if (document.querySelector("dialog[open]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const walk = /^Key[WASD]$/.test(e.code);
      // The floor slider needs the arrows itself.
      if ((e.target as HTMLElement).tagName === "INPUT" && !walk && !/^(Escape|Shift)/.test(e.code)) return;
      if (!tower.current?.key(e.code, e.repeat)) return;
      e.preventDefault();
      if (walk) setWalked(true);
    };
    const up = (e: KeyboardEvent) => tower.current?.letGo(e.code);
    // Nothing says a key came up while you were in another window. Cmd swallows it too.
    const all = () => tower.current?.letGo();
    const cmd = (e: KeyboardEvent) => (e.key === "Meta" ? all() : up(e));
    addEventListener("keydown", key);
    addEventListener("keyup", cmd);
    addEventListener("blur", all);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("keyup", cmd);
      removeEventListener("blur", all);
    };
  }, []);

  const ready = state === "ready";
  const outside = stop === 0;
  const end = stop === STOPS.length - 1;
  // The plan on show stays put while a sheet is open over it.
  const visit = (name: string) => {
    setSheet(null);
    tower.current?.visit(name);
  };
  const it = home(level);
  const shown = home(outside ? (over ?? level) : level);
  return (
    <main className={`tw ${ready ? "ready" : ""} ${outside ? "out" : end ? "end" : "in"} ${moving ? "moving" : ""} ${moved ? "moved" : ""}`}>
      <div className="tw-stage" ref={host} />
      <div className="tw-shade" aria-hidden="true" />

      <header className="tw-top">
        <AllDemos />
        <button className="tw-brand" onClick={() => tower.current?.leave()} aria-label="Skerryvane, back to the tower">
          Skerryvane
        </button>
        <a href="https://gainwright.ai/book">
          <span>A made-up building, by Gainwright.</span> <b>Want one<span> for yours</span>?</b>
        </a>
      </header>

      {!ready && (
        <section className="tw-wait">
          <p>{state === "failed" ? "Your browser couldn't open the tower. Try it in an up-to-date Chrome, Safari or Edge." : "Lighting the lamps"}</p>
          {state === "loading" && (
            <div role="progressbar" aria-label="Opening the tower" aria-valuenow={Math.round(load * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ transform: `scaleX(${load})` }} />
            </div>
          )}
        </section>
      )}

      {ready && rise && (
        <section className="tw-rise">
          <p className="tw-count" aria-hidden="true" data-on={rise.floors > 0}>
            <b>{String(rise.floors).padStart(2, "0")}</b>
            <span>{rise.floors === 1 ? "floor" : "floors"}</span>
          </p>
          <h1 key={rise.says} aria-live="polite">
            {rise.says}
          </h1>
          <button className="tw-plain" onClick={() => tower.current?.skip()}>
            Skip
          </button>
        </section>
      )}

      {ready && !rise && (
        <>
          <div className="tw-tag" ref={tag} aria-hidden="true">
            <p>
              {shown.name} <span>{shown.taken ? "Taken" : pounds(shown.price)}</span>
            </p>
          </div>
          <div className="tw-spots">
            {Array.from({ length: MARKS }, (_, i) => (
              <button key={i} hidden ref={(b) => void (spots.current[i] = b)} onClick={(e) => tower.current?.visit(e.currentTarget.dataset.to!)}>
                <i />
                <span />
              </button>
            ))}
          </div>

          <div className="tw-lift">
            <output aria-hidden="true" style={{ bottom: `calc(${(level - 1) / (HOMES - 1)} * (100% - 28px))` }}>
              {level}
            </output>
            <input type="range" min={1} max={HOMES} value={level} onChange={(e) => tower.current?.pick(+e.target.value)} aria-label="Floor" aria-valuetext={`${home(level).name}, ${height(level)} metres above the water`} />
          </div>

          <section className="tw-dock">
            {outside && (
              <div className="tw-hello">
                <h1>Pick a floor and look out</h1>
                <p>{HOMES} homes on the bay, one to a floor. The higher you go, the further you see.</p>
              </div>
            )}
            {end && (
              <div className="tw-hello">
                <h2>That was {home(level).name.toLowerCase()}</h2>
                <p>Skerryvane isn&apos;t real. We could build a walk like this for a place that is.</p>
              </div>
            )}
            {!outside && !end && (
              <button className="tw-back" onClick={() => tower.current?.leave()}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M10 3 5 8l5 5" />
                </svg>
                Back outside
              </button>
            )}
            {!outside && !end && (
              <p className="tw-here" aria-live="polite">
                <b>{STOPS[stop]}</b>
                <span>
                  {home(level).name}, {height(level)} m above the water
                </span>
              </p>
            )}
            {outside && (
              <p className="tw-facts" aria-live="polite">
                <b>{shown.name}</b>
                <span>{height(shown.level)} m up</span>
                <span>Own pool</span>
                <span>{shown.taken ? "Taken" : `${pounds(shown.price)}, example price`}</span>
              </p>
            )}
            <div className="tw-bar">
              {outside && (
                <button className="tw-main" onClick={() => tower.current?.enter()}>
                  Step inside
                </button>
              )}
              {end && (
                <a className="tw-main" href="https://gainwright.ai/book">
                  Book a call
                </a>
              )}
              {!outside && !end && (
                <span className="tw-steps">
                  <button aria-label="Previous room" onClick={() => tower.current?.step(-1)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M10 3 5 8l5 5" />
                    </svg>
                  </button>
                  <button aria-label="Next room" onClick={() => tower.current?.step(1)}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="m6 3 5 5-5 5" />
                    </svg>
                  </button>
                </span>
              )}
              <button className="tw-plain" aria-pressed={playing} onClick={() => tower.current?.play(!playing)}>
                {playing ? "Pause" : "Show me round"}
              </button>
              {!outside && !end && (
                <button className="tw-main" onClick={() => setSheet("visit")}>
                  Book a visit
                </button>
              )}
              {end && (
                <button className="tw-plain" onClick={() => tower.current?.leave()}>
                  Start again
                </button>
              )}
            </div>
            {outside && (
              <div className="tw-foot">
                {!moved && (
                  <p className="tw-hint">
                    <span className="tw-touch">Or swipe up to fly in</span>
                    <span className="tw-mouse">Or scroll to fly in</span>
                  </p>
                )}
                {!calm && (
                  <button className="tw-again" onClick={() => tower.current?.build()}>
                    Watch it go up again
                  </button>
                )}
              </div>
            )}
            {!outside && !end && !walked && <p className="tw-hint tw-mouse">Walk with W, A, S and D. Drag to look round.</p>}
          </section>

          {!outside && !end && (
            <aside className="tw-map" aria-label="Floor plan">
              <FloorPlan here={STOPS[stop]} names={false} you={you} onRoom={(name) => (matchMedia("(pointer: fine) and (min-width: 901px)").matches ? visit(name) : setSheet("plan"))} />
              <button onClick={() => setSheet("plan")}>Floor plan</button>
            </aside>
          )}
          {sheet === "plan" && (
            <Sheet name={`Floor plan, ${it.name}`} className="tw-floor" onClose={() => setSheet(null)}>
              <FloorPlan here={STOPS[stop]} names you={youBig} onRoom={visit} />
              <div className="tw-about">
                <h2>{it.name}</h2>
                <p>
                  {height(level)} m above the water. {it.taken ? "Taken." : `${pounds(it.price)}, example price.`}
                </p>
                <ul>
                  {ROOMS.map((r) => (
                    <li key={r.name}>
                      <button aria-current={r.name === STOPS[stop] || undefined} onClick={() => visit(r.name)}>
                        <span>{r.name}</span>
                        <span>{sizeOf(r) ? `${sizeOf(r)} m²` : r.name === "Terrace" ? `${SIZES.outside} m² in all` : `Pool ${SIZES.pool}`}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="tw-bar">
                  <button className="tw-main" onClick={() => setSheet("visit")}>
                    Book a visit
                  </button>
                  <button className="tw-plain" onClick={() => void keepPlan(level)}>
                    Download the plan
                  </button>
                </div>
              </div>
            </Sheet>
          )}
          {sheet === "visit" && <BookVisit level={level} onLevel={(l) => tower.current?.pick(l)} onClose={() => setSheet(null)} />}
        </>
      )}
    </main>
  );
}
