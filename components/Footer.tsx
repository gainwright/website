export default function Footer({ home = false }: { home?: boolean }) {
  const to = (id: string) => `${home ? "" : "/"}#${id}`;
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-top">
          <div>
            <a className="brand" href={home ? "#top" : "/"} aria-label="Gainwright home">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <rect x="8" y="8" width="48" height="12" fill="var(--fg)" />
                <rect x="8" y="8" width="12" height="48" fill="var(--fg)" />
                <rect x="8" y="44" width="48" height="12" fill="var(--fg)" />
                <rect x="30" y="30" width="26" height="12" fill="var(--accent)" />
                <rect x="44" y="30" width="12" height="26" fill="var(--accent)" />
              </svg>
            </a>
            <p className="desc">
              AI fitted into established businesses: the Gain Audit, an audit of where the hours go, then Claude set up properly and custom CRMs and software, built into the systems you already run.
            </p>
          </div>
          <div>
            <div className="mono">Index</div>
            <ul>
              <li>
                <a href={to("studio")}>Who we are</a>
              </li>
              <li>
                <a href={to("hours")}>The hours</a>
              </li>
              <li>
                <a href={to("first-call")}>The 20 minute call</a>
              </li>
              <li>
                <a href={to("audit")}>The Gain Audit</a>
              </li>
              <li>
                <a href={to("fitted")}>What we build</a>
              </li>
              <li>
                <a href={to("how")}>How we work</a>
              </li>
              <li>
                <a href="/book">
                  Book your 20 minute call
                </a>
              </li>
            </ul>
          </div>
          <div>
            <div className="mono">Elsewhere</div>
            <ul>
              <li>
                <a href="https://www.linkedin.com/company/gainwright" target="_blank" rel="noopener">
                  LinkedIn
                </a>
              </li>
              <li>
                <a href="/privacy">Privacy</a>
              </li>
              <li>
                <a href="/terms">Terms</a>
              </li>
            </ul>
          </div>
          <div>
            <div className="mono">Studio</div>
            <ul>
              <li>hello@gainwright.ai</li>
              <li>gainwright.ai</li>
            </ul>
          </div>
        </div>
        <div className="ftr-word" id="ftrWord" aria-hidden="true">
          gain<i>wright</i>.
        </div>
        <div className="ftr-bot mono">
          <span>© 2026 Gainwright · AI, fitted</span>
          <span>United Kingdom</span>
        </div>
      </div>
    </footer>
  );
}
