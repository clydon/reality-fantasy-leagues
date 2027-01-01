"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { Check, Info } from "lucide-react";
import { useSay } from "../show/say";
import { useWakeLock } from "./keep-awake";

// (Over a page that goes on at a tap anywhere, `data-taps-through`, the plate lets the tap by and only Undo takes one: new.css.)
// The toast (the mock's .toast): a caption plate (the lifted studio surface) that rises in from the bottom, a lower third, with a teal check tag,
// says what just happened, and goes after a few seconds. It sits just above whatever holds the bottom of the screen (a tab bar,
// the live view's controls, a page's save bar: its floor), so it never covers the top bar's back, X or clock (the user's pick,
// 2026-11-29, BACKLOG 284: at the top it hid the live view's X for the ten seconds someone who mis-tapped wanted out). An action can carry Undo (guards by blast radius, tier 1: instant,
// with Undo). One at a time: a new toast replaces the last. One that isn't a confirmation (why something can't be done,
// or what went wrong) is quiet: `toast.quiet`, the quiet tag with no tick, up a little longer to read.

interface Toast {
  id: number;
  text: string;
  undo?: () => void;
  /** The end button's word when it isn't Undo ("See it": Start a game's AI wait, ready while you were elsewhere). */
  label?: string;
  quiet?: boolean;
  /** Something on its way (a game starting): a spinner, up until what it was waiting for replaces it. */
  working?: boolean;
}

const useToasts = create<{ current: Toast | null; shown: boolean; lift: number }>(() => ({ current: null, shown: false, lift: 0 }));
let seq = 0;
/** When the toast on screen rose: its Undo takes no tap for its first half second (it can rise right where the button just
 *  tapped was, and a double tap would take the change straight back: Check the results' Correct, 2026-12-14). */
let roseAt = 0;
const UNDO_GUARD_MS = 500;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
/** While its button has focus (a keyboard or a screen reader reached it), the toast stays; it goes a moment after focus leaves. */
const HELD_MS = 2000;

/** How long a quiet toast is up. */
export const QUIET_MS = 4000;

/** `ms`: how long it's up when it isn't the usual (Start it's Undo holds 10 seconds, as long as the couch's push waits). */
export function toast(text: string, opts: { undo?: () => void; label?: string; quiet?: boolean; ms?: number } = {}) {
  clearTimeout(hideTimer);
  // Its floor, read as it rises: above whatever holds the bottom of the screen now (floorOf).
  roseAt = Date.now();
  useToasts.setState({ current: { id: ++seq, text, undo: opts.undo, label: opts.label, quiet: opts.quiet }, shown: true, lift: floorOf() });
  hideTimer = setTimeout(dismiss, opts.ms ?? (opts.undo ? 5000 : opts.quiet ? QUIET_MS : 2600));
}

/** Why something can't be done, or what went wrong: no tick. */
toast.quiet = (text: string) => toast(text, { quiet: true });

/** Something on its way (the user, 2026-12-03, of a start that took 20 seconds with nothing on screen: "For all I know it stalled and
 *  had a js error"): a spinner in the tag, up until the next toast says how it went (a minute at most, should nothing come). */
toast.working = (text: string) => {
  clearTimeout(hideTimer);
  useToasts.setState({ current: { id: ++seq, text, working: true }, shown: true, lift: floorOf() });
  hideTimer = setTimeout(dismiss, 60_000);
};

function dismiss() {
  useToasts.setState({ shown: false });
}

/** Put away whatever's showing (a fold opening where the toast sits: the matchup screen's More ways to play). */
toast.dismiss = dismiss;

/** Mounted once, in the new design's layout. */
export function ToastHost() {
  const { current, shown, lift } = useToasts();
  // (On an award show's pages, ours and the server's alike: "The show", never "Episode 1".)
  const say = useSay();
  // A working toast ("Starting your game…") is a wait too: the screen stays on while it's up (keep-awake.ts).
  useWakeLock(shown && !!current?.working);
  useEffect(() => () => clearTimeout(hideTimer), []);
  // Its floor, kept as it changes while it's up: a toast said as a view changes was read against the view going (2026-12-03, round 19:
  // Make a game's "Made · Undo" stayed where Start it had been, over the call's Punt and Turnover, its Undo on Turnover for 10 s).
  useEffect(() => {
    if (!shown) return;
    const t = setInterval(() => {
      const now = floorOf();
      if (now !== useToasts.getState().lift) useToasts.setState({ lift: now });
    }, 250);
    return () => clearInterval(t);
  }, [shown]);
  return (
    <div
      role="status"
      aria-live="polite"
      className="nd-fixed-x pointer-events-none fixed bottom-0 z-[90] flex justify-center px-4"
      style={{ paddingBottom: lift ? `${lift + 10}px` : "calc(14px + env(safe-area-inset-bottom, 0px))" }}
    >
      <div
        data-toast={current?.working ? "working" : current?.quiet ? "quiet" : "done"}
        className={`pointer-events-auto flex w-full max-w-[430px] items-stretch overflow-hidden rounded-[3px] bg-plate text-plate-foreground shadow-[0_12px_30px_rgba(0,0,0,.45)] transition-[transform,opacity,visibility] duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${
          // Hidden once it's gone down, or its shadow shows at the bottom of the screen (step 15 part 4). It fades as it goes: over a
          // floor high up the screen (a recap's title) it came to rest on the words a moment before it was gone.
          shown && current ? "visible translate-y-0 opacity-100" : "invisible translate-y-[160%] opacity-0"
        }`}
      >
        <span
          className={`tag-cut grid place-items-center pl-2.5 pr-4 [--tag-slant:10px] ${current?.quiet || current?.working ? "bg-quiet-tag text-quiet-tag-foreground" : "bg-good text-good-foreground"}`}
        >
          {current?.working ? (
            <span className="size-[18px] animate-spin rounded-full border-[2.5px] border-current border-t-transparent motion-reduce:animate-none" aria-hidden />
          ) : current?.quiet ? (
            <Info className="size-[18px]" strokeWidth={2.6} aria-hidden />
          ) : (
            <Check className="size-[18px]" strokeWidth={3} aria-hidden />
          )}
        </span>
        <span className="tag-tuck flex flex-1 items-center justify-between gap-2 py-3 pl-[18px] pr-3 text-sm font-semibold [--tag-slant:10px]">
          {current && say.as(current.text)}
          {current?.undo && (
            <button
              type="button"
              className="pointer-events-auto relative h-7 shrink-0 rounded-[3px] bg-plate-foreground/[.14] px-2.5 text-detail font-extrabold text-plate-foreground before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plate-foreground"
              // Held while focused (piece 6's critique: it left under a screen reader reaching it), then gone a moment after.
              onFocus={() => clearTimeout(hideTimer)}
              onBlur={() => {
                clearTimeout(hideTimer);
                if (useToasts.getState().current?.id === current.id) hideTimer = setTimeout(dismiss, HELD_MS);
              }}
              onClick={() => {
                if (Date.now() - roseAt < UNDO_GUARD_MS) return;
                current.undo?.();
                dismiss();
              }}
            >
              {current.label ?? "Undo"}
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

/** How far up from the screen's bottom edge the toast's floor is: the highest top of what's fixed along the bottom (marked
 *  `data-toast-floor`, or any fixed bar there under half the screen's height, outside a sheet); 0 with nothing there. `skip`: the
 *  one asking where its own floor is (the watch along's return bar, watch-return.tsx). */
export function floorOf(skip?: Element | null): number {
  if (typeof window === "undefined") return 0;
  const h = window.innerHeight;
  let top = h;
  // A marked floor counts anywhere in the screen's lower half (the live view's result bar sits just above its controls); any
  // other fixed bar only along the bottom edge.
  const consider = (el: Element, marked = false) => {
    if (el === skip) return;
    const r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0 || r.top >= h) return;
    if (marked ? r.top < h / 2 : r.bottom < h - 2) return;
    top = Math.min(top, r.top);
  };
  for (const el of document.querySelectorAll("[data-toast-floor]")) consider(el, true);
  for (const el of document.querySelectorAll(".nd-fixed-x")) {
    if (el.closest("[role=dialog], [role=status]")) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (cs.position === "fixed" && cs.visibility !== "hidden" && r.height < h / 2) consider(el);
  }
  return Math.max(0, Math.round(h - top));
}
