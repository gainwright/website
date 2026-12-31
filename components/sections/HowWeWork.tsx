import Icon from "@/components/visual/Icon";
import WrightDay from "@/components/visual/WrightDay";
import { charged } from "@/lib/offer";

/**
 * The offer, in the order people buy it (Don, 31 December 2026): audit first, then monthly, then builds.
 * No week numbers: a Claude set-up, training and a CRM build take very different times (Don, 17 December 2026).
 */
const OFFERS = [
  {
    icon: "routines",
    href: "#wright-day",
    when: "Start here",
    name: "The Wright Day",
    note: "For an owner or a small team. We find where the hours go and set Claude up on your own work.",
    fee: charged("day"),
  },
  {
    icon: "measure",
    href: "#audit",
    when: "Or here, if you're bigger",
    name: "The Gain Audit",
    note: "We sit with each team. You get a report with the jobs worth fixing, in order.",
    fee: charged("audit"),
  },
  {
    icon: "connectors",
    href: "#monthly",
    when: "Then",
    name: "The monthly plan",
    note: "We build your team up, a job at a time, until they can do it without us.",
    fee: charged("monthly"),
  },
  {
    icon: "artifacts",
    href: "#fitted",
    when: "If you need it",
    name: "A build",
    note: "A custom CRM or software, once an audit shows it's worth the money.",
    fee: charged("build"),
  },
];

export default function HowWeWork() {
  return (
    <section className="section" id="how">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>04</b>How we work
          </div>
          <div>
            <h2 className="display">
              One job at a time, biggest win <span className="ac">first</span>
            </h2>
            <p className="lede" style={{ marginTop: "24px" }}>
              We find where the time and money go before we build anything. How long it takes depends on the job. You get the timing and a
              fixed price before we start.
            </p>
            <ol className="isteps plain starts ladder">
              {OFFERS.map((o) => (
                <li key={o.name}>
                  <a className="istep" href={o.href}>
                    <span className="mono">{o.when}</span>
                    <span className="istep-ic">
                      <Icon name={o.icon} size={28} />
                    </span>
                    <h3>{o.name}</h3>
                    <p>{o.note}</p>
                    <span className="ladder-fee">{o.fee}</span>
                  </a>
                </li>
              ))}
            </ol>
            <div className="offers">
              <article className="offer split" id="wright-day">
                <div className="split-copy">
                  <div className="mono">
                    <b>The Wright Day</b>
                    {charged("day")}
                  </div>
                  <h3 className="display">Claude, set up in a day</h3>
                  <p>
                    For an owner or a small team. We sit with you and set it up on your own work. You do it while we&apos;re there, so it
                    sticks.
                  </p>
                  <p>One full day or two half days, in person.</p>
                  <a className="btn ghost read-more" href="/book">
                    Ask about a day
                  </a>
                </div>
                <WrightDay />
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
