export default function BookACall() {
  return (
    <section className="section contact" id="apply">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>09</b>Book your 20 minute call
          </div>
          <div>
            <h2 className="display">
              Find out where to <span className="ac">start</span>
            </h2>
            <div className="contact-top">
              <div className="contact-side">
                <p className="lede">
                  The way in is a free 20 minute call. Pick a time that suits you, then answer two quick questions about the business.
                </p>
                <ol className="steps">
                  <li>
                    <b>You book and answer two questions.</b> We arrive knowing the business, so the 20 minutes go on the work that matters.
                  </li>
                  <li>
                    <b>We talk for 20 minutes.</b> You leave knowing what we&apos;d do first, and roughly what it&apos;s worth to you.
                  </li>
                  <li>
                    <b>You decide.</b> If it&apos;s worth doing, the next step is The Wright Day or the Gain Audit. If not, we say so.
                  </li>
                </ol>
              </div>
              <aside className="book-card" aria-label="Book your 20 minute call">
                <div className="mono">
                  <b>Free</b>20 minutes · video call
                </div>
                <a className="btn ac" href="/book">
                  Pick a time <span className="arr">→</span>
                </a>
                <div className="spec">
                  <div className="row">
                    <div className="mono">Email</div>
                    <p>
                      <span id="emailText">hello@gainwright.ai</span>
                      <button className="copy-btn" type="button" id="copyEmail" aria-label="Copy email address">
                        Copy
                      </button>
                    </p>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
