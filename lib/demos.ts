// Gainwright's demo is Fieldhouse, its own app (gainwright/fieldhouse), at demo.gainwright.ai/fieldhouse:
// the host's proxy sends that path to it. Everything else on the demo address reaches this app, which
// sends it on (proxy.ts).

const trim = (url: string) => url.replace(/\/+$/, "");

/** The demo's address. DEMO_SITE_URL changes it, for a test server. */
const DEMO_SITE = trim(process.env.DEMO_SITE_URL || "https://demo.gainwright.ai");
export const DEMO_HOST = new URL(DEMO_SITE).host.toLowerCase();

/** The public Fieldhouse demo: a copy for each visitor, apart from the passcode demo used on client calls. */
export const FIELDHOUSE = `${DEMO_SITE}/fieldhouse`;
