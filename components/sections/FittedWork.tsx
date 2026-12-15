import { demoUrl } from "@/lib/demos";
import Shot from "@/components/visual/Shot";
import ClaudeHub from "@/components/visual/ClaudeHub";

/** The public Fieldhouse demo: a copy for each visitor, apart from the passcode demo used on client calls. */
const FIELDHOUSE = demoUrl("/fieldhouse");

/** Screens from the live Fieldhouse demo, for the strip that runs across the section. */
const SCREENS = [
  {
    src: "/images/screens/fieldhouse-today.jpg",
    alt: "Fieldhouse home: unread mail, jobs today, vans out and money owed, with today's schedule",
  },
  {
    src: "/images/screens/fieldhouse-schedule.jpg",
    alt: "Fieldhouse schedule: every fitter's day in slots, jobs dragged into place",
  },
  {
    src: "/images/screens/fieldhouse-finance.jpg",
    alt: "Fieldhouse finance: cash in and out over twelve weeks, overdue invoices and bills to approve",
  },
  {
    src: "/images/screens/fieldhouse-inboxes.jpg",
    alt: "Fieldhouse inboxes: sales, accounts and service mail in one list, each tied to its customer and job",
  },
];

function Included({ items, more }: { items: string[]; more?: React.ReactNode }) {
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
        {more}
      </div>
    </details>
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
              Built to order. Fitted to what you <span className="ac">already run</span>.
            </h2>
            <div className="offers">
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>01</b>Build
                  </div>
                  <h3 className="display">Custom CRMs and software</h3>
                  <p>Built around how your business actually runs: your jobs, your quotes, your stages, your reports.</p>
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
                    ]}
                    more={
                      <p>
                        Anyone can put a tool together in an afternoon now. Keeping it secure, keeping it running and getting a whole team
                        to rely on it is the engineering, and that is the part we do. Started building your own CRM already? Good, you are
                        ahead. We will take it from there and get it secure, sorted for GDPR and ready for the whole team to use.
                      </p>
                    }
                  />
                </div>
                <a className="split-viz" href={FIELDHOUSE} target="_blank" rel="noopener" aria-label="Open the Fieldhouse demo">
                  <Shot src="/images/screens/fieldhouse-today.jpg" alt={SCREENS[0].alt} address="demo.gainwright.ai/fieldhouse" />
                </a>
              </article>
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>02</b>Set up
                  </div>
                  <h3 className="display">Claude, set up properly</h3>
                  <p>
                    Set up once for everyone. It knows your business, connects to your systems, and gives the whole team the same skills.
                  </p>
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
              </article>
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>03</b>Hand over
                  </div>
                  <h3 className="display">Your team, trained</h3>
                  <p>Group sessions on the theory, then days in person on your team&apos;s own work, until they run it without us.</p>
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
                <figure className="split-viz photo">
                  <img
                    src="/images/plate-04-tuesday-nine-oclock.jpg"
                    alt="A quiet desk by a tall window, with a laptop, notebooks and a coffee, ready for the day"
                    width="1800"
                    height="1005"
                    loading="lazy"
                  />
                  <figcaption className="mono">Tuesday, nine o&apos;clock · your team, on their own work</figcaption>
                </figure>
              </article>
            </div>

            <div className="try-head">
              <div className="mono">
                <b>Try it</b>Live demos · click anything
              </div>
              <h3 className="display">Play with ones we built.</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="reel" aria-label="Screens from the Fieldhouse demo">
        <div className="reel-track">
          {[...SCREENS, ...SCREENS].map((s, i) => (
            <a
              key={i}
              href={FIELDHOUSE}
              target="_blank"
              rel="noopener"
              tabIndex={i < SCREENS.length ? 0 : -1}
              aria-hidden={i >= SCREENS.length}
            >
              <img src={s.src} alt={i < SCREENS.length ? s.alt : ""} width="1600" height="944" loading="lazy" decoding="async" />
            </a>
          ))}
        </div>
      </div>

      <div className="wrap">
        <div className="section-head">
          <div />
          <div>
            <div className="tries">
              <a className="try" href={FIELDHOUSE} target="_blank" rel="noopener">
                <Shot src="/images/screens/fieldhouse-schedule.jpg" alt={SCREENS[1].alt} address="demo.gainwright.ai/fieldhouse" />
                <div className="try-copy">
                  <div className="mono">
                    <b>Office system</b>Fieldhouse
                  </div>
                  <h4>Run a kitchen-fitting firm for a day.</h4>
                  <p>Inboxes, jobs, vans and money in one place. Your own copy, cleared after 12 hours.</p>
                  <span className="btn">
                    Open Fieldhouse <span className="arr">→</span>
                  </span>
                </div>
              </a>
              <a className="try" href={demoUrl("/leads")} target="_blank" rel="noopener">
                <Shot
                  src="/images/screens/leads-board.jpg"
                  alt="The leads board demo: a kanban of leads by stage, with meeting notes arriving on the right"
                  address="demo.gainwright.ai/leads"
                  width={1600}
                  height={1000}
                />
                <div className="try-copy">
                  <div className="mono">
                    <b>CRM</b>Leads board
                  </div>
                  <h4>Watch a CRM fill itself in.</h4>
                  <p>Sales call notes land and the board moves on its own. It runs in your browser.</p>
                  <span className="btn">
                    Open the leads board <span className="arr">→</span>
                  </span>
                </div>
              </a>
            </div>
            <div className="works-foot">
              <p className="mono src" style={{ margin: "0" }}>
                Every job is one fixed price, quoted in the Gain Audit report, with ninety days of support.
              </p>
              <a className="btn" href="/book" data-intent="fitted">
                Ask about a build <span className="arr">→</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
