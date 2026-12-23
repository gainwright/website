"use client";

import { useEffect, useRef } from "react";
import { mountScene } from "@/lib/scroll-scene";

/** The photographs give way to the rendered engine by here. Past it the page's CSS does nothing with the scroll. */
const PHOTOS = [0, 0.42] as const;

/** What each stretch of the scroll says, 0 to 1 down the scene. */
const BEATS = [
  {
    from: 0,
    to: 0.12,
    title: "A developer polishes the paintwork",
    text: "It makes the outside look nice, and the car still drives the same.",
  },
  {
    from: 0.14,
    to: 0.35,
    title: "We open the bonnet",
    text: "We look at how a job gets from the first phone call to the invoice, and where AI fits on the way.",
  },
  {
    from: 0.38,
    to: 0.6,
    title: "We take it apart to see how it runs",
    text: "Some businesses need more than a respray. That's open-heart surgery, and it's the work we do.",
  },
  {
    from: 0.63,
    to: 0.81,
    title: "Every part is something you already use",
    text: "Claude sits on top and works with all of it.",
  },
  { from: 0.86, to: 1, title: "Then we put it back, with AI fitted", book: true },
];

/** Names pinned to the engine's parts while it is apart. `track` is the part's name in the scene's manifest. */
const PARTS = [
  { track: "claude", text: "Claude", ac: true },
  { track: "scheduling", text: "Scheduling" },
  { track: "quotes", text: "Quotes", left: true },
  { track: "jobs", text: "Jobs" },
  { track: "invoicing", text: "Invoicing" },
];

/**
 * A car with its bonnet shut, then open, then its engine taken apart and put back, moved by the scrollbar.
 * The car is two photographs and the engine is a set of pictures in public/scenes/engine, which load
 * when the visitor is a screen away.
 */
export default function BonnetScene() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? mountScene(ref.current, "/scenes/engine/", { still: 0.72, shade: PHOTOS }) : undefined), []);
  return (
    <div className="scene bonnet" id="partner" ref={ref}>
      <div className="scene-stage">
        <div className="mono scene-label">
          <b>Engineers, not developers</b>What that means for you
        </div>
        <div className="scene-photo">
          <img
            src="/images/plate-05-under-the-bonnet.webp"
            alt="A classic car in a workshop with its bonnet propped open and a lamp over the engine. The engine's blue cover is the only colour in the picture."
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
          />
          {/* The same car with the bonnet shut, laid over the first photo and faded out to open it. */}
          <img className="scene-shut" src="/images/plate-05-paintwork.webp" alt="" width="1280" height="720" loading="lazy" decoding="async" />
        </div>
        <canvas
          className="scene-canvas"
          role="img"
          aria-label="The car's engine with its parts pulled apart. The blue cover on top is labelled Claude, and the parts under it Scheduling, Quotes, Jobs and Invoicing."
        />
        {PARTS.map((p) => (
          <span
            key={p.track}
            className={`scene-part mono${p.ac ? " ac" : ""}${p.left ? " left" : ""}`}
            data-from="0.65"
            data-to="0.81"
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
