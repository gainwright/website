import { demoUrl } from "@/lib/demos";

/** The public Fieldhouse demo: a copy for each visitor, apart from the passcode demo used on client calls. */
const FIELDHOUSE = demoUrl("/fieldhouse");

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
              <article className="offer">
                <div className="mono">
                  <b>01</b>Build
                </div>
                <h3 className="display">Custom CRMs and software</h3>
                <p>
                  A lot of the time it starts with the CRM. The one you bought was made for everyone, so the real work ends up in
                  spreadsheets and someone&apos;s inbox. We build one around how your business actually runs: your jobs, your quotes, your
                  stages, your reports. Or it is one job that costs you real money, built for your business alone. It reads what it needs to read, writes where it needs
                  to write, and asks a person when it is not sure. Anyone can put a tool together in an afternoon now. Keeping it secure,
                  keeping it running and getting a whole team to rely on it is the engineering, and that is the part we do.
                </p>
                <div className="incl">
                  <div className="mono">What is included</div>
                  <ul>
                    <li>A CRM built around how you work</li>
                    <li>Your existing customers and jobs moved across</li>
                    <li>Built on your real data</li>
                    <li>A person approves anything it is unsure of</li>
                    <li>Access controls, logs and backups</li>
                    <li>Tested against last month&apos;s work</li>
                    <li>Hosting and monitoring</li>
                    <li>Written documentation</li>
                    <li>Ninety days of support</li>
                  </ul>
                </div>
                <p>
                  Started building your own CRM already? Good, you are ahead. We will take it from there and get it secure, sorted for GDPR
                  and ready for the whole team to use.
                </p>
              </article>
              <article className="offer">
                <div className="mono">
                  <b>02</b>Set up
                </div>
                <h3 className="display">Claude, set up properly</h3>
                <p>
                  Most firms that have Claude have every person using it their own way, and nothing one person works out reaches the
                  rest. Set up properly, it knows your business, connects to your email, files and CRM, and gives the whole team the same
                  skills. We set it up once for everyone, without company or customer data going where it should not. Company accounts in
                  place of personal ones, access set by role, your written way of working loaded in, and clear rules on what goes in.
                </p>
                <div className="incl">
                  <div className="mono">What is included</div>
                  <ul>
                    <li>A review of who uses what today</li>
                    <li>Company accounts in place of personal ones</li>
                    <li>Access set by role</li>
                    <li>Written rules on what data may go in</li>
                    <li>Connections to email, files and CRM</li>
                    <li>Your way of working loaded in</li>
                    <li>A shared library of skills</li>
                    <li>Handover to a named admin</li>
                  </ul>
                </div>
              </article>
              <article className="offer">
                <div className="mono">
                  <b>03</b>Hand over
                </div>
                <h3 className="display">Your team, trained</h3>
                <p>
                  Whatever we fit, we train the people who will use it. It starts with a few group seminars on the theory: what AI is, how
                  tokens and context work, and what it can and cannot be trusted with. Then we spend days in person with your team, on
                  their own work, until they run it without us.
                </p>
                <div className="incl">
                  <div className="mono">What is included</div>
                  <ul>
                    <li>Group seminars on the theory</li>
                    <li>In-person days on your team&apos;s own work</li>
                    <li>A short playbook for each role</li>
                    <li>A named champion in each team</li>
                    <li>A follow-up session once it has bedded in</li>
                  </ul>
                </div>
              </article>
            </div>
            <aside className="offer" aria-label="Try Fieldhouse" style={{ marginTop: "16px" }}>
              <div className="mono">
                <b>Try it</b>Fieldhouse · a live demo
              </div>
              <h3 className="display">Play with one we built.</h3>
              <p>
                Fieldhouse is the office system of a made-up kitchen-fitting firm: the inboxes, the jobs, the schedule, the vans on a map
                and the money, all in one place. Click anything, change anything. You get a copy of your own, so nobody else sees what
                you do, and it clears itself after 12 hours.
              </p>
              <div>
                <a className="btn" href={FIELDHOUSE} target="_blank" rel="noopener">
                  Open Fieldhouse <span className="arr">→</span>
                </a>
              </div>
            </aside>
            <aside className="offer" aria-label="Try the leads board" style={{ marginTop: "16px" }}>
              <div className="mono">
                <b>Try it</b>Leads board · a live demo
              </div>
              <h3 className="display">Watch a CRM fill itself in.</h3>
              <p>
                The lead board of a made-up fit-out firm. Every time a sales call ends, the meeting notes land and the board moves on its
                own: new leads, stages, values and next steps. Drag the cards about and add your own. It runs in your browser, so nobody
                else sees it.
              </p>
              <div>
                <a className="btn" href={demoUrl("/leads")} target="_blank" rel="noopener">
                  Open the leads board <span className="arr">→</span>
                </a>
              </div>
            </aside>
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
