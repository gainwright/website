"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Garden } from "@/lib/garden/garden";
import { CLADS, DOORS, SIZES, START, USES, pounds, total, type Choice } from "@/lib/garden/options";

const GROUPS = [
  { key: "size", name: "Size", list: SIZES },
  { key: "clad", name: "Cladding", list: CLADS },
  { key: "doors", name: "Doors", list: DOORS },
  { key: "use", name: "Inside", list: USES },
] as const;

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

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Garden } = await import("@/lib/garden/garden");
        if (off || !host.current) return;
        const g = new Garden(host.current, { onInside: setSpot, onBusy: setBusy, onDoors: setOpen });
        garden.current = g;
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Garden }).tour = g;
        await g.start((s) => !off && setLoad(s));
        if (!off) setState("ready");
      } catch (e) {
        console.error(e);
        if (!off) setState("failed");
      }
    })();
    return () => {
      off = true;
      garden.current?.dispose();
      garden.current = null;
    };
  }, []);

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
    garden.current?.set(change).catch((e) => console.error(e));
  }, []);
  const dusk = (on: boolean) => {
    setEvening(on);
    garden.current?.dusk(on);
  };

  const ready = state === "ready";
  const inside = spot !== null;
  const groups = inside ? GROUPS.filter((g) => g.key === "use") : GROUPS;
  return (
    <main className={`gr ${inside ? "in" : "out"} ${ready ? "ready" : ""} ${evening ? "eve" : ""}`}>
      <div className="gr-stage" ref={host} />
      <div className="gr-shade" aria-hidden="true" />

      <header className="gr-top">
        <button className="gr-brand" onClick={() => garden.current?.leave()} aria-label="Thrushcombe Garden Rooms, back to the garden">
          Thrushcombe <span>Garden Rooms</span>
        </button>
        <a href="https://gainwright.ai/book">
          <span>A made-up firm, built by Gainwright.</span> <b>Want one for yours?</b>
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
        <div className="gr-sky" role="group" aria-label="Time of day">
          <button aria-pressed={!evening} onClick={() => dusk(false)}>
            Day
          </button>
          <button aria-pressed={evening} onClick={() => dusk(true)}>
            Evening
          </button>
        </div>
      )}

      {ready && (
        <section className="gr-panel" aria-busy={busy}>
          {!inside && <h1>Try one in the garden</h1>}
          {inside && (
            <fieldset className="gr-spots">
              <legend>Stand here</legend>
              <div>
                {garden.current!.spots().map((s) => (
                  <button key={s.name} aria-pressed={spot === s.name} onClick={() => garden.current?.spot(s.name)}>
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
              <button className="gr-main" onClick={() => (inside ? garden.current?.leave() : garden.current?.stepIn())}>
                {inside ? "Back to the garden" : "Step inside"}
              </button>
            </div>
          </footer>
        </section>
      )}
    </main>
  );
}
