"use client";

import { useAuto } from "@/components/interactive/useAuto";

/** How the training runs, a step at a time, over the photo of the room it happens in. */
const STEPS = [
  { tab: "Seminars", text: "A few group seminars on the theory: what AI is, and what it can and can't be trusted with." },
  { tab: "In person", text: "Days in the room with your team, on their own work." },
  { tab: "Playbooks", text: "A short playbook for each role." },
  { tab: "Champions", text: "A named champion in each team." },
  { tab: "Follow-up", text: "A session once it has bedded in." },
];

export default function TrainingSteps() {
  const { ref, index, pick } = useAuto(STEPS.length, 3600);
  return (
    <figure className="split-viz photo train">
      <div className="train-photo" ref={ref}>
        <img
          src="/images/plate-04-tuesday-nine-oclock.webp"
          alt="A quiet desk by a tall window, with a laptop, notebooks and a coffee, ready for the day"
          width="1800"
          height="1005"
          loading="lazy"
        />
        <p className="train-now" aria-live="polite">
          <span className="mono">
            Step {index + 1} of {STEPS.length}
          </span>
          {STEPS[index].text}
        </p>
      </div>
      <figcaption>
        <ol className="train-steps">
          {STEPS.map((s, i) => (
            <li key={s.tab} data-on={i === index} data-done={i < index}>
              <button type="button" aria-pressed={i === index} onClick={() => pick(i)} onMouseEnter={() => pick(i)}>
                <i aria-hidden="true" />
                <span className="mono">{s.tab}</span>
              </button>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
