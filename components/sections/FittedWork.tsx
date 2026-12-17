import { FIELDHOUSE } from "@/lib/demos";
import CrmPreview from "@/components/visual/CrmPreview";
import TrainingSteps from "@/components/visual/TrainingSteps";
import ClaudeHub from "@/components/visual/ClaudeHub";
import ClaudeParts from "@/components/visual/ClaudeParts";
import WrightDay from "@/components/visual/WrightDay";
import Icon from "@/components/visual/Icon";

function Included({ items }: { items: string[] }) {
  return (
    <details className="fold">
      <summary>
        <span className="k">What is included</span>
        <span className="hint" />
      </summary>
      <div className="inner">
        <div className="incl">
          <ul>
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}

function ReadMore({ href, about }: { href: string; about: string }) {
  return (
    <a className="btn ghost read-more" href={href}>
      Read more<span className="sr"> about {about}</span>
    </a>
  );
}

export default function FittedWork() {
  return (
    <section className="section" id="fitted">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>05</b>What we build
          </div>
          <div>
            <h2 className="display">
              Built to order. Fitted to what you <span className="ac">already run</span>
            </h2>
            <nav className="offer-jump" aria-label="What we build">
              <a href="#claude">
                <Icon name="skills" size={20} />
                Claude, set up properly
              </a>
              <a href="#wright-day">
                <Icon name="routines" size={20} />
                Claude, set up in a day
              </a>
              <a href="#training">
                <Icon name="test" size={20} />
                Your team, trained
              </a>
              <a href="#crm">
                <Icon name="artifacts" size={20} />
                Custom CRM and software
              </a>
            </nav>
            <div className="offers">
              <article className="offer split" id="claude">
                <div className="split-copy">
                  <div className="mono">
                    <b>01</b>Set up
                  </div>
                  <h3 className="display">Claude, set up properly</h3>
                  <p>
                    Most firms that have Claude have everyone using it their own way. We set it up once for the whole team, so it knows your
                    business, connects to your email, files and CRM, and keeps customer data where it should be.
                  </p>
                  <p>
                    We also teach your team to run it from a browser or a phone, so the work carries on away from the desk.
                  </p>
                  <ReadMore href="/claude" about="Claude, set up properly" />
                  <Included
                    items={[
                      "A review of who uses what today",
                      "Company accounts in place of personal ones",
                      "Access set by role",
                      "Written rules on what data may go in",
                      "Connections to email, files and CRM",
                      "Your way of working loaded in",
                      "A shared library of skills",
                      "Handover to a named admin",
                    ]}
                  />
                </div>
                <div className="split-viz">
                  <ClaudeHub />
                </div>
                <ClaudeParts />
              </article>
              <article className="offer split" id="wright-day">
                <div className="split-copy">
                  <div className="mono">
                    <b>One day</b>The Wright Day
                  </div>
                  <h3 className="display">Claude, set up in a day</h3>
                  <p>
                    For an owner or a small team. We sit with you and set it up on your own work. You do it while we&apos;re there, so it
                    sticks.
                  </p>
                  <p>One full day or two half days, in person.</p>
                  <a className="btn ghost read-more" href="/book">
                    Ask about a day
                  </a>
                </div>
                <WrightDay />
              </article>
              <article className="offer split" id="training">
                <div className="split-copy">
                  <div className="mono">
                    <b>02</b>Train
                  </div>
                  <h3 className="display">Your team, trained</h3>
                  <p>
                    Whatever we fit, we train the people who&apos;ll use it. A few group seminars on the theory, then days in person on
                    their own work, until they run it without us.
                  </p>
                  <ReadMore href="/training" about="training your team" />
                  <Included
                    items={[
                      "Group seminars on the theory",
                      "In-person days on your team's own work",
                      "A short playbook for each role",
                      "A named champion in each team",
                      "A follow-up session once it has bedded in",
                    ]}
                  />
                </div>
                <TrainingSteps />
              </article>
              <article className="offer split" id="crm">
                <div className="split-copy">
                  <div className="mono">
                    <b>03</b>Build
                  </div>
                  <h3 className="display">Custom CRM and software</h3>
                  <p>
                    The CRM you bought was made for everyone, so the real work ends up in spreadsheets and someone&apos;s inbox. We build one
                    around how your business actually runs, and keep it secure, backed up and ready for the whole team.
                  </p>
                  <div className="demo-link">
                    <a className="btn" href={FIELDHOUSE} target="_blank" rel="noopener">
                      Try the Fieldhouse demo <span className="arr">→</span>
                    </a>
                    <span className="mono">One we built. Pick a business like yours and it walks you through.</span>
                  </div>
                  <ReadMore href="/crm" about="a custom CRM and software" />
                  <Included
                    items={[
                      "A CRM built around how you work",
                      "Your existing customers and jobs moved across",
                      "Built on your real data",
                      "A person approves anything it is unsure of",
                      "Access controls, logs and backups",
                      "Tested against last month's work",
                      "Hosting and monitoring",
                      "Written documentation",
                      "Ninety days of support",
                      "Started your own CRM already? We take it from there",
                    ]}
                  />
                </div>
                <div className="split-viz">
                  <CrmPreview />
                </div>
              </article>
            </div>
            <p className="mono src works-note">Every build is one fixed price, quoted in the Gain Audit report, with ninety days of support.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
