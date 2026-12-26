"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AllDemos from "@/components/AllDemos";
import { reportCrash } from "@/lib/crash/browser";
import type { Garden } from "@/lib/garden/garden";
import { CLADS, DOORS, SIZES, START, USES, pounds, total, type Choice } from "@/lib/garden/options";

const GROUPS = [
  { key: "size", name: "Size", list: SIZES },
  { key: "clad", name: "Cladding", list: CLADS },
  { key: "doors", name: "Doors", list: DOORS },
  { key: "use", name: "Inside", list: USES },
] as const;

const small = () => matchMedia("(max-width: 900px), (max-aspect-ratio: 11/10)").matches;

/** The whole page: a garden with a room in it, and the choices that change it. */
export default function GardenRoom() {
  const host = useRef<HTMLDivElement>(null);
  const garden = useRef<Garden | null>(null);
  const [load, setLoad] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [choice, setChoice] = useState<Choice>(START);
  const [spot, setSpot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [evening, setEvening] = useState(false);
  const [tab, setTab] = useState<(typeof GROUPS)[number]["key"]>("clad");
  /** The controls. On a phone they start tucked away, so the garden gets the screen. */
  const [shown, setShown] = useState(false);
  const [stop, setStop] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Garden } = await import("@/lib/garden/garden");
        if (off || !host.current) return;
        const g = new Garden(host.current, { onInside: setSpot, onBusy: setBusy, onDoors: setOpen, onEvening: setEvening, onPlay: setPlaying, onTouch: () => small() && setShown(false), onStop: (i) => (setStop(i), i > 0 && setMoved(true)) });
        setShown(!small());
        garden.current = g;
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Garden }).tour = g;
        await g.start((s) => !off && setLoad(s));
        if (!off) setState("ready");
      } catch (e) {
        console.error(e);
        if (off) return;
        setState("failed");
        reportCrash(e, "the garden did not open");
      }
    })();
    return () => {
      off = true;
      garden.current?.dispose();
      garden.current = null;
    };
  }, []);

  useEffect(() => garden.current?.tuck(!shown), [shown]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (garden.current?.key(e.key)) e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const pick = useCallback((change: Partial<Choice>) => {
    setChoice((c) => ({ ...c, ...change }));
    garden.current?.set(change).catch((e) => {
      console.error(e);
      reportCrash(e, "a choice did not show");
    });
  }, []);
  const dusk = (on: boolean) => {
    setEvening(on);
    garden.current?.dusk(on);
  };

  const ready = state === "ready";
  const inside = spot !== null;
  const stops = ready ? garden.current!.stops() : [];
  const groups = inside ? GROUPS.filter((g) => g.key === "use") : GROUPS;
  return (
    <main className={`gr ${inside ? "in" : "out"} ${ready ? "ready" : ""} ${evening ? "eve" : ""} ${shown ? "shown" : ""}`}>
      <div className="gr-stage" ref={host} />
      <div className="gr-shade" aria-hidden="true" />

      <header className="gr-top">
        <AllDemos />
        <button className="gr-brand" onClick={() => garden.current?.leave()} aria-label="Elderbrook Garden Rooms, back to the garden">
          Elderbrook <span>Garden Rooms</span>
        </button>
        <a href="https://gainwright.ai/book">
          <span>A made-up firm, built by Gainwright.</span> <b>Want one<span> for yours</span>?</b>
        </a>
      </header>

      {!ready && (
        <section className="gr-wait">
          <p>{state === "failed" ? "Your browser couldn't open the garden. Try it in an up-to-date Chrome, Safari or Edge." : "Opening the garden"}</p>
          {state === "loading" && (
            <div role="progressbar" aria-label="Opening the garden" aria-valuenow={Math.round(load * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ transform: `scaleX(${load})` }} />
            </div>
          )}
        </section>
      )}

      {ready && (
        <>
          <nav className="gr-stops" aria-label="Walk through">
            {stops.map((s, i) => (
              <button key={s} aria-current={i === stop} aria-label={s} onClick={() => garden.current?.visit(s)}>
                <span>{s}</span>
              </button>
            ))}
          </nav>
          <div className="gr-dock">
            <p className="gr-here" aria-live="polite">
              {!moved && !playing ? (
                <>
                  <span className="gr-touch">Swipe up to walk in</span>
                  <span className="gr-mouse">Scroll to walk in</span>
                </>
              ) : (
                stops[stop]
              )}
            </p>
            <div className="gr-sky" role="group" aria-label="Time of day">
              <button aria-pressed={!evening} onClick={() => dusk(false)}>
                Day
              </button>
              <button aria-pressed={evening} onClick={() => dusk(true)}>
                Evening
              </button>
            </div>
            <div className="gr-bar">
              <button className="gr-play" aria-pressed={playing} onClick={() => (small() && setShown(false), garden.current?.play(!playing))}>
                <svg viewBox="0 0 16 16" aria-hidden="true">{playing ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M3 1.5v13l11-6.5z" />}</svg>
                {playing ? "Pause" : "Show me round"}
              </button>
              {!shown && (
                <button className="gr-main" onClick={() => (garden.current?.play(false), setShown(true))}>
                  Change the room
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {ready && shown && (
        <section className="gr-panel" aria-busy={busy}>
          <button className="gr-hide" onClick={() => setShown(false)}>
            Hide
          </button>
          {!inside && <h1>Try one in the garden</h1>}
          {inside && (
            <fieldset className="gr-spots">
              <legend>Stand here</legend>
              <div>
                {garden.current!.spots().map((s) => (
                  <button key={s.name} aria-pressed={spot === s.name} onClick={() => garden.current?.visit(s.name)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {!inside && (
            <nav className="gr-tabs" aria-label="Choices">
              {GROUPS.map((g) => (
                <button key={g.key} aria-current={tab === g.key} onClick={() => setTab(g.key)}>
                  {g.name}
                </button>
              ))}
            </nav>
          )}
          {groups.map((g) => (
            <fieldset key={g.key} className={`gr-${g.key} ${inside || tab === g.key ? "now" : ""}`}>
              <legend>{g.name}</legend>
              <div>
                {g.list.map((o) => (
                  <button key={o.id} aria-pressed={choice[g.key] === o.id} onClick={() => pick({ [g.key]: o.id } as Partial<Choice>)}>
                    {"chip" in o && <i style={{ background: o.chip }} />}
                    <span>{o.name}</span>
                    {"note" in o && <small>{o.note}</small>}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <footer>
            {!inside && (
              <p>
                <b>{pounds(total(choice))}</b> <span>Example price, fitted</span>
              </p>
            )}
            <div>
              <button className="gr-plain" aria-pressed={open} onClick={() => garden.current?.open(!open)}>
                {open ? "Close the doors" : "Open the doors"}
              </button>
              <button className="gr-main" onClick={() => (small() && setShown(false), inside ? garden.current?.leave() : garden.current?.stepIn())}>
                {inside ? "Back to the garden" : "Step inside"}
              </button>
            </div>
          </footer>
        </section>
      )}
    </main>
  );
}
