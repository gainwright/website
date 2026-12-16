// Every Gainwright demo lives under one address, demo.gainwright.ai: a home there lists them, and each
// demo has a path of its own beneath it. A new demo is added to DEMOS (and, if this app serves it, to
// DEMO_PAGES). Fieldhouse is its own app (gainwright/fieldhouse), routed to /fieldhouse by the host's
// proxy; the home and the leads board are this app, answering on the demo address.

const trim = (url: string) => url.replace(/\/+$/, "");

/** The demos' address. DEMO_SITE_URL changes it, for a test server. */
export const DEMO_SITE = trim(process.env.DEMO_SITE_URL || "https://demo.gainwright.ai");
export const DEMO_HOST = new URL(DEMO_SITE).host.toLowerCase();

/** The public site, for the way back from a demo. */
export const SITE = trim(process.env.SITE_URL || "https://gainwright.ai");

/**
 * The demo pages this app serves on the demo address, and the page in this app each one is. Anywhere
 * else they are found at their page's own path, in development, and in production that path is sent
 * to the demo address.
 */
export const DEMO_PAGES: Record<string, string> = { "/": "/demos", "/leads": "/demos/leads" };

export type Demo = { path: string; name: string; tag: string; title: string; blurb: string; open: string };

export const DEMOS: Demo[] = [
  {
    path: "/fieldhouse",
    name: "Fieldhouse",
    tag: "Office system",
    title: "Run a firm like yours for a day.",
    blurb:
      "The office system of a made-up firm: a facades contractor, a construction recruiter, a property consultant or a kitchen fitter. You pick. The inboxes, the work, the schedule and the money are all in one place. Click anything, change anything. You get a copy of your own, so nobody else sees what you do, and it clears itself after 12 hours.",
    open: "Open Fieldhouse",
  },
  {
    path: "/leads",
    name: "Leads board",
    tag: "CRM",
    title: "Watch a CRM fill itself in.",
    blurb:
      "The lead board of a made-up fit-out firm. Every time a sales call ends, the meeting notes land and the board moves on its own: new leads, stages, values and next steps. Drag the cards about and add your own. It runs in your browser, so nobody else sees it.",
    open: "Open the leads board",
  },
];

/** A demo's full address. */
export const demoUrl = (path: string) => `${DEMO_SITE}${path}`;
