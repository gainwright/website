import { loadPostHog, mayReport } from "@/lib/posthog";
import { notACrash } from "./words";

/** A page stuck in a loop of errors says so a few times, and stops. */
const MOST = 5;
let sent = 0;
const told = new WeakSet<object>();

/**
 * Tells PostHog that something broke on this page, loading it if need be. `what` says what the visitor
 * lost, for a crash the page dealt with itself. Does nothing on localhost, on the admin address, or for a
 * visitor who asked not to be counted.
 */
export function reportCrash(error: unknown, what = "page"): void {
  if (sent >= MOST || notACrash(error) || !mayReport(location.hostname, document.cookie)) return;
  if (typeof error === "object" && error !== null) {
    // The server sent this one on, and has reported it itself with the real reason.
    if ("digest" in error && error.digest) return;
    if (told.has(error)) return;
    told.add(error);
  }
  sent++;
  loadPostHog().then((posthog) => posthog.captureException(error, { side: "browser", what }), () => {});
}

/** From before the page is interactive until it is left: anything that nothing else caught. */
export function watchForCrashes(): void {
  window.addEventListener("error", (e) => {
    if (!notACrash(e.error, e.message)) reportCrash(e.error ?? e.message);
  });
  window.addEventListener("unhandledrejection", (e) => reportCrash(e.reason));
}
