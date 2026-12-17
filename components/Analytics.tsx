"use client";

import { useEffect } from "react";
import { cleanBag, optedOut } from "@/lib/stats";

// PostHog, EU hosting. This is the project's public key: it can only send events, not read them.
const KEY = "phc_pTr3YHSEuQT2KmPfWft7TzRcaMafcz6cBBHeuo4WezwY";
const HOST = "https://eu.i.posthog.com";
/** Only the public site is counted. Not localhost, and not the admin address. Fieldhouse counts its own. */
const COUNTED = /^gainwright\.ai$/;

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
 */
export default function Analytics() {
  useEffect(() => {
    if (!COUNTED.test(location.hostname) || optedOut(document.cookie)) return;
    let stop = () => {};
    let cancelled = false;

    const start = async () => {
      const { default: posthog } = await import("posthog-js");
      if (cancelled) return;
      // Pages where people type about themselves or their business: the booking page (whose address can
      // carry a name and email). There PostHog counts the visit and nothing else.
      const quiet = /^\/(book|call)(\/|$)/.test(location.pathname);
      posthog.init(KEY, {
        api_host: HOST,
        persistence: "memory",
        person_profiles: "identified_only",
        respect_dnt: true,
        capture_pageview: true,
        capture_pageleave: true,
        autocapture: !quiet,
        capture_heatmaps: !quiet,
        disable_session_recording: true,
        before_send: (event) => {
          // Checked on every event, so saying no takes effect at once and not on the next page.
          if (!event || optedOut(document.cookie)) return null;
          // Addresses are sent without their query string, so nothing typed into a link reaches PostHog.
          for (const bag of [event.properties, event.$set, event.$set_once]) cleanBag(bag);
          return event;
        },
      });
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

    const idle = () => ("requestIdleCallback" in window ? window.requestIdleCallback(() => void start(), { timeout: 4000 }) : setTimeout(() => void start(), 2000));
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);
  return null;
}
