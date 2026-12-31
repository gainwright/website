import AuditViz from "@/components/visual/AuditViz";

export default function Audit() {
  return (
    <section className="section" id="audit">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>05</b>The Gain Audit
          </div>
          <div>
            <h2 className="display">
              We work out what AI should do in your <span className="ac">business</span>
            </h2>
            <div className="audit-body">
              <p className="lede">
                We sit with each team, see how the work gets done and which AI they already use. You get a written report: what to do first, what
                it would save you, and a fixed price for anything we&apos;d build.
              </p>
              <AuditViz />
              <ul className="audit-facts">
                <li>
                  <div className="mono">Size</div>
                  <p>Up to five days, depending on how many teams there are.</p>
                </li>
                <li>
                  <div className="mono">Price</div>
                  <p>One fixed fee, agreed before anything starts.</p>
                </li>
                <li>
                  <div className="mono">Credited</div>
                  <p>Had a Wright Day in the last 30 days? What you paid comes off.</p>
                </li>
                <li>
                  <div className="mono">Yours</div>
                  <p>The report is yours to keep, with us or without us.</p>
                </li>
              </ul>
              <details className="fold" style={{ marginTop: "0" }}>
                <summary>
                  <span className="k">Everything the Gain Audit covers</span>
                  <span className="hint" />
                </summary>
                <div className="inner">
                  <div className="spec">
                    <div className="row">
                      <div className="mono">On site</div>
                      <p>
                        Time with each team that matters: finance, operations, sales, whoever carries the admin. We watch the work
                        being done instead of asking how it is meant to be done.
                      </p>
                    </div>
                    <div className="row">
                      <div className="mono">Between visits</div>
                      <p>
                        The fee covers more than the days you see us. We go through your systems and the tools you already pay for, work out
                        what can be done with each, and test the ideas before they reach the report.
                      </p>
                    </div>
                    <div className="row">
                      <div className="mono">The report</div>
                      <p>
                        Every job we would change, in payback order, with the hours and the cost in your own numbers. For each one: what we
                        would build, how long it takes, and a fixed price.
                      </p>
                    </div>
                    <div className="row">
                      <div className="mono">The fee</div>
                      <p>
                        Sized by how many teams there are to cover, scoped with you on the 20 minute call and sent to you within 48 hours of
                        it.
                      </p>
                    </div>
                  </div>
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
          </div>
        </div>
      </div>
    </section>
  );
}
