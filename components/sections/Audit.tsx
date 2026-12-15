import Icon from "@/components/visual/Icon";
import HoursReport from "@/components/visual/HoursReport";

export default function Audit() {
  return (
    <section className="section" id="audit">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>04</b>The Gain Audit
          </div>
          <div>
            <h2 className="display">
              We measure the work before we quote for <span className="ac">anything</span>.
            </h2>
            <div className="lw">
              <div className="lw-copy">
                <p className="lede">
                  <b>We don't guess at the gain. We measure it.</b> Three to five days inside the business, then a written report with a
                  fixed price.
                </p>
                <div className="audit-viz">
                  <figure className="audit-photo">
                    <img
                      src="/images/plate-02-checking-a-joint.jpg"
                      alt="A craftsman checking a timber joint with a square on a workbench"
                      width="1600"
                      height="1195"
                      loading="lazy"
                    />
                  </figure>
                  <HoursReport />
                </div>
                <ol className="isteps three">
                  <li className="istep">
                    <div className="istep-ic">
                      <Icon name="site" size={30} />
                    </div>
                    <h3>On site</h3>
                    <p>We watch each team do the work</p>
                  </li>
                  <li className="istep">
                    <div className="istep-ic">
                      <Icon name="test" size={30} />
                    </div>
                    <h3>Between visits</h3>
                    <p>We test the ideas on your systems</p>
                  </li>
                  <li className="istep">
                    <div className="istep-ic">
                      <Icon name="report" size={30} />
                    </div>
                    <h3>The report</h3>
                    <p>Every job, in payback order, priced</p>
                  </li>
                </ol>
                <details className="fold" style={{ marginTop: "0" }}>
                  <summary>
                    <span className="k">Everything the Gain Audit covers</span>
                    <span className="hint" />
                  </summary>
                  <div className="inner">
                    <p className="lede">
                      The Gain Audit is where we find out how the work really gets done. We sit with each team, watch the jobs that eat the
                      week, and measure them. It counts both sides of the gain: the hours your people get back, and the money the business
                      can make with them. The report is yours whatever you decide. Ask us to build it and part of the Gain Audit fee comes
                      off the price. Or take the report and do it yourselves.
                    </p>
                    <ul className="does">
                      <li>
                        <div className="mono">01</div>
                        <div>
                          <strong>How the work gets done today.</strong>
                          <p>Each process followed from start to finish, with the person who does it, and timed.</p>
                        </div>
                      </li>
                      <li>
                        <div className="mono">02</div>
                        <div>
                          <strong>The systems you run and how they connect.</strong>
                          <p>Accounts, CRM, inboxes, spreadsheets, and every place someone copies from one into another.</p>
                        </div>
                      </li>
                      <li>
                        <div className="mono">03</div>
                        <div>
                          <strong>What AI your people already use, and how safely.</strong>
                          <p>Who is using what, on which accounts, and what company or customer data is going into it.</p>
                        </div>
                      </li>
                      <li>
                        <div className="mono">04</div>
                        <div>
                          <strong>Where the time and money go.</strong>
                          <p>Hours a week for each job, turned into a yearly cost using your own rates.</p>
                        </div>
                      </li>
                      <li>
                        <div className="mono">05</div>
                        <div>
                          <strong>What to do about it, in order.</strong>
                          <p>The jobs worth fixing first, what we would build for each, and what your team would need to learn.</p>
                        </div>
                      </li>
                      <li>
                        <div className="mono">06</div>
                        <div>
                          <strong>A fixed price for the build.</strong>
                          <p>Quoted in the report, so the next decision is yours and you have the figures to make it.</p>
                        </div>
                      </li>
                    </ul>
                  </div>
                </details>
              </div>
              <aside className="price-card" aria-label="The Gain Audit: how it is sized">
                <div className="mono">
                  <b>How it is sized</b>The Gain Audit
                </div>
                <div className="spec">
                  <div className="row">
                    <div className="mono">Size</div>
                    <p>Three to five days, scoped on the 20 minute call.</p>
                  </div>
                  <div className="row">
                    <div className="mono">Price</div>
                    <p>One fixed fee, sent within 48 hours of the call.</p>
                  </div>
                  <div className="row">
                    <div className="mono">Credited</div>
                    <p>Part of it comes off the build.</p>
                  </div>
                  <div className="row">
                    <div className="mono">Yours</div>
                    <p>The report is yours to keep, with us or without us.</p>
                  </div>
                </div>
                <div className="ctas">
                  <a className="btn ac" href="/book">
                    Book your 20 minute call
                  </a>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
