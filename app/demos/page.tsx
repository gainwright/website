import type { Metadata } from "next";
import { DEMOS, DEMO_SITE, SITE, demoUrl } from "@/lib/demos";

const title = "Demos · Gainwright";
const description = "Live demos of software Gainwright builds. Each one is a made-up business you can click around in.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${DEMO_SITE}/` },
  openGraph: { title, description, url: `${DEMO_SITE}/` },
  twitter: { title, description },
};

/** The home of demo.gainwright.ai: every demo, one card each. */
export default function DemosHome() {
  return (
    <main>
      <section className="section" style={{ borderTop: 0 }}>
        <div className="wrap">
          <div className="section-head">
            <div className="mono">
              <b>Demos</b>
              <a className="ulink" href={SITE}>
                Back to gainwright.ai
              </a>
            </div>
            <div>
              <h1 className="display">
                Play with things <span className="ac">we built</span>.
              </h1>
              <p className="lede" style={{ marginTop: "24px" }}>
                Each one is a made-up business with made-up data, so click anything and change anything. Nothing you do reaches
                anyone else.
              </p>
              {DEMOS.map((d) => (
                <aside key={d.path} className="offer" aria-label={d.name} style={{ marginTop: "24px" }}>
                  <div className="mono">
                    <b>{d.tag}</b>
                    {d.name}
                  </div>
                  <h2 className="display" style={{ fontSize: "clamp(28px,3vw,42px)", letterSpacing: "-.03em", lineHeight: 1.05 }}>{d.title}</h2>
                  <p>{d.blurb}</p>
                  <div>
                    <a className="btn" href={demoUrl(d.path)}>
                      {d.open} <span className="arr">→</span>
                    </a>
                  </div>
                </aside>
              ))}
              <div className="works-foot">
                <p className="mono src" style={{ margin: "0" }}>
                  Want one fitted to your business? It starts with a free 20 minute call.
                </p>
                <a className="btn" href={`${SITE}/book`} data-intent="demos">
                  Book a call <span className="arr">→</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
