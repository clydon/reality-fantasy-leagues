"use client";

import { useLayoutEffect, useState, type ReactNode, type RefObject } from "react";
import { clampSplit, type Stop } from "./live-chat";

// The shelf over a watch along's talk (the user, 2026-12-23: the tiles "need to be able to collapse when game tiles open and vise versa.
// Because I think the user will still want to see part of the chat"). Its doors are a row of chips (show/watch-overview.tsx GameChips): your
// games, Tonight, the cast. One thing's open on it at a time: a tap opens one and folds the other in the same movement, a tap on the open
// one closes the shelf, and what's folded says its news on its chip and never opens itself. A panel is as tall as what's in it up to
// PANEL_MOST, then it scrolls; the talk keeps the rest (scripts/dev-test/check-talk.js --only=room measures it with each one open).

/** A panel's most: half of an 844 phone, and about 40% of a 667 one, is still the talk's. */
const PANEL_MOST = "max-h-[166px] [@media(max-height:700px)]:max-h-[154px]";
/** One you tap in as you watch (a story's faces, story/count.tsx) has room for what there is to count, on two lines, then two rows of
 *  them and the top of the next (one, on a short phone). */
const PANEL_TALL = "max-h-[314px] [@media(max-height:700px)]:max-h-[250px]";

const read = (key: string | null) => {
  try {
    return key ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
};
const write = (key: string | null, v: string | null) => {
  try {
    if (!key) return;
    if (v == null) localStorage.removeItem(key);
    else localStorage.setItem(key, v);
  } catch {
    // A private window: it lasts the visit.
  }
};

/**
 * What's open on it. `season` (or a game's own key) keeps the last one on this phone; closing it lasts for this `night` alone. Then, with
 * what's there now (a sport knows only once its game's read), the shelf itself. `ids`: the
 * doors there are now, your games first. `ask`: the one with something to answer, which opens first if it's there when the shelf is
 * (`ready`); something to answer that comes later says so on its chip.
 */
export function useShelf(season: string, night: string) {
  const [last, fold] = [`gys-wa-lens:${season}`, `gys-wa-fold:${season}`];
  const [st, setSt] = useState<{ tapped: string | null; closed: boolean; asked: string | null | undefined; moved: boolean }>(() => ({ tapped: null, closed: read(fold) === night, asked: undefined, moved: false }));
  const [kept] = useState(() => read(last));
  // Calls and Bingo had chips of their own before Tonight held them.
  const was = kept === "calls" || kept === "bingo" ? "tonight" : kept;
  return ({ ids, ask, ready }: { ids: string[]; ask: string | null; ready: boolean }) => {
    if (ready && st.asked === undefined) setSt({ ...st, asked: ask });
    const at = [st.tapped, st.asked, was, ids[0]].find((x) => x && ids.includes(x)) ?? null;
    const close = () => {
      write(fold, night);
      setSt((x) => ({ ...x, tapped: at, closed: true, moved: true }));
    };
    const show = (id: string | null = at) => {
      write(fold, null);
      if (id) write(last, id);
      setSt((x) => ({ ...x, tapped: id, closed: false, moved: true }));
    };
    return { open: st.closed ? null : at, moved: st.moved, close, show };
  };
}

/** Each thing's panel, one open. One that's been open stays, folded and out of reach, so it opens as it was left. `moved`: somebody's
 *  tapped; what the screen comes with is there at once. */
export function ShelfPanels({ open, panels, moved, boxRef, tall }: { open: string | null; panels: Record<string, ReactNode>; moved: boolean; /** The one of them that's tapped in. */ tall?: string | null; boxRef?: RefObject<HTMLDivElement | null> }) {
  const [seen, setSeen] = useState<string[]>([]);
  if (open && !seen.includes(open)) setSeen([...seen, open]);
  return (
    <div ref={boxRef}>
      {[...seen, ...(open && !seen.includes(open) ? [open] : [])]
        .filter((id) => id in panels)
        .map((id) => (
          <div
            key={id}
            data-shelf-panel={id}
            data-open={open === id || undefined}
            inert={open !== id}
            className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${open === id ? `grid-rows-[1fr] ${moved ? "starting:grid-rows-[0fr]" : ""}` : "grid-rows-[0fr]"}`}
          >
            <div className="min-h-0 overflow-hidden">
              <div className={`${id === tall ? PANEL_TALL : PANEL_MOST} overflow-y-auto overscroll-y-contain border-t border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>{panels[id]}</div>
            </div>
          </div>
        ))}
    </div>
  );
}

/**
 * The top's size over the talk: its own height, whatever the shelf's doing (no measuring while it folds), or a share once somebody's
 * dragged it further open or a door's look has. What's under the shelf is hidden till then (UNDER).
 */
export function useShelfLayout({ top, pane, over, panel, stop, nonce, pad, on }: { top: RefObject<HTMLElement | null>; pane: RefObject<HTMLElement | null>; over: RefObject<HTMLElement | null>; panel: RefObject<HTMLElement | null>; stop: Stop; nonce: number; pad: number; on: boolean }) {
  useLayoutEffect(() => {
    const [t, c] = [top.current, pane.current];
    if (!on || !t || !c) return;
    const share = typeof stop === "number" ? stop : null;
    t.style.flex = share ? `${share} 1 0` : "0 0 auto";
    t.style.height = "";
    t.style.overflowY = share ? "auto" : "hidden";
    c.style.flex = share ? `${1 - share} 1 0` : "1 1 0";
    t.toggleAttribute("data-under", !!share);
    if (!share) t.scrollTop = 0;
  }, [on, stop, nonce, top, pane]);
  /** Where a drag let go settles: the shelf closed, the shelf open, or further open where it is. */
  const settle = (share: number, px: number): "closed" | "open" | number => {
    const whole = (over.current?.offsetHeight ?? 0) + pad;
    const panelH = panel.current?.offsetHeight ?? 0;
    const chips = whole - panelH;
    const open = panelH ? whole : chips + 120;
    if (px <= chips + (open - chips) / 2) return "closed";
    return px <= open + 24 ? "open" : clampSplit(share);
  };
  return settle;
}
/** On what's under the shelf in the top: there once the top's opened past it, or while the seam's dragged. */
export const UNDER = "hidden [[data-live-top][data-under]_&]:block [[data-live-top][data-dragged]_&]:block";
