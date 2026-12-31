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
              Your team takes it over, a job at a <span className="ac">time</span>
            </h2>
            <div className="offers">
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>After a day or an audit</b>
                    {charged("monthly")}
                  </div>
                  <h3 className="display">A bit less of us each month</h3>
                  <p>
                    We do the first jobs with your team, then they do the next ones with us checking. The aim is that they can set up a new
                    job in Claude on their own.
                  </p>
                  <p>Once they can, you won&apos;t need the plan. If something needs a proper build, we price it separately.</p>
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
