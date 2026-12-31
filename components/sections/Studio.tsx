import BonnetScene from "@/components/visual/BonnetScene";
import Icon from "@/components/visual/Icon";

/** Where Don's sixteen years went (the figure is Don's own, 31 December 2026). */
const FIELDS = [
  { icon: "game", name: "Games" },
  { icon: "pound", name: "Fintech" },
  { icon: "shop", name: "E-commerce" },
  { icon: "branch", name: "Blockchain" },
  { icon: "test", name: "Self-development" },
];

export default function Studio() {
  return (
    <section className="section" id="studio" style={{ paddingBottom: "0" }}>
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>01</b>Who we are
          </div>
          <div>
            <h2 className="display">
              Not consultants. <span className="ac">Wrights</span>
            </h2>
            <div className="studio">
              <div style={{ display: "grid", gap: "0" }}>
                <p className="lede">
                  A consultant tells you what the ship needs. An agency builds a boat and leaves. A wright fits the thing into the structure
                  you already have, and stays until it holds.
                </p>
                <div className="mono" style={{ marginTop: "36px" }}>
                  <b>The humans behind the AI</b>You work with the engineers who understand AI
                </div>
                <div className="cred">
                  <div className="cred-years">
                    <span className="num">16</span>
                    <span>years Don has worked as a software engineer, including as a lead engineer, across these industries</span>
                  </div>
                  <ul aria-label="Industries Don has worked in">
                    {FIELDS.map((f) => (
                      <li key={f.name}>
                        <Icon name={f.icon} size={28} />
                        {f.name}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="crew">
                  <div className="crew-card">
                    <img src="/images/don-demetrius.webp" alt="Don Demetrius" width="800" height="960" loading="lazy" />
                    <div>
                      <b>
                        <a href="https://www.linkedin.com/in/dondemetrius" target="_blank" rel="noopener">
                          Don Demetrius
                        </a>
                      </b>
                      <span className="mono">Founder and lead engineer</span>
                      <p>
                        Sixteen years as a software engineer, including as a lead engineer, across games, fintech, e-commerce, blockchain and
                        self-development products. Don runs every Gain Audit and builds what comes out of it.
                      </p>
                    </div>
                  </div>
                  <div className="crew-card">
                    <img src="/images/ivan-sesar.webp" alt="Ivan Sesar" width="800" height="960" loading="lazy" />
                    <div>
                      <b>
                        <a href="https://www.linkedin.com/in/sesar-ivan/" target="_blank" rel="noopener">
                          Ivan Sesar
                        </a>
                      </b>
                      <span className="mono">Full-stack engineer</span>
                      <p>
                        More than five years building web applications across fintech, cybersecurity and business software, from the screen
                        people use to the cloud systems behind it. Ivan and Don have built software together before.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <BonnetScene />
      <div className="wrap">
        <details className="fold">
          <summary>
            <span className="k">The name</span>
            <span className="hint" />
          </summary>
          <div className="inner">
            <div className="defn">
              <div className="word">
                wright<i>noun</i>
              </div>
              <p>
                A maker or builder of a particular thing: shipwright, millwright, wheelwright, playwright. From the Old English{" "}
                <em>wryhta</em>, a worker. We took the name because it describes the job.
              </p>
            </div>
          </div>
        </details>
      </div>
      <div className="band" aria-label="Workshop film">
        <video autoPlay muted loop playsInline preload="metadata" poster="/video/workshop-poster.jpg" aria-hidden="true">
          <source src="/video/workshop.mp4" type="video/mp4" />
        </video>
        <div className="wrap">
          <div>
            <div className="mono" style={{ marginBottom: "22px" }}>
              <b>Yours to run</b>After it goes live
            </div>
            <p className="quote">
              <span className="qm">“</span>A wright does not advise on the ship. A wright builds it so it floats.
              <span className="qm">”</span>
            </p>
          </div>
          <p className="mini">
            You shouldn&apos;t have to rely on us. We teach your team to run it and change it themselves, and if it is not saving you hours
            you can count, we have not finished.
          </p>
        </div>
      </div>
    </section>
  );
}
