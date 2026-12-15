import Icon from "@/components/visual/Icon";

const STEPS = [
  {
    icon: "ear",
    title: "We listen for where the time goes",
    note: "The work your team does by hand",
  },
  {
    icon: "pound",
    title: "You leave with a figure",
    note: "What it costs you a year, in your numbers",
  },
  {
    icon: "stop",
    title: "Not worth it? We say so",
    note: "Under £20,000 a year, we tell you on the call",
  },
  {
    icon: "measure",
    title: "Worth it? The Gain Audit is next",
    note: "We measure it properly, then quote",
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
