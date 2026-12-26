// PostHog in the browser: loaded once, when it is first wanted, with the settings for the page's address.
import type { PostHog, PostHogConfig } from "posthog-js";
import { cleanCrash } from "@/lib/crash/words";
import { POSTHOG_HOST, POSTHOG_KEY, cleanBag, optedOut } from "@/lib/stats";

/** The public site, where visits and what people use are counted. Fieldhouse counts its own. */
export const COUNTED = /^gainwright\.ai$/;
/** Where crashes are reported: the site and the live 3D demos. Never localhost, and never the admin address. */
const REPORTED = /^(demo\.)?gainwright\.ai$/;
/** Pages where people type about themselves or their business: the booking page (whose address can carry a name and email). */
export const quietPage = (path: string) => /^\/(book|call)(\/|$)/.test(path);

export const mayReport = (hostname: string, cookies: string) => REPORTED.test(hostname) && !optedOut(cookies);

export function settingsFor(hostname: string, path: string): Partial<PostHogConfig> {
  const counted = COUNTED.test(hostname);
  // On a quiet page PostHog counts the visit, and on a demo nothing at all; both still report a crash.
  const watched = counted && !quietPage(path);
  return {
    api_host: POSTHOG_HOST,
    persistence: "memory",
    person_profiles: "identified_only",
    respect_dnt: true,
    capture_pageview: counted,
    capture_pageleave: counted,
    autocapture: watched,
    capture_heatmaps: watched,
    // Crashes are caught by lib/crash/browser.ts, which also hears the ones a page handles itself.
    capture_exceptions: false,
    disable_session_recording: true,
    ...(counted ? {} : { advanced_disable_flags: true, disable_surveys: true, disable_external_dependency_loading: true, capture_performance: false, capture_dead_clicks: false, rageclick: false }),
    before_send: (event) => {
      // Checked on every event, so saying no takes effect at once and not on the next page.
      if (!event || optedOut(document.cookie)) return null;
      if (!counted && event.event !== "$exception") return null;
      // Addresses are sent without their query string, so nothing typed into a link reaches PostHog.
      for (const bag of [event.properties, event.$set, event.$set_once]) cleanBag(bag);
      cleanCrash(event.properties);
      return event;
    },
  };
}

let loading: Promise<PostHog> | null = null;
export function loadPostHog(): Promise<PostHog> {
  loading ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(POSTHOG_KEY, settingsFor(location.hostname, location.pathname));
    return posthog;
  });
  // A failed download may work the next time it is wanted.
  loading.catch(() => (loading = null));
  return loading;
}
