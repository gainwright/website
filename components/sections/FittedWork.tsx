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
    <>
      <div className="incl">
        <div className="mono">What is included</div>
        <ul>
          {items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </div>
      {more}
    </>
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
            <p className="lede" style={{ marginTop: "24px" }}>
              Three things follow a Gain Audit: a custom CRM or piece of software, Claude set up properly, and a team that can run both. The
              first two are fitted into your accounts, the inbox and the sheets the business already lives in.
            </p>
            <div className="offers">
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>01</b>Build
                  </div>
                  <h3 className="display">Custom CRMs and software</h3>
                  <p>
                    A lot of the time it starts with the CRM. The one you bought was made for everyone, so the real work ends up in
                    spreadsheets and someone&apos;s inbox. We build one around how your business actually runs: your jobs, your quotes, your
                    stages, your reports. Or it is one job that costs you real money, built for your business alone. It reads what it needs
                    to read, writes where it needs to write, and asks a person when it is not sure. Anyone can put a tool together in an
                    afternoon now. Keeping it secure, keeping it running and getting a whole team to rely on it is the engineering, and that
                    is the part we do.
                  </p>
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
                        Started building your own CRM already? Good, you are ahead. We will take it from there and get it secure, sorted for
                        GDPR and ready for the whole team to use.
                      </p>
                    }
                  />
                </div>
                <a className="split-viz" href={FIELDHOUSE} target="_blank" rel="noopener" aria-label="Open the Fieldhouse demo">
                  <div className="shot-stack">
                    <Shot src="/images/screens/fieldhouse-today.jpg" alt={SCREENS[0].alt} address="demo.gainwright.ai/fieldhouse" />
                    <Shot src="/images/screens/fieldhouse-finance.jpg" alt={SCREENS[2].alt} address="demo.gainwright.ai/fieldhouse/finance" />
                  </div>
                </a>
              </article>
              <article className="offer split">
                <div className="split-copy">
                  <div className="mono">
                    <b>02</b>Set up
                  </div>
                  <h3 className="display">Claude, set up properly</h3>
                  <p>
                    Most firms that have Claude have every person using it their own way, and nothing one person works out reaches the rest.
                    Set up properly, it knows your business, connects to your email, files and CRM, and gives the whole team the same
                    skills. We set it up once for everyone, without company or customer data going where it should not. Company accounts in
                    place of personal ones, access set by role, your written way of working loaded in, and clear rules on what goes in.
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
                  <p>
                    Whatever we fit, we train the people who will use it. It starts with a few group seminars on the theory: what AI is, how
                    tokens and context work, and what it can and cannot be trusted with. Then we spend days in person with your team, on
                    their own work, until they run it without us.
                  </p>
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
                    <b>Try it</b>Fieldhouse · a live demo
                  </div>
                  <h4>Play with one we built.</h4>
                  <p>
                    Fieldhouse is the office system of a made-up kitchen-fitting firm: the inboxes, the jobs, the schedule, the vans on a
                    map and the money, all in one place. Click anything, change anything. You get a copy of your own, so nobody else sees
                    what you do, and it clears itself after 12 hours.
                  </p>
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
                    <b>Try it</b>Leads board · a live demo
                  </div>
                  <h4>Watch a CRM fill itself in.</h4>
                  <p>
                    The lead board of a made-up fit-out firm. Every time a sales call ends, the meeting notes land and the board moves on
                    its own: new leads, stages, values and next steps. Drag the cards about and add your own. It runs in your browser, so
                    nobody else sees it.
                  </p>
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
