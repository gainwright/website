"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AllDemos from "@/components/AllDemos";
import { reportCrash } from "@/lib/crash/browser";
import type { Here, Loft } from "@/lib/loft/loft";
import { COVERS, HOUSES, LOFT, START, TODAY, WALLS, feet, fits, hasDormer, metres, pounds, price, type Choice } from "@/lib/loft/options";
import { floorArea, loftsOf, planning, type HouseId, type LoftId } from "@/lib/loft/plan";

const PORTAL = "https://www.planningportal.co.uk/permission/common-projects/loft-conversion/planning-permission";
const TABS = [
  { id: "house", name: "House" },
  { id: "loft", name: "Loft" },
  { id: "roof", name: "Roof" },
  { id: "you", name: "You" },
] as const;
const small = () => matchMedia("(max-width: 900px), (max-aspect-ratio: 11/10)").matches;
const m2 = (n: number) => `${Math.round(n)}\u00a0m²`;

/** A small drawing of each roof: the side of the house, or the front for a hip. */
function Shape({ loft }: { loft: LoftId }) {
  const roof = {
    now: "M4 24 22 6l18 18",
    light: "M4 24 22 6l18 18M27.5 11.5l6 6",
    dormer: "M4 24 22 6M22 8h14v14M36 20l4 4",
    hip: "M4 24 12 6h24v18",
    mansard: "M7 24 10 7h24l3 17",
  }[loft];
  return (
    <svg viewBox="0 0 44 28" aria-hidden="true">
      <path className="base" d="M2 24h40" />
      {loft === "hip" && <path className="ghost" d="M28 6l8 18" />}
      {loft === "light" && <path className="glass" d="M27.5 11.5l6 6" />}
      <path d={roof} />
    </svg>
  );
}

/** The whole page: a street of three houses, and what you could do with their lofts. */
export default function LoftTour() {
  const host = useRef<HTMLDivElement>(null);
  const loft = useRef<Loft | null>(null);
  const label = useRef<HTMLDivElement>(null);
  const ask = useRef<HTMLDialogElement>(null);
  const [load, setLoad] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [choice, setChoice] = useState<Choice>(START);
  const [tall, setTall] = useState(1.75);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("loft");
  const [shown, setShown] = useState(false);
  const [stop, setStop] = useState(0);
  const [here, setHere] = useState<Here | null>(null);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [moved, setMoved] = useState(false);
  const [shot, setShot] = useState("");

  const pick = useCallback((change: Partial<Choice>) => {
    const was = loft.current!.want;
    const next = { ...was, ...change };
    if (next.house !== was.house) {
      next.loft = fits(next.house, next.loft);
      if (was.cover === TODAY[was.house]) next.cover = TODAY[next.house];
    }
    setChoice(next);
    loft.current!.set(next).catch((e) => {
      console.error(e);
      reportCrash(e, "a choice did not show");
    });
  }, []);

  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { Loft } = await import("@/lib/loft/loft");
        if (off || !host.current) return;
        const l = new Loft(host.current, { onBusy: setBusy, onPlay: setPlaying, onHere: setHere, onTouch: () => small() && setShown(false), onStop: (i) => (setStop(i), i > 0 && setMoved(true)) });
        l.onHouse = (house) => pick({ house });
        l.onLabels = () => {
          const el = label.current;
          if (!el) return;
          const p = l.head();
          el.style.opacity = p ? "1" : "0";
          if (p) el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        };
        setShown(!small());
        loft.current = l;
        if (process.env.NODE_ENV !== "production") (window as unknown as { tour: Loft }).tour = l;
        await l.start((s) => !off && setLoad(s));
        if (!off) setState("ready");
      } catch (e) {
        console.error(e);
        if (off) return;
        setState("failed");
        reportCrash(e, "the street did not open");
      }
    })();
    return () => {
      off = true;
      loft.current?.dispose();
      loft.current = null;
    };
  }, [pick]);

  useEffect(() => loft.current?.tuck(!shown), [shown]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || ask.current?.open || (e.target as HTMLElement).tagName === "INPUT") return;
      if (loft.current?.key(e.key)) e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const grow = (m: number) => {
    setTall(m);
    loft.current?.grow(m);
  };
  const area = useMemo(() => floorArea(choice.house, choice.loft, tall), [choice.house, choice.loft, tall]);
  const plan = useMemo(() => planning(choice.house, choice.loft, hasDormer(choice) ? choice.walls : "match"), [choice]);
  const ready = state === "ready";
  const stops = ready ? loft.current!.stops() : [];
  const at = stops[stop]?.id ?? "street";
  const raw = choice.loft === "now";
  const fitsYou = !!here && here.high >= tall;
  const say = here && (fitsYou ? "You can stand up here" : here.high > tall - 0.25 ? "Mind your head" : "Too low to stand");
  const house = HOUSES.find((h) => h.id === choice.house)!.name;

  const quote = () => {
    loft.current?.play(false);
    setShot(loft.current!.picture());
    ask.current?.showModal();
  };

  return (
    <main className={`lf at-${at} ${ready ? "ready" : ""} ${shown ? "shown" : ""}`}>
      <div className="lf-stage" ref={host} />
      <div className="lf-shade" aria-hidden="true" />

      <header className="lf-top">
        <AllDemos />
        <button className="lf-brand" onClick={() => loft.current?.visit(0)} aria-label="Ravensholt Lofts, back to the street">
          Ravensholt <span>Lofts</span>
        </button>
        <a href="https://gainwright.ai/book">
          <span>A made-up firm, built by Gainwright.</span> <b>Want one<span> for yours</span>?</b>
        </a>
      </header>
      <h1 className={ready && !moved ? "" : "gone"}>Could you stand up in your loft?</h1>

      {!ready && (
        <section className="lf-wait">
          <p>{state === "failed" ? "Your browser couldn't open the street. Try it in an up-to-date Chrome, Safari or Edge." : "Building the street"}</p>
          {state === "loading" && (
            <div role="progressbar" aria-label="Building the street" aria-valuenow={Math.round(load * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ transform: `scaleX(${load})` }} />
            </div>
          )}
        </section>
      )}

      {ready && (
        <>
          <div className="lf-head" ref={label} aria-hidden="true">
            {here && at === "off" && (
              <p className={fitsYou ? "yes" : "no"}>
                {metres(here.high)} <span>{fitsYou ? "of headroom" : "is too low"}</span>
              </p>
            )}
          </div>
          <nav className="lf-stops" aria-label="Walk through">
            {stops.map((s, i) => (
              <button key={s.name} aria-current={i === stop} aria-label={s.name} onClick={() => loft.current?.visit(i)}>
                <span>{s.name}</span>
              </button>
            ))}
          </nav>
          <div className="lf-dock">
            <p className="lf-here" aria-live="polite">
              {!moved && !playing ? (
                <>
                  <span className="lf-touch">Swipe up to lift the roof</span>
                  <span className="lf-mouse">Scroll to lift the roof</span>
                </>
              ) : (
                stops[stop]?.name
              )}
            </p>
            {at === "room" && here && here.high > 0 && (
              <p className={`lf-pill ${fitsYou ? "yes" : "no"}`}>
                <b>{metres(here.high)}</b> {say}
              </p>
            )}
            <div className="lf-bar">
              <button className="lf-play" aria-pressed={playing} onClick={() => (small() && setShown(false), loft.current?.play(!playing))}>
                <svg viewBox="0 0 16 16" aria-hidden="true">{playing ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M3 1.5v13l11-6.5z" />}</svg>
                {playing ? "Pause" : "Show me round"}
              </button>
              {!shown && (
                <button className="lf-main" onClick={() => (loft.current?.play(false), setShown(true))}>
                  Change the loft
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {ready && shown && (
        <section className="lf-panel" aria-busy={busy} aria-label="Your loft">
          <div className="lf-facts">
            <p className="lf-stand">
              <b>{m2(area.stand)}</b> <span>to stand up in, of {m2(area.all)}</span>
            </p>
            <p className="lf-price">
              {raw ? (
                <>
                  <b>£0</b> <span>Pick a loft for a price</span>
                </>
              ) : (
                <>
                  <b>{pounds(price(choice))}</b> <span>Example price</span>
                </>
              )}
            </p>
            <p className={`lf-plan ${plan.ok ?? ""}`}>
              {raw ? (
                "Try one of the lofts to see how much more room you get."
              ) : (
                <>
                  {plan.why}{" "}
                  <a href={PORTAL} target="_blank" rel="noreferrer">
                    England&rsquo;s rules
                  </a>
                </>
              )}
            </p>
            <div className="lf-do">
              <button className="lf-main" disabled={raw} onClick={quote}>
                Get a quote
              </button>
            </div>
          </div>
          <button className="lf-hide" onClick={() => setShown(false)}>
            Hide
          </button>

          <nav className="lf-tabs" aria-label="Choices">
            {TABS.map((t) => (
              <button key={t.id} aria-current={tab === t.id} onClick={() => setTab(t.id)}>
                {t.name}
              </button>
            ))}
          </nav>
          <div className="lf-choices">
            <fieldset className={`lf-house ${tab === "house" ? "now" : ""}`}>
              <legend>House</legend>
              <div>
                {HOUSES.map((h) => (
                  <button key={h.id} aria-pressed={choice.house === h.id} onClick={() => pick({ house: h.id as HouseId })}>
                    {h.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className={`lf-loft ${tab === "loft" ? "now" : ""}`}>
              <legend>Loft</legend>
              <div>
                {loftsOf(choice.house).map((t) => (
                  <button key={t} aria-pressed={choice.loft === t} onClick={() => pick({ loft: t })}>
                    <Shape loft={t} />
                    <span>{LOFT[t].name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className={`lf-roof ${tab === "roof" ? "now" : ""}`}>
              <legend>Roof{hasDormer(choice) ? " and dormer" : ""}</legend>
              <div>
                {COVERS.map((c) => (
                  <button key={c.id} aria-pressed={choice.cover === c.id} onClick={() => pick({ cover: c.id })}>
                    <i style={{ background: c.chip }} />
                    {c.name}
                  </button>
                ))}
                {hasDormer(choice) &&
                  WALLS.map((w) => (
                    <button key={w.id} aria-pressed={choice.walls === w.id} onClick={() => pick({ walls: w.id })}>
                      <i style={{ background: w.chip || COVERS.find((c) => c.id === choice.cover)!.chip }} />
                      {w.id === "match" ? "Same" : w.name}
                    </button>
                  ))}
              </div>
            </fieldset>
            <fieldset className={`lf-you ${tab === "you" ? "now" : ""}`}>
              <legend>
                How tall are you? <b>{feet(tall)}</b> <span>{metres(tall)}</span>
              </legend>
              <input type="range" min={1.4} max={2.05} step={0.01} value={tall} aria-label="Your height" aria-valuetext={`${feet(tall)}, ${metres(tall)}`} onChange={(e) => grow(+e.target.value)} />
            </fieldset>
          </div>
        </section>
      )}

      <dialog className="lf-ask" ref={ask} onClick={(e) => e.target === ask.current && ask.current?.close()} aria-label="Your loft, ready to send">
        <div>
          {shot && <img src={shot} alt={`${LOFT[choice.loft].name} on the ${house.toLowerCase()}, as you left it`} width={720} height={420} />}
          <h2>Your loft, ready to send</h2>
          <dl>
            <div>
              <dt>House</dt>
              <dd>{house}</dd>
            </div>
            <div>
              <dt>Loft</dt>
              <dd>{LOFT[choice.loft].name}</dd>
            </div>
            <div>
              <dt>Roof</dt>
              <dd>
                {COVERS.find((c) => c.id === choice.cover)!.name}
                {hasDormer(choice) && choice.walls !== "match" ? `, ${WALLS.find((w) => w.id === choice.walls)!.name.toLowerCase()} dormer` : ""}
              </dd>
            </div>
            <div>
              <dt>Room to stand</dt>
              <dd>
                {m2(area.stand)} at {feet(tall)}
              </dd>
            </div>
            <div>
              <dt>Example price</dt>
              <dd>{pounds(price(choice))}</dd>
            </div>
          </dl>
          <p>On a real site this goes to the loft firm with the customer&rsquo;s name and number, so the first call starts from the loft they want. This is a demo, so nothing is sent.</p>
          <div className="lf-send">
            <a className="lf-main" href="https://gainwright.ai/book">
              Get one for your firm
            </a>
            <button onClick={() => ask.current?.close()}>Keep looking</button>
          </div>
          <small>
            Prices are the middle of{" "}
            <a href="https://www.checkatrade.com/blog/cost-guides/loft-conversion-cost/" target="_blank" rel="noreferrer">
              Checkatrade&rsquo;s 2026 guide
            </a>{" "}
            for 30 m², plus our own guess for a new roof covering.
          </small>
        </div>
      </dialog>
    </main>
  );
}
