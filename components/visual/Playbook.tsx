"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** A sample playbook: pick a role and read their page. */
const ROLES = [
  { who: "Owner", ask: "What's overdue, and what should I chase first?", check: "Anything with a customer's name on it, before you send it.", self: "The phone call to a customer you've known for years." },
  { who: "Sales", ask: "Draft a quote from this morning's call.", check: "The price and the dates. Every time.", self: "Agreeing a discount." },
  { who: "Ops", ask: "Who's free on Thursday, and what would have to move?", check: "That the person moved has been told.", self: "Deciding who works the weekend." },
  { who: "Finance", ask: "Match these supplier invoices to our orders.", check: "Any line it wasn't sure about. It marks them for you.", self: "Pressing pay." },
];

export default function Playbook() {
  const { ref, index, pick } = useAuto(ROLES.length, 4200);
  const now = ROLES[index];
  const rows = [
    { icon: "skills", name: "Ask it", text: `“${now.ask}”` },
    { icon: "measure", name: "Check it", text: now.check },
    { icon: "stop", name: "Keep it yourself", text: now.self },
  ];
  return (
    <div className="book" ref={ref}>
      <div className="seg book-tabs" role="group" aria-label="Roles">
        {ROLES.map((r, i) => (
          <button key={r.who} type="button" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)}>
            {r.who}
          </button>
        ))}
      </div>
      <div className="book-page" aria-live="polite">
        <div className="mono">
          <b>{now.who}</b>Playbook, page {index + 1}
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.name}>
              <Icon name={r.icon} size={28} />
              <div>
                <h3>{r.name}</h3>
                <p>{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="mono">An example. Yours comes out of the days we spend with each team.</p>
    </div>
  );
}
