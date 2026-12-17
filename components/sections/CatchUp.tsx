import AdminCost from "@/components/sections/AdminCost";
import Icon from "@/components/visual/Icon";

/** Two separate surveys, so two separate grids: the 6 are not a share of the 54. */
const GAP = [
  { n: 54, text: "of UK SMEs say they are using AI, up from 35% a year earlier.", source: "British Chambers of Commerce, 2026" },
  { n: 6, text: "of small firms have AI embedded in day-to-day work.", source: "Enterprise Nation, May 2026", ac: true },
];

/** Where a business is now, and which of the services it should start with. Same order as What we build. */
const STARTS = [
  { icon: "skills", href: "#claude", where: "Everyone uses their own AI", what: "One company Claude, with clear rules on what data goes in.", go: "Claude, set up properly" },
  { icon: "routines", href: "#wright-day", where: "We haven't really started", what: "A day with us on your own work. Claude is set up by the end of it.", go: "Claude, set up in a day" },
  { icon: "test", href: "#training", where: "We pay for it and hardly use it", what: "We teach your team on the jobs they do every day.", go: "Your team, trained" },
  { icon: "artifacts", href: "#crm", where: "Our systems don't talk to each other", what: "We build one around the way you work.", go: "Custom CRM and software" },
];

export default function CatchUp() {
  return (
    <section className="section" id="catch-up">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>02</b>Where to start
          </div>
          <div>
            <h2 className="display">
              We help you catch up on <span className="ac">AI</span>
            </h2>
            <p className="lede" style={{ marginTop: "24px" }}>
              More than half of UK firms use AI now. Very few have it in the day-to-day work. We show you what to do with it, set it up and teach your
              team.
            </p>
            <div className="gap">
              {GAP.map((g) => (
                <div className={`gap-one ${g.ac ? "ac" : ""}`} key={g.n}>
                  <div className="gap-dots" aria-hidden="true">
                    {Array.from({ length: 100 }, (_, i) => (
                      <i key={i} className={i < g.n ? "on" : ""} />
                    ))}
                  </div>
                  <div>
                    <div className="num">{g.n}%</div>
                    <p>{g.text}</p>
                    <p className="mono src2">{g.source}</p>
                  </div>
                </div>
              ))}
            </div>
            <h3 className="display starts-h">Find yours and start there</h3>
            <ul className="isteps plain starts">
              {STARTS.map((s) => (
                <li key={s.href}>
                  <a className="istep" href={s.href}>
                    <span className="istep-ic">
                      <Icon name={s.icon} size={28} />
                    </span>
                    <h4>{s.where}</h4>
                    <p>{s.what}</p>
                    <span className="starts-go">{s.go}</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="starts-ask">
              <a className="btn" href="/book">
                Book your 20 minute call <span className="arr">→</span>
              </a>
              <span>Not sure which one is you? We&apos;ll work it out on the call.</span>
            </div>
            <AdminCost />
          </div>
        </div>
      </div>
    </section>
  );
}
