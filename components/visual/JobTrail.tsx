"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

/** One job on one record, from the first call to the money arriving. Each step adds to the same card. */
const STEPS = [
  { tab: "Call", icon: "phone", added: "Enquiry", value: "Kitchen worktops, oak, two lengths", does: "The call notes make the record. Nobody types it up." },
  { tab: "Quote", icon: "report", added: "Quote", value: "£4,200, sent the same day", does: "Priced from the record, and checked by a person before it goes." },
  { tab: "Booked", icon: "routines", added: "Date", value: "Tuesday, two fitters, van 3", does: "They say yes, and it's waiting to go on the schedule." },
  { tab: "Fitted", icon: "measure", added: "Photos", value: "Six, from the fitter's phone", does: "The fitter marks it done on site, and the office sees it." },
  { tab: "Invoiced", icon: "pound", added: "Invoice", value: "Raised in Xero, paid in nine days", does: "The figures come from the quote, so nobody copies them across." },
];

export default function JobTrail() {
  const { ref, index, pick } = useAuto(STEPS.length, 3400);
  return (
    <div className="trail" ref={ref}>
      <div className="trail-steps" role="group" aria-label="Steps of one job">
        {STEPS.map((s, i) => (
          <button key={s.tab} type="button" aria-pressed={i === index} data-done={i < index} onClick={() => pick(i)} onMouseEnter={() => pick(i)} onFocus={() => pick(i)}>
            <Icon name={s.icon} size={26} />
            <span>{s.tab}</span>
          </button>
        ))}
      </div>
      <div className="trail-card">
        <div className="mono">
          <b>One record</b>Example job
        </div>
        <dl>
          {STEPS.map((s, i) => (
            <div key={s.tab} data-on={i <= index} data-now={i === index}>
              <dt className="mono">{s.added}</dt>
              <dd>{i <= index ? s.value : ""}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="svc-note" aria-live="polite">
        <b>{STEPS[index].tab}.</b> {STEPS[index].does}
      </p>
    </div>
  );
}
