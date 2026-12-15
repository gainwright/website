import Icon from "@/components/visual/Icon";

const STEPS = [
  {
    icon: "ear",
    title: "We listen for where the time goes",
    note: "The work your team does by hand that costs you real money every year.",
  },
  { icon: "pound", title: "You leave with a figure", note: "A rough cost for that work, in your own numbers, by the end of the call." },
  {
    icon: "stop",
    title: "If it is not worth it, we say so",
    note: "If we can't find a job costing you at least £20,000 a year, we'll tell you on the call and you'll have lost 20 minutes.",
  },
  {
    icon: "measure",
    title: "If it is, the Gain Audit comes next",
    note: "Our audit. We measure the work properly inside the business and come back with a written report and a fixed price to remove most of it. The Gain Audit is a fixed fee, and part of it comes off the build if you go ahead.",
  },
];

export default function FirstCall() {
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
            <p className="lede" style={{ marginTop: "24px" }}>
              A free 20 minute call. You answer two quick questions once you have booked, so the 20 minutes go on your business and not on
              introductions.
            </p>
            <ol className="isteps">
              {STEPS.map((s, i) => (
                <li key={s.title} className="istep">
                  <div className="istep-ic">
                    <Icon name={s.icon} size={30} />
                  </div>
                  <div className="mono">{String(i + 1).padStart(2, "0")}</div>
                  <h3>{s.title}</h3>
                  <p>{s.note}</p>
                </li>
              ))}
            </ol>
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
