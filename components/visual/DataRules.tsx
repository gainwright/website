"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** What may go into Claude and what may not: pick something from a working week and see where it lands. */
const LANES = [
  { id: "in", icon: "test", name: "Goes in", line: "Use it, on the company account." },
  { id: "ask", icon: "key", name: "Some people only", line: "Open to the roles that need it." },
  { id: "out", icon: "stop", name: "Stays out", line: "Never goes in, whoever you are." },
] as const;
const THINGS = [
  { name: "A customer's email", lane: "in", why: "Claude needs it to draft the reply, so it reads it from the inbox." },
  { name: "Staff pay", lane: "ask", why: "Finance can ask about it. Nobody else's Claude can see it." },
  { name: "Card numbers", lane: "out", why: "No job Claude does for you needs one." },
  { name: "Last month's quotes", lane: "in", why: "They show Claude how you price and how you word things." },
  { name: "A signed contract", lane: "ask", why: "The people running that job can open it." },
  { name: "Passwords", lane: "out", why: "Claude connects to your systems without anyone typing one in." },
];

export default function DataRules() {
  const { ref, index, pick } = useAuto(THINGS.length, 3400);
  const now = THINGS[index];
  return (
    <div className="rules" ref={ref}>
      <div className="rules-things" role="group" aria-label="Things from a working week">
        {THINGS.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)} onFocus={() => pick(i)}>
            {t.name}
          </button>
        ))}
      </div>
      <div className="rules-lanes">
        {LANES.map((l) => (
          <div key={l.id} className="rules-lane" data-on={l.id === now.lane} data-lane={l.id}>
            <Icon name={l.icon} size={28} />
            <h3>{l.name}</h3>
            <p>{l.line}</p>
            <span className="rules-chip" aria-hidden="true">
              {l.id === now.lane ? now.name : ""}
            </span>
          </div>
        ))}
      </div>
      <p className="rules-why" aria-live="polite">
        <b>{now.name}.</b> {now.why}
      </p>
      <p className="mono">An example. Yours are written with you.</p>
    </div>
  );
}
