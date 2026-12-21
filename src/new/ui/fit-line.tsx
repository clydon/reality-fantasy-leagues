"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";

/** One line of words that's never cut: the largest of `sizes` (px, largest first) that fits its box, measured; past the smallest it
 *  runs over its box rather than lose a letter. For a name or a mark in a fixed small space (the watch along's cast rail). */
export function FitLine({ sizes, className = "", style, children }: { sizes: number[]; className?: string; style?: CSSProperties; children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = sizes.join(",");
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const all = key.split(",").map(Number);
    const fit = () => {
      for (const s of all) {
        el.style.fontSize = `${s}px`;
        if (el.offsetWidth <= box.clientWidth) break;
      }
    };
    fit();
    // The faces' own fonts can land after the first paint: measured again once they have.
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    return () => {
      on = false;
    };
  }, [children, key]);
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`} style={{ fontSize: sizes[0], ...style }}>
      {children}
    </span>
  );
}
