import type { Metadata } from "next";
import CountMe from "@/components/CountMe";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy · Gainwright" };

export default function Privacy() {
  return (
    <LegalPage label="Privacy" title="What we do with your data" updated="26 December 2026">
      <h2>The short version</h2>
      <p>
        Gainwright runs this site at gainwright.ai. We do not set tracking cookies or sell anything to advertisers. We count
        visits and what gets used with Cloudflare Web Analytics and PostHog, neither of which sets cookies here. The booking page is the exception: its calendar is run by Calendly, which does use cookies. If you send us a form, email us or book a call, we keep what you sent so we can reply and remember the conversation.
      </p>

      <h2>Who we are</h2>
      <p>
        Gainwright is operated by Don Demetrius, based in the United Kingdom. For any privacy question, email hello@gainwright.ai.
      </p>

      <h2>What we collect on the website</h2>
      <p>
        Reading the site does not require you to give us any personal data. We count page views with Cloudflare Web Analytics, which sets
        no cookies, does not follow you across other sites and does not build a profile of you. We do not set marketing cookies. The site remembers your choice of light or dark version in your own browser, and nowhere else.
      </p>
      <p>
        We also use PostHog, hosted in the EU, to see how the site is used, so we can make it better: which sections are read, which buttons are
        pressed, where people leave, and heatmaps of where they move, click and scroll. We look at this for visitors as a group. We do not record your
        visit. PostHog keeps nothing in your browser, so it does not recognise you on a later visit, and it is not sent anything you type.
        On the booking page it only counts the visit.
      </p>
      <p>
        If a page breaks, here or in one of our demos, PostHog is told which page it was, what went wrong and which browser you were using, so we
        can fix it. We take out anything in the error that could be something you typed.
      </p>
      <p>
        If you would rather PostHog did not count you or hear about crashes, press the button. We keep one small cookie to remember that, for 13 months. If your
        browser sends a Do Not Track signal, PostHog is already off for you.
      </p>
      <CountMe />
      <p>
        The site is served through Cloudflare from a server hosted with Hetzner. Both process limited request data, such as your IP address,
        browser version and the page you asked for, for security and to deliver the page. The typeface is served from our own address.
      </p>

      <h2>Cookies on the booking page</h2>
      <p>
        The calendar on our booking page comes from Calendly. When that page opens, Calendly and the services it uses, including Stripe
        and Google reCAPTCHA, store cookies and similar data in your browser. Some keep the calendar secure and stop fake bookings. Others
        are for Calendly&apos;s own analytics and marketing. Some go when you close your browser and some stay for just over a year. We do not control them and cannot read them. Calendly&apos;s{" "}
        <a className="ulink" href="https://calendly.com/legal/privacy-notice" target="_blank" rel="noopener">
          privacy notice
        </a>{" "}
        has the detail.
      </p>
      <p>
        If you would rather not have them, email hello@gainwright.ai with a couple of times that suit you and we will book you in
        ourselves. You can also clear or block cookies in your browser&apos;s settings. No other page on this site loads Calendly.
      </p>

      <h2>What we collect when you contact us</h2>
      <p>
        The site has one form: the two questions we ask once you have booked a call. It sends us an email containing what you typed,
        which is typically your name, email address, business, and anything you tell us about it. We use it to reply, to send what you
        asked for and to arrange a call. We do not add you to a mailing list unless you ask us to.
      </p>
      <p>
        To stop the forms being abused, the server keeps a count of recent submissions against your IP address. That count is held in
        memory for ten minutes and is never written to disk.
      </p>
      <p>
        Emails are stored by our mail provider. Call bookings are handled by Calendly, which has its own privacy policy. When you book, Calendly tells us your name, email address and the time you picked, so the questions afterwards do not ask for them again. Your answers to those questions stay with us.
      </p>

      <h2>How long we keep things</h2>
      <p>
        We keep correspondence for as long as it is useful for a current or possible engagement, and for a reasonable period afterwards for
        record keeping and tax. You can ask us to delete it at any time.
      </p>

      <h2>Your rights under UK GDPR</h2>
      <ul>
        <li>You can ask what data we hold about you.</li>
        <li>You can ask us to correct it if it is wrong.</li>
        <li>You can ask us to delete it.</li>
        <li>You can complain to the UK Information Commissioner's Office if you think we have mishandled your data.</li>
      </ul>
      <p>To use any of these rights, email hello@gainwright.ai. We reply within 30 days.</p>

      <h2>Changes</h2>
      <p>If we change how we handle data, we update this page and the date at the top.</p>
    </LegalPage>
  );
}
