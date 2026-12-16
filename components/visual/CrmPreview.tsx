"use client";

import Shot from "@/components/visual/Shot";
import { useAuto } from "@/components/interactive/useAuto";

/** Four screens of Fieldhouse, the CRM we built as a demo, to flick through without leaving the page. */
const SCREENS = [
  {
    tab: "Today",
    path: "",
    src: "/images/screens/fieldhouse-today.webp",
    alt: "Fieldhouse home: unread mail, jobs today, vans out and money owed, with today's schedule",
    note: "The whole firm's day on one screen.",
  },
  {
    tab: "Schedule",
    path: "/schedule",
    src: "/images/screens/fieldhouse-schedule.webp",
    alt: "Fieldhouse schedule: every fitter's day in slots, jobs dragged into place",
    note: "Drag a job into a fitter's day.",
  },
  {
    tab: "Inboxes",
    path: "/inboxes",
    src: "/images/screens/fieldhouse-inboxes.webp",
    alt: "Fieldhouse inboxes: sales, accounts and service mail in one list, each tied to its customer and job",
    note: "Every email tied to its customer and job.",
  },
  {
    tab: "Finance",
    path: "/finance",
    src: "/images/screens/fieldhouse-finance.webp",
    alt: "Fieldhouse finance: cash in and out over twelve weeks, overdue invoices and bills to approve",
    note: "The numbers from Xero, without opening Xero.",
  },
];

export default function CrmPreview() {
  const { ref, index, pick } = useAuto(SCREENS.length, 3800);
  const now = SCREENS[index];
  return (
    <div className="crm" ref={ref}>
      <div className="seg crm-tabs" role="group" aria-label="Fieldhouse screens">
        {SCREENS.map((s, i) => (
          <button key={s.tab} type="button" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)}>
            {s.tab}
          </button>
        ))}
      </div>
      <div className="crm-stage">
        {SCREENS.map((s, i) => (
          <div key={s.tab} className="crm-shot" data-on={i === index} aria-hidden={i !== index}>
            <Shot src={s.src} alt={s.alt} address={`demo.gainwright.ai/fieldhouse${s.path}`} />
          </div>
        ))}
      </div>
      <p className="mono crm-note" aria-live="polite">
        <b>{now.tab}</b>
        {now.note}
      </p>
    </div>
  );
}
