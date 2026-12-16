"use client";

import { useAuto } from "@/components/interactive/useAuto";

/**
 * A photograph of a car with its bonnet up, in two views the visitor switches between. "The
 * paintwork" shows the whole car and what a developer polishes. "Under the bonnet" moves in on the
 * engine and marks what an engineer works on. Places are in percent of the picture.
 */
const ZOOM = 1.75;
const ORIGIN = { x: 53, y: 46 };
const VIEWS = [
  {
    key: "paint",
    label: "The paintwork",
    note: "What a developer polishes. It looks better, and the car still drives the same.",
    spots: [
      { x: 16, y: 30, text: "App screens" },
      { x: 27, y: 63, text: "Website" },
      { x: 70, y: 76, text: "Logo" },
    ],
  },
  {
    key: "bay",
    label: "Under the bonnet",
    note: "What we work on: how a job actually moves through your business.",
    spots: [
      { x: 50, y: 44, text: "How a job moves", up: true },
      { x: 40, y: 50, text: "Quotes" },
      { x: 70, y: 44, text: "Scheduling", up: true },
      { x: 62, y: 58, text: "Invoicing" },
    ],
  },
];

export default function OpenBonnet() {
  const { ref, index, pick } = useAuto(VIEWS.length, 5200);
  const view = VIEWS[index];
  const zoom = view.key === "bay" ? ZOOM : 1;
  const place = (p: number, o: number) => `${o + (p - o) * zoom}%`;
  return (
    <figure className="bonnet">
      <div className="bonnet-frame" ref={ref} data-view={view.key}>
        <img
          src="/images/plate-05-under-the-bonnet.webp"
          alt="A classic car in a workshop with its bonnet propped open and a lamp over the engine. The engine's blue cover is the only colour in the picture."
          width="1280"
          height="720"
          loading="lazy"
          style={{ transform: `scale(${zoom})`, transformOrigin: `${ORIGIN.x}% ${ORIGIN.y}%` }}
        />
        {VIEWS.map((v) =>
          v.spots.map((s) => (
            <span
              key={s.text}
              className={`bonnet-spot mono${v.key === "bay" ? " ac" : ""}${"up" in s && s.up ? " up" : ""}`}
              data-on={v.key === view.key}
              aria-hidden="true"
              style={{ left: place(s.x, ORIGIN.x), top: place(s.y, ORIGIN.y) }}
            >
              <i />
              <b>{s.text}</b>
            </span>
          )),
        )}
        <div className="seg bonnet-seg" role="group" aria-label="Which part of the car">
          {VIEWS.map((v, i) => (
            <button key={v.key} type="button" aria-pressed={i === index} onClick={() => pick(i)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <figcaption aria-live="polite">{view.note}</figcaption>
    </figure>
  );
}
