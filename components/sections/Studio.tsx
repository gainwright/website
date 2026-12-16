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
              Not consultants. <span className="ac">Wrights</span>.
            </h2>
            <div className="studio">
              <div style={{ display: "grid", gap: "0" }}>
                <p className="lede">
                  A consultant tells you what the ship needs. An agency builds a boat and leaves. A wright fits the thing into the structure
                  you already have, and stays until it holds.
                </p>
                <div className="mono" style={{ marginTop: "36px" }}>
                  <b>The humans behind the AI</b>Real people · real photos
                </div>
                <p className="lede" style={{ marginTop: "10px" }}>
                  You don't hire an agency and get passed down the line. You work with the engineers who do the build.
                </p>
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
                  <figure className="crew-card plate-card">
                    <img
                      src="/images/plate-03-drawing-office.jpg"
                      alt="An empty drawing office with plans pinned to the wall and rooftops through tall windows"
                      width="1800"
                      height="1208"
                      loading="lazy"
                    />
                    <figcaption>
                      <b>Plate 03 · The drawing office</b>
                      <span className="mono">Where the scoping is drawn up</span>
                    </figcaption>
                  </figure>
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
                      We'll be your technical partner, not someone you hire for one build and never hear from again. And we're engineers,
                      not developers. Honestly, that difference matters more than it sounds.
                    </p>
                    <p className="lede">
                      A developer will make the outside look nice. A new website, a slicker app, a better looking form. That's the
                      paintwork, and it's fine, but the car still drives the same.
                    </p>
                    <p className="lede">
                      We open the bonnet and look at the heart of your business. How a job actually gets from the first phone call to the
                      invoice, where the spreadsheets are, who's clicking through the same screens every day. That's where the hours go, so
                      that's what we fix.
                    </p>
                    <blockquote className="partner-quote">
                      <p>
                        <span className="qm">“</span>In medicine you would say that this is an operation of the open heart.
                        <span className="qm">”</span>
                      </p>
                      <cite className="mono">Ralf Rangnick, interim manager of Manchester United, April 2022</cite>
                    </blockquote>
                    <p className="lede">
                      He was talking about a football club that needed a lot more than a few cosmetic changes. A lot of the businesses I sit
                      down with are the same. A new coat of paint won't sort it. Trust me, you've got to get under the bonnet.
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
