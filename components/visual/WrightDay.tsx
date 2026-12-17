"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** What someone leaves The Wright Day with. The same three parts as in the proposals Don sends. */
const PARTS = [
  { icon: "connectors", title: "Claude, set up", note: "On your own account. It knows your business each time you open it." },
  { icon: "measure", title: "Where the hours go", note: "We go through one of your days, hour by hour. You get a list of jobs to hand over, in order." },
  { icon: "skills", title: "Skills, in your words", note: "We build the first ones together. You can run and change them without us." },
];

export default function WrightDay() {
  const { ref, index, pick } = useAuto(PARTS.length, 3600);
  return (
    <div className="split-viz wday" ref={ref}>
      <div className="mono">
        <b>You leave with</b>
      </div>
      <ol className="call-steps">
        {PARTS.map((s, i) => (
          <li key={s.title} data-on={i === index}>
            <button type="button" className="call-step" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)} onFocus={() => pick(i)}>
              <span className="istep-ic">
                <Icon name={s.icon} size={26} />
              </span>
              <span>
                <h4>{s.title}</h4>
                <p>{s.note}</p>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
