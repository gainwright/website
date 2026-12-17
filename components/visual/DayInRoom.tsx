"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** How a day with a team tends to run, part by part, over the photo. */
const PARTS = [
  { when: "First thing", icon: "ear", title: "Show us the job", note: "Someone does it the way they always have. We watch and time it." },
  { when: "Late morning", icon: "connectors", title: "Do it together", note: "The same job again with the new system, and we talk it through as it goes." },
  { when: "After lunch", icon: "test", title: "Your turn", note: "They do it on real work. We sit next to them and keep our hands off the keyboard." },
  { when: "Before we go", icon: "report", title: "Write it down", note: "What worked goes in the playbook, in their words." },
];

export default function DayInRoom() {
  const { ref, index, pick } = useAuto(PARTS.length, 3600);
  const now = PARTS[index];
  return (
    <div className="call day" ref={ref}>
      <figure className="call-photo">
        <img
          src="/images/plate-07-timing-the-work.webp"
          alt="A desk with a stopwatch and a blue pencil on a clipboard of timings, beside a keyboard and a stack of paper"
          width="1280"
          height="720"
          loading="lazy"
        />
        <figcaption className="call-dial">
          <span>
            <span className="mono">{now.when}</span>
            <b>{now.title}</b>
          </span>
        </figcaption>
      </figure>
      <ol className="call-steps">
        {PARTS.map((s, i) => (
          <li key={s.title} data-on={i === index}>
            <button type="button" className="call-step" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)} onFocus={() => pick(i)}>
              <span className="istep-ic">
                <Icon name={s.icon} size={26} />
              </span>
              <span>
                <h3>{s.title}</h3>
                <p>{s.note}</p>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
