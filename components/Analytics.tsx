"use client";

import { useEffect } from "react";
import { COUNTED, loadPostHog, quietPage } from "@/lib/posthog";
import { optedOut } from "@/lib/stats";

/** The interactive pieces, by the element that holds each one. */
const WIDGETS: [string, string][] = [
  [".hero .model, .hero .seg", "hero model"],
  [".bonnet", "car bonnet"],
  [".calc", "hours calculator"],
  [".day", "day in the room"],
  [".call-steps, .call-photo", "20 minute call"],
  [".audit-viz, .rm", "audit report"],
  [".hub", "claude diagram"],
  [".parts", "claude parts"],
  [".crm", "crm preview"],
  [".train", "training steps"],
  [".rules", "data rules"],
  [".trail", "one job"],
  [".book", "playbook"],
  [".fold", "what is included"],
];

type Capture = (event: string, props?: Record<string, unknown>) => void;
declare global {
  interface Window {
    /** Set once analytics has loaded. Anything may call it; before then it does nothing. */
    gwTrack?: Capture;
  }
}

/**
 * Counts visits and what people use, without cookies: nothing is kept in the visitor's browser, so a
 * returning visitor counts as new. It loads after the page has, so it never slows the first paint.
 * Heatmaps are on and visit recordings are off: the ICO lets grouped figures be counted without consent,
 * as long as we say so and give a way to refuse (the button on /privacy). Recordings would need consent.
 * The settings are in lib/posthog.ts. Crashes are lib/crash/browser.ts's, and don't wait for this.
 */
export default function Analytics() {
  useEffect(() => {
    if (!COUNTED.test(location.hostname) || optedOut(document.cookie)) return;
    let stop = () => {};
    let cancelled = false;

    const start = async () => {
      const posthog = await loadPostHog();
      if (cancelled) return;
      const quiet = quietPage(location.pathname);
      const capture: Capture = (event, props) => posthog.capture(event, props);
      window.gwTrack = capture;

      const sectionOf = (el: Element) => el.closest("section")?.id || (el.closest(".hero") ? "hero" : el.closest("footer") ? "footer" : el.closest("header") ? "header" : "");

      const onClick = (ev: MouseEvent) => {
        if (quiet) return;
        const el = (ev.target as Element | null)?.closest?.("a, button, summary, input, [role=button], [tabindex]");
        if (!el) return;
        const label = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60);
        const href = el.getAttribute("href") || "";
        if (href.startsWith("/book")) return capture("book call clicked", { section: sectionOf(el), label });
        if (href.includes("demo.gainwright.ai")) return capture("demo clicked", { section: sectionOf(el), label });
        const widget = WIDGETS.find(([sel]) => el.closest(sel));
        if (widget) capture("widget used", { widget: widget[1], section: sectionOf(el), label });
      };
      // A slider fires many times as it moves: once per slider is enough.
      const moved = new Set<string>();
      const onInput = (ev: Event) => {
        const el = ev.target as HTMLInputElement;
        if (quiet) return;
        if (el?.type !== "range" || moved.has(el.id)) return;
        moved.add(el.id);
        capture("widget used", { widget: "hours calculator", section: sectionOf(el), label: el.getAttribute("aria-label") || el.id });
      };
      document.addEventListener("click", onClick, true);
      document.addEventListener("input", onInput, true);

      const seen = new IntersectionObserver(
        (entries) => entries.forEach((e) => {
          if (!e.isIntersecting) return;
          seen.unobserve(e.target);
          capture("section viewed", { section: e.target.id });
        }),
        { threshold: 0.25 },
      );
      document.querySelectorAll("main section[id]").forEach((s) => seen.observe(s));

      stop = () => {
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("input", onInput, true);
        seen.disconnect();
      };
    };

    const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(() => void start().catch(() => {}), { timeout: 4000 }) : setTimeout(() => void start().catch(() => {}), 2000));
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);
  return null;
}
