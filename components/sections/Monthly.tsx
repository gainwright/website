import MonthlyPlan from "@/components/visual/MonthlyPlan";
import { charged } from "@/lib/offer";

/** What the plan includes is kept general on purpose: Don has not settled the details yet. */
export default function Monthly() {
  return (
    <section className="section" id="monthly">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>06</b>The monthly plan
          </div>
          <div>
            <h2 className="display">
              We stay on and keep making it <span className="ac">better</span>
            </h2>
            <div className="offers">
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>After a day or an audit</b>
                    {charged("monthly")}
                  </div>
                  <h3 className="display">Someone to ask, every month</h3>
                  <p>
                    Claude changes all the time, and so does your business. We look at what&apos;s working with you, improve what we set up
                    and pick the next job to hand over.
                  </p>
                  <p>If something needs a proper build, we tell you and price it separately.</p>
                  <a className="btn ghost read-more" href="/book">
                    Ask about the plan
                  </a>
                </div>
                <MonthlyPlan />
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
