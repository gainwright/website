import OpenBonnet from "@/components/visual/OpenBonnet";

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
              Your technical partner. Not a <span className="ac">consultant</span>.
            </h2>
            <div className="studio">
              <div style={{ display: "grid", gap: "0" }}>
                <p className="lede">
                  A consultant hands you a report and disappears. We&apos;re the technical partner in your business. We build it, fit it
                  into what you already run, and we&apos;re still there after it goes live.
                </p>
                <div className="mono" style={{ marginTop: "36px" }}>
                  <b>The humans behind the AI</b>You work with the engineers who do the build
                </div>
                <div className="crew">
                  <div className="crew-card">
                    <img src="/images/don-demetrius.jpg" alt="Don Demetrius" width="800" height="960" loading="lazy" />
                    <div>
                      <b>
                        <a href="https://www.linkedin.com/in/dondemetrius" target="_blank" rel="noopener">
                          Don Demetrius
                        </a>
                      </b>
                      <span className="mono">Founder and lead engineer</span>
                      <p>
                        Fifteen years of shipping software, leading engineering across games, fintech, e-commerce, blockchain and
                        self-development products. Don runs every Gain Audit and builds what comes out of it.
                      </p>
                    </div>
                  </div>
                  <div className="crew-card">
                    <img src="/images/ivan-sesar.jpg" alt="Ivan Sesar" width="800" height="960" loading="lazy" />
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
                <div className="partner" id="partner">
                  <div className="partner-copy">
                    <div className="mono">
                      <b>Your technical partner</b>Engineers, not developers
                    </div>
                    <h3 className="display">
                      We open the <span className="ac">bonnet</span>.
                    </h3>
                    <p className="lede">
                      A developer makes the outside look nice. That&apos;s the paintwork, and the car still drives the same.
                    </p>
                    <p className="lede">
                      We&apos;re engineers, so we open the bonnet: how a job gets from the first phone call to the invoice, and where the
                      hours go on the way. Some businesses need more than a respray. That&apos;s open-heart surgery, and it&apos;s the
                      work we do.
                    </p>
                  </div>
                  <OpenBonnet />
                </div>
                <details className="fold">
                  <summary>
                    <span className="k">The name and the numbers</span>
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
                    <div className="people" style={{ marginTop: "0" }}>
                      <div className="person">
                        <div className="mono">How many</div>
                        <p>A small number of businesses at a time. Enough to do each one properly.</p>
                      </div>
                    </div>
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="band" aria-label="Workshop film">
        <video autoPlay muted loop playsInline preload="metadata" poster="/video/workshop-poster.jpg" aria-hidden="true">
          <source src="/video/workshop.mp4" type="video/mp4" />
        </video>
        <div className="wrap">
          <div>
            <div className="mono" style={{ marginBottom: "22px" }}>
              <b>The standard</b>What we hold ourselves to
            </div>
            <p className="quote">
              <span className="qm">“</span>A wright does not advise on the ship. A wright builds it so it floats.
              <span className="qm">”</span>
            </p>
          </div>
          <p className="mini">
            Nothing ships from here that we would not run in our own business. If it is not saving you hours you can count, we have not
            finished.
          </p>
        </div>
      </div>
    </section>
  );
}
