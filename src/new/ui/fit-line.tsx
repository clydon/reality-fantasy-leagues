"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";

/** One line of words that's never cut: the largest of `sizes` (px, largest first) that fits its box, measured; past the smallest it
 *  runs over its box rather than lose a letter or, with `two`, goes on two lines, broken at its space or its hyphen, at the largest
 *  size its longest word fits. For a name or a mark in a fixed small space (the watch along's cast rail). */
export function FitLine({ sizes, two = false, className = "", style, children }: { sizes: number[]; two?: boolean; className?: string; style?: CSSProperties; children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = sizes.join(",");
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const all = key.split(",").map(Number);
    const fit = () => {
      for (const wrap of two && /[\s-]/.test(children) ? [false, true] : [false]) {
        // (Unset for one line, the class's own: a page of names that all fit is measured in one go, nothing written between.)
        el.style.whiteSpace = wrap ? "normal" : "";
        el.style.lineHeight = wrap ? "1.1" : "";
        for (const s of all) {
          el.style.fontSize = `${s}px`;
          if (el.offsetWidth <= box.clientWidth) return;
        }
      }
    };
    fit();
    // The faces' own fonts can land after the first paint: measured again once they have.
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    return () => {
      on = false;
    };
  }, [children, key, two]);
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`} style={{ fontSize: sizes[0], ...style }}>
      {children}
    </span>
  );
}

/** What someone goes by where room is short (under their face, in a narrow column), never cut: `px` is its size there, which steps down a
 *  little, never under 10, then it takes two lines ("Johnny Bananas", "Smith-Njigba" under a small face). Goes inside the block that sets
 *  its look and its width, which doesn't truncate. In the condensed caps its words stand apart (globals.css name-gap), measured so. */
export function FitName({ px, children }: { px: number; children: string }) {
  return (
    <FitLine two className="name-gap" sizes={[px, px - 1, px - 2].filter((s) => s >= 10)}>
      {children}
    </FitLine>
  );
}
