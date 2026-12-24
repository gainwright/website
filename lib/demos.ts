// Gainwright's main demo is Fieldhouse, its own app (gainwright/fieldhouse), at demo.gainwright.ai/fieldhouse:
// the host's proxy sends that path to it. Everything else on the demo address reaches this app, which serves
// the live 3D demos below and sends the rest on (proxy.ts).

const trim = (url: string) => url.replace(/\/+$/, "");

/** The demo's address. DEMO_SITE_URL changes it, for a test server. */
const DEMO_SITE = trim(process.env.DEMO_SITE_URL || "https://demo.gainwright.ai");
export const DEMO_HOST = new URL(DEMO_SITE).host.toLowerCase();

/**
 * Where every demo is picked, the public Fieldhouse's gate: always the choice, whatever demo the visitor had open.
 * That demo is a copy for each visitor, apart from the passcode demo used on client calls.
 */
export const FIELDHOUSE = `${DEMO_SITE}/fieldhouse/gate`;

/** The live 3D demos. This app serves them, on the demo's address only. */
export const LIVE_3D = ["/school", "/garden-rooms", "/tower", "/site-jobs", "/loft"];
export const demoUrl = (path: string) => `${DEMO_SITE}${path}`;
/** What the demo's address serves from here: those pages, their scenes, and the icons a browser asks for. */
export const servedOnDemo = (path: string) => LIVE_3D.includes(path.replace(/\/$/, "")) || /^\/scenes\/(school|garden-rooms|tower|site-jobs|loft)\//.test(path) || /^\/(icon\.svg|favicon\.ico|apple-icon\.png)$/.test(path);
