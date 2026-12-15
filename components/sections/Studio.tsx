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
              Not consultants. <span className="ac">Wrights</span>.
            </h2>
            <div className="studio">
              <div style={{ display: "grid", gap: "0" }}>
                <p className="lede">
                  A wright fits the thing into the structure you already have, and stays until it holds. You work with the engineers who do
                  the build.
                </p>
                <div className="crew">
                  <a className="crew-card" href="https://www.linkedin.com/in/dondemetrius" target="_blank" rel="noopener">
                    <img src="/images/don-demetrius.jpg" alt="Don Demetrius" width="800" height="960" loading="lazy" />
                    <div>
                      <b>Don Demetrius</b>
                      <span className="mono">Founder · lead engineer</span>
                      <p>Fifteen years shipping software. Runs every Gain Audit and builds what comes out of it.</p>
                    </div>
                  </a>
                  <a className="crew-card" href="https://www.linkedin.com/in/sesar-ivan/" target="_blank" rel="noopener">
                    <img src="/images/ivan-sesar.jpg" alt="Ivan Sesar" width="800" height="960" loading="lazy" />
                    <div>
                      <b>Ivan Sesar</b>
                      <span className="mono">Full-stack engineer</span>
                      <p>Five years building web apps across fintech, cybersecurity and business software.</p>
                    </div>
                  </a>
                  <figure className="crew-card plate-card">
                    <img
                      src="/images/plate-03-drawing-office.jpg"
                      alt="An empty drawing office with plans pinned to the wall and rooftops through tall windows"
                      width="1800"
                      height="1208"
                      loading="lazy"
                    />
                    <figcaption>
                      <b>The drawing office</b>
                      <span className="mono">Where the scoping is drawn up</span>
                    </figcaption>
                  </figure>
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
