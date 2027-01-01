"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";

// A phone turned on its side and back, or a window pulled wider: everything measured is measured again. Its height alone, as the keyboard comes and goes, is nothing to a line.
const measured = new Set<() => void>();
let wide = 0;
const turned = () => {
  if (window.innerWidth === wide) return;
  wide = window.innerWidth;
  measured.forEach((fit) => fit());
};
function onTurn(fit: () => void) {
  if (!measured.size) {
    wide = window.innerWidth;
    window.addEventListener("resize", turned);
  }
  measured.add(fit);
  return () => {
    measured.delete(fit);
    if (!measured.size) window.removeEventListener("resize", turned);
  };
}

/** One line of words that's never cut: the largest of `sizes` (px, largest first) that fits its box, measured; past the smallest it
 *  runs over its box rather than lose a letter or, with `two`, goes on two lines, broken at its space or its hyphen, at the largest
 *  size its longest word fits. For a name or a mark in a fixed small space (the watch along's cast rail). `two="first"`: it wraps at
 *  the full size, and only a word too long for the box steps it down (a name over a picture, as big as the others beside it).
 *  `least`: how much further than `sizes` one word too long for the box may go, before it runs over. `leading`: between its lines.
 *  `lines`: it steps down to stay in this many, where a size does it. `tall`: and to stay inside its box's own height (a box that has one). */
export function FitLine({ sizes, two = false, least, leading = 1.1, lines, tall = false, className = "", style, children }: { sizes: number[]; two?: boolean | "first"; least?: number; leading?: number; lines?: number; tall?: boolean; className?: string; style?: CSSProperties; children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = sizes.join(",");
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const all = key.split(",").map(Number);
    const low = all[all.length - 1];
    const further = [...all, ...Array.from({ length: Math.max(0, low - (least ?? low)) }, (_, i) => low - 1 - i)];
    const wraps = !!two && /[\s-]/.test(children);
    const fit = () => {
      for (const wrap of wraps ? (two === "first" ? [true] : [false, true]) : [false]) {
        // (Unset for one line, the class's own: a page of names that all fit is measured in one go, nothing written between.)
        el.style.whiteSpace = wrap ? "normal" : "";
        el.style.lineHeight = wrap ? String(leading) : "";
        const sizesHere = wrap === wraps ? further : all;
        // (First inside the lines or the height it's given; where no size is, the largest its longest word fits.)
        for (const held of wrap && (lines || tall) ? [true, false] : [false])
          for (const s of sizesHere) {
            el.style.fontSize = `${s}px`;
            if (el.offsetWidth <= box.clientWidth && (!held || el.offsetHeight <= (tall ? box.clientHeight : lines! * s * leading) + 1)) return;
          }
      }
    };
    fit();
    // The faces' own fonts can land after the first paint: measured again once they have.
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    // On a page that's still hidden (one kept from last time, before it's shown) nothing has a width, so anything fits: measured once it has.
    const shown = el.offsetWidth ? null : new ResizeObserver(() => el.offsetWidth && (shown?.disconnect(), fit()));
    shown?.observe(box);
    const off = onTurn(fit);
    return () => {
      on = false;
      off();
      shown?.disconnect();
    };
  }, [children, key, two, least, leading, lines, tall]);
  return (
    // (Whatever's around it may break a word anywhere, a sheet's head among them: here that would pass for fitting.)
    <span ref={ref} className={`inline-block whitespace-nowrap [overflow-wrap:normal] ${className}`} style={{ fontSize: sizes[0], ...style }}>
      {children}
    </span>
  );
}

/** One line said the fullest way that fits its box, measured: the first of these that does, else the last, a size down where even that doesn't. */
export function FitFirst({ children }: { children: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = children.join("\n");
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const all = key.split("\n");
    const fit = () => {
      el.style.fontSize = "";
      for (const words of all) {
        el.textContent = words;
        if (el.offsetWidth <= box.clientWidth) return;
      }
      for (let px = parseFloat(getComputedStyle(el).fontSize) - 1; px >= 11 && el.offsetWidth > box.clientWidth; px--) el.style.fontSize = `${px}px`;
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    const shown = el.offsetWidth ? null : new ResizeObserver(() => el.offsetWidth && (shown?.disconnect(), fit()));
    shown?.observe(box);
    const off = onTurn(fit);
    return () => {
      on = false;
      off();
      shown?.disconnect();
    };
  }, [key]);
  return (
    <span ref={ref} className="inline-block whitespace-nowrap">
      {children[0]}
    </span>
  );
}

/** What someone goes by where room is short (under their face, in a narrow column), never cut: `px` is its size there, which steps down a
 *  little, never under 10, then it takes two lines ("Johnny Bananas", "Smith-Njigba" under a small face). Goes inside the block that sets
 *  its look and its width, which doesn't truncate. In the condensed caps its words stand apart (globals.css name-gap), measured so.
 *  `least`: in a very narrow column, how far one long word may step down (FitLine's). */
export function FitName({ px, least, children }: { px: number; least?: number; children: string }) {
  return (
    <FitLine two least={least} className="name-gap" sizes={[px, px - 1, px - 2].filter((s) => s >= 10)}>
      {children}
    </FitLine>
  );
}
/** How wide a column under faces is for what these people go by, at the small type's least (10 px): two words take two lines, so the longest
 *  word of them decides; never under `least`. */
export const roomFor = (names: string[], least: number) => Math.max(least, Math.ceil(5.2 * Math.max(0, ...names.flatMap((n) => n.split(/[\s-]+/)).map((w) => w.length))) + 2);
