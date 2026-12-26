// PostHog, EU hosting. This is the project's public key: it can only send events, not read them.
export const POSTHOG_KEY = "phc_pTr3YHSEuQT2KmPfWft7TzRcaMafcz6cBBHeuo4WezwY";
export const POSTHOG_HOST = "https://eu.i.posthog.com";

/**
 * What may be counted, and for whom. The privacy page's button sets one cookie, only when a visitor
 * asks not to be counted. It is on the whole domain so the Fieldhouse demo obeys it too
 * (fieldhouse: src/tracking/settings.ts reads the same name).
 */
export const NO_STATS = "gw-no-stats";

export const optedOut = (cookies: string) => cookies.split(";").some((c) => c.trim() === `${NO_STATS}=1`);

/** The cookie to write. Thirteen months when turning counting off; gone at once when turning it back on. */
export function noStatsCookie(off: boolean, hostname: string): string {
  const domain = /(^|\.)gainwright\.ai$/.test(hostname) ? "; domain=gainwright.ai; secure" : "";
  return `${NO_STATS}=${off ? 1 : ""}; path=/; max-age=${off ? 34128000 : 0}; samesite=lax${domain}`;
}

type Bag = Record<string, unknown>;
const bare = (v: string) => v.split(/[?#]/)[0];

/** Takes the query string and hash off every address in an event, so nothing typed into a link is sent. */
export function cleanBag(bag: Bag | undefined): void {
  if (!bag) return;
  for (const [key, value] of Object.entries(bag)) {
    if (/url|referrer|href|pathname/i.test(key) && typeof value === "string") bag[key] = bare(value);
  }
  // A heatmap files its points under the page's full address, so the address is a key here, not a value.
  const points = bag.$heatmap_data;
  if (points && typeof points === "object") {
    const clean: Record<string, unknown[]> = {};
    for (const [url, list] of Object.entries(points)) (clean[bare(url)] ??= []).push(...(Array.isArray(list) ? list : []));
    bag.$heatmap_data = clean;
  }
}
