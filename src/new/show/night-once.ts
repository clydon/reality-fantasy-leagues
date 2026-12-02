"use client";

import { useEffect, useState } from "react";

/** Whether a card's change still has to play for episode `n` (never under reduced motion), and the ref that plays it once it's at
 *  least half in view; remembered on this device (`gys-night:<game>` = the episode played). */
export function useOnce(key: string, n: number, wants: boolean): [(el: HTMLDivElement | null) => void, "still" | "waiting" | "play"] {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [state, setState] = useState<"still" | "waiting" | "play">(() => {
    if (!wants || typeof window === "undefined") return "still";
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "still";
      return (Number(window.localStorage.getItem(`gys-night:${key}`)) || 0) >= n ? "still" : "waiting";
    } catch {
      return "still";
    }
  });
  useEffect(() => {
    if (state !== "waiting" || !el) return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.intersectionRatio >= 0.5)) return;
        io.disconnect();
        setState("play");
        try {
          window.localStorage.setItem(`gys-night:${key}`, String(n));
        } catch {
          // A private window: it plays again next time, nothing more.
        }
      },
      { threshold: [0.5] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state, el, key, n]);
  return [setEl, state];
}
