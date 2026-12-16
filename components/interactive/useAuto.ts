"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Steps through `count` things on its own while the element is on screen, until the visitor picks
 * one. Reduced motion never steps on its own.
 */
export function useAuto(count: number, ms = 3200) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = false;
    const io = new IntersectionObserver((e) => (seen = e[0].isIntersecting), { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    const t = setInterval(() => seen && setIndex((v) => (v + 1) % count), ms);
    return () => {
      clearInterval(t);
      io.disconnect();
    };
  }, [auto, count, ms]);
  const pick = (n: number) => {
    setAuto(false);
    setIndex(n);
  };
  return { ref, index, pick };
}
