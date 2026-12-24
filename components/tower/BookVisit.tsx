"use client";

import { useState } from "react";
import { home, pounds } from "@/lib/tower/homes";
import { TIMES, days, free } from "@/lib/tower/visit";
import Sheet from "./Sheet";

const day = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-GB", o);

/** Pick a day and a time. Nothing is sent or kept: the building is made up, and the last step says so. */
export default function BookVisit({ level, onLevel, onClose }: { level: number; onLevel: (level: number) => void; onClose: () => void }) {
  const [list] = useState(() => days(new Date(), 6));
  const [on, setOn] = useState(0);
  const [time, setTime] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const it = home(level);
  const other = home(free(level));
  if (done)
    return (
      <Sheet key="done" name="Visit picked" className="tw-visit" onClose={onClose}>
        <h2>That would be you booked in</h2>
        <p className="tw-when">
          <b>{it.name}</b>
          <span>
            {day(list[on], { weekday: "long", day: "numeric", month: "long" })} at {time}
          </span>
        </p>
        <p>Skerryvane is made up, so nothing was sent or saved. On a site for a real building, the visit goes in your diary and the buyer gets a message to confirm it.</p>
        <div className="tw-bar">
          <a className="tw-main" href="https://gainwright.ai/book">
            Want one for yours?
          </a>
          <button className="tw-plain" onClick={onClose}>
            Keep looking
          </button>
        </div>
      </Sheet>
    );
  return (
    <Sheet key="pick" name="Book a visit" className="tw-visit" onClose={onClose}>
      <h2>Book a visit</h2>
      {it.taken ? (
        <>
          <p>
            {it.name} is taken. The nearest one still free is {other.name.replace(/^T/, "t").replace(/^L/, "l")}, at {pounds(other.price)}, example price.
          </p>
          <div className="tw-bar">
            <button className="tw-main" onClick={() => onLevel(other.level)}>
              See {other.name.replace(/^T/, "t").replace(/^L/, "l")} instead
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            {it.name}, {pounds(it.price)}, example price.
          </p>
          <fieldset className="tw-days">
            <legend>Day</legend>
            {list.map((d, i) => (
              <label key={i}>
                <input type="radio" name="day" checked={i === on} onChange={() => setOn(i)} />
                <span>
                  {day(d, { weekday: "short" })} <b>{d.getDate()}</b> {day(d, { month: "short" })}
                </span>
              </label>
            ))}
          </fieldset>
          <fieldset className="tw-times">
            <legend>Time</legend>
            {TIMES.map((t) => (
              <label key={t}>
                <input type="radio" name="time" checked={t === time} onChange={() => setTime(t)} />
                <span>{t}</span>
              </label>
            ))}
          </fieldset>
          <div className="tw-bar">
            <button className="tw-main" disabled={!time} onClick={() => setDone(true)}>
              {time ? `Book ${day(list[on], { weekday: "long" })} at ${time}` : "Pick a time"}
            </button>
          </div>
          <p className="tw-small">A demo of a made-up building. Nothing you pick here is sent or saved.</p>
        </>
      )}
    </Sheet>
  );
}
