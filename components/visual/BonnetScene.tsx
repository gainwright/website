"use client";

import { useEffect, useRef } from "react";
import { mountScene, STACKED } from "@/lib/scroll-scene";

/** What each stretch of the scroll says, 0 to 1 down the scene. */
const BEATS = [
  {
    from: 0,
    to: 0.1,
    title: "A developer polishes the paintwork",
    text: "It makes the outside look nice, and the car still drives the same.",
  },
  {
    from: 0.12,
    to: 0.3,
    title: "We open the bonnet",
    text: "We look at how a job gets from the first phone call to the invoice, and where AI fits on the way.",
  },
  {
    from: 0.33,
    to: 0.61,
    title: "We take it apart to see how it runs",
    text: "Some businesses need more than a respray. That's open-heart surgery, and it's the work we do.",
  },
  {
    from: 0.64,
    to: 0.82,
    title: "Every part is something you already use",
    text: "Claude sits on top and works with all of it.",
  },
  { from: 0.86, to: 1, title: "Then we put it back, with AI fitted", book: true },
];

/** Names pinned to the engine's parts while it is apart. `track` is the part's name in the scene's manifest. */
const PARTS = [
  { track: "claude", text: "Claude", ac: true },
  { track: "scheduling", text: "Scheduling" },
  { track: "quotes", text: "Quotes", up: true },
  { track: "jobs", text: "Jobs" },
  { track: "invoicing", text: "Invoicing" },
];

/**
 * A car in a workshop: its bonnet opens, its engine lifts out and comes apart, and it all goes back, moved by the
 * scrollbar. The pictures are in public/scenes/engine, made by docs/scenes/engine_film.py. They load when the visitor
 * is a screen away, and until then, or without JavaScript, a photograph stands in for them.
 */
export default function BonnetScene() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? mountScene(ref.current, "/scenes/engine/", { still: 0.72, shade: [0, 0] }) : undefined), []);
  return (
    <div className="scene bonnet" id="partner" ref={ref}>
      <div className="scene-stage">
        <picture>
          <source media={STACKED} srcSet="/images/plate-05-workshop-phone.webp" />
          <img className="scene-photo" src="/images/plate-05-workshop.webp" alt="" width="1920" height="1080" loading="lazy" decoding="async" />
        </picture>
        <canvas
          className="scene-canvas"
          role="img"
          aria-label="A classic car in a dark workshop. Its engine has lifted out over the open bonnet and hangs in the air in pieces. The blue cover on top is labelled Claude, and the parts under it Scheduling, Quotes, Jobs and Invoicing."
        />
        <div className="mono scene-label">
          <b>Engineers, not developers</b>What that means for you
        </div>
        {PARTS.map((p) => (
          <span
            key={p.track}
            className={`scene-part mono${p.ac ? " ac" : ""}${p.up ? " up" : ""}`}
            data-from="0.65"
            data-to="0.82"
            data-track={p.track}
            aria-hidden="true"
          >
            <b>{p.text}</b>
          </span>
        ))}
        {BEATS.map((b) => (
          <div key={b.title} className="beat" data-from={b.from} data-to={b.to}>
            <h3 className="display">{b.title}</h3>
            {b.text && <p className="lede">{b.text}</p>}
            {b.book && (
              <a className="btn ac" href="/book">
                Book your 20 minute call <span className="arr">→</span>
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
