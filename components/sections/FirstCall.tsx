"use client";

import Icon from "@/components/visual/Icon";
import { useAuto } from "@/components/interactive/useAuto";

const STEPS = [
  { icon: "ear", title: "We listen for where the time goes", note: "The work your team still does by hand." },
  { icon: "pound", title: "You leave with a figure", note: "A rough yearly cost for that work, in your own numbers." },
  {
    icon: "stop",
    title: "If it's not worth it, we say so",
    note: "No job costing you at least £20,000 a year? We'll tell you on the call, and you've lost 20 minutes.",
  },
  {
    icon: "measure",
    title: "If it is, the Gain Audit comes next",
    note: "We measure the work properly and come back with a fixed price to remove most of it.",
  },
];
const RING = 2 * Math.PI * 34;

export default function FirstCall() {
  const { ref, index, pick } = useAuto(STEPS.length, 3400);
  return (
    <section className="section" id="first-call">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>03</b>The 20 minute call · free
          </div>
          <div>
            <h2 className="display">
              Start with a 20 minute <span className="ac">call</span>.
            </h2>
            <div className="call" ref={ref}>
              <figure className="call-photo">
                <img
                  src="/images/plate-06-twenty-minutes.webp"
                  alt="A quiet desk by a window with a laptop, a phone, an open notebook, a coffee and a blue desk timer"
                  width="1280"
                  height="720"
                  loading="lazy"
                />
                <figcaption className="call-dial">
                  <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
                    <circle cx="40" cy="40" r="34" className="call-dial-track" />
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      className="call-dial-fill"
                      strokeDasharray={RING}
                      strokeDashoffset={RING * (1 - (index + 1) / STEPS.length)}
                    />
                    <text x="40" y="38">
                      20
                    </text>
                    <text x="40" y="52" className="sm">
                      min
                    </text>
                  </svg>
                  <span>
                    <span className="mono">
                      Free call · part {index + 1} of {STEPS.length}
                    </span>
                    <b>{STEPS[index].title}</b>
                  </span>
                </figcaption>
              </figure>
              <ol className="call-steps">
                {STEPS.map((s, i) => (
                  <li key={s.title} data-on={i === index}>
                    <button
                      type="button"
                      className="call-step"
                      aria-pressed={i === index}
                      onClick={() => pick(i)}
                      onMouseEnter={() => pick(i)}
                      onFocus={() => pick(i)}
                    >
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
            <div style={{ marginTop: "32px" }}>
              <a className="btn" href="/book">
                Book your 20 minute call <span className="arr">→</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
