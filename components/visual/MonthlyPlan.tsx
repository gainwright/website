"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** A made-up half year on the monthly plan for a kitchen firm, one month lit at a time. */
const MONTHS = [
  { icon: "report", job: "Quotes", note: "Claude drafts the quote from your survey notes. You check it and send it." },
  { icon: "phone", job: "Follow-ups", note: "Quotes nobody has answered come up on a Friday, with a message ready to go." },
  { icon: "pound", job: "Invoices", note: "Late payers get a polite chase, and you see who to ring yourself." },
  { icon: "routines", job: "The diary", note: "Fitters get tomorrow's jobs the night before, with the address and the notes." },
  { icon: "test", job: "Snags", note: "Photos from site turn into a list, with a name against each one." },
  { icon: "measure", job: "The numbers", note: "Your Monday figures are waiting for you, without anyone building a spreadsheet." },
];

export default function MonthlyPlan() {
  const { ref, index, pick } = useAuto(MONTHS.length, 3000);
  return (
    <div className="split-viz months" ref={ref}>
      <div className="mono">
        <b>An example</b>Six months in a kitchen firm
      </div>
      <ol>
        {MONTHS.map((m, i) => (
          <li key={m.job}>
            <button
              type="button"
              aria-pressed={i === index}
              data-done={i < index}
              onClick={() => pick(i)}
              onMouseEnter={() => pick(i)}
              onFocus={() => pick(i)}
            >
              <span className="mono">Month {i + 1}</span>
              <Icon name={m.icon} size={28} />
              <b>{m.job}</b>
            </button>
          </li>
        ))}
      </ol>
      <p className="months-note">{MONTHS[index].note}</p>
    </div>
  );
}
