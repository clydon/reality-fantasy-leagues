"use client";

// The episodes either side of the one a show's Episodes tab is on (docs/PLAN-episodes-tab.md, "The swipe"; ui/swipe-pages.tsx turns them): drawn
// before a thumb gets there, so one comes in whole, and never under a thumb, since drawing one takes a slow phone a quarter of a second. What
// they need is asked for once the page is quiet: one episode's, for someone who's only looking; once they've swiped, two at a time the way
// they're going. The season's own reads have every seen episode in them already. One that hasn't been seen is asked nothing about, here or
// anywhere: its page is what the tab knows without it.
import { createContext, startTransition, useContext, useEffect, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { hasEpisode, readBeside } from "../../data";
import { drawnIn, heading, movedTo, nextUp, opened, toAsk, undrawn } from "../../ui/page-turn";
import type { Over, PagesHandle } from "../../ui/swipe-pages";
import { whenQuiet } from "./ahead";
import { useSay } from "../say";

// ---------- the phone's quiet moments ----------

// Whether a finger is on the screen, and when the page last moved under one.
let finger = false;
let scrolledAt = -Infinity;
if (typeof window !== "undefined") {
  for (const t of ["touchstart", "touchend", "touchcancel"] as const) window.addEventListener(t, (e) => void (finger = e.touches.length > 0), { capture: true, passive: true });
  window.addEventListener("scroll", () => void (scrolledAt = performance.now()), { passive: true });
}
/** `run` when the phone has nothing to do, no finger is on it and nothing is moving (`anyway`: whatever's happening). Returns how to call it off. */
function whenStill(run: () => void, after: number, anyway = false): () => void {
  let timer = 0;
  let idle = 0;
  const wait = (ms: number) => {
    timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(look, { timeout: 1000 });
      else look();
    }, ms);
  };
  const look = () => (anyway || (!finger && performance.now() - scrolledAt > 100 && !document.hidden) ? run() : wait(100));
  wait(after);
  return () => {
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
}

const onMotion = (f: () => void) => {
  const q = matchMedia("(prefers-reduced-motion: reduce)");
  q.addEventListener("change", f);
  return () => q.removeEventListener("change", f);
};
let alone: boolean | null = null;
const slidesNow = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && !(alone ??= document.cookie.includes("gys_beside=off"));
/** Whether episodes are drawn beside this one, to slide in: not with less motion asked for; nor in a check that wants a page to itself
 *  (scripts/dev-test/browser.js `beside`). */
export const useSlides = () => useSyncExternalStore(onMotion, slidesNow, () => false);

export function useBeside(o: { seasonId: string; couchId: string | null; n: number; last: number; mark: number; seen: (k: number) => boolean; /** The season's results are in. */ record: boolean; /** The page is there to see. */ on: boolean; /** With what was said on it (not a read-only look). */ talk: boolean }) {
  const { seasonId, couchId, n, last, on, talk } = o;
  const client = useQueryClient();
  const slides = useSlides();
  const [b, set] = useState(() => opened(n));
  if (b.n !== n) set(movedTo(b, n));
  const [, arrived] = useReducer((x: number) => x + 1, 0);
  // On your last one, the one before it; reading from an older one, the one after.
  const first = n >= o.mark ? -1 : 1;
  const there = (k: number) => k >= 1 && k <= last;
  const inHand = (k: number) => !o.seen(k) || (o.record && hasEpisode(client, seasonId, couchId, k, talk));
  const up = on && slides ? nextUp(b, first, (k) => there(k) && inHand(k)) : null;
  const ask = on ? toAsk(b, first, (k) => there(k) && !inHand(k)).join() : "";
  const [k, whole, wanted, going] = [up?.k ?? 0, !!up?.whole, b.want !== null, b.way !== 0];
  // One being drawn beside, a bit at a time between frames: a finger coming down calls it off, or it would be put on the page under it.
  const drawing = useRef<{ k: number; whole: boolean } | null>(null);
  const [again, redo] = useReducer((x: number) => x + 1, 0);
  useLayoutEffect(() => {
    drawing.current = null;
  }, [b]);
  useEffect(() => {
    const down = () => {
      const d = drawing.current;
      if (!d) return;
      drawing.current = null;
      set((x) => undrawn(x, d.k, d.whole));
      redo();
    };
    window.addEventListener("touchstart", down, { capture: true, passive: true });
    return () => window.removeEventListener("touchstart", down, { capture: true });
  }, []);
  useEffect(() => {
    if (!k) return;
    const draw = () => {
      drawing.current = wanted || k === n ? null : { k, whole };
      startTransition(() => set((x) => (x.n === n ? drawnIn(x, k, whole) : x)));
    };
    // One a thumb is waiting for is drawn now, and the rest of the page you're on whatever's happening; anything else, once the page has settled.
    if (wanted) return draw();
    return whenStill(draw, going ? 0 : 700, k === n);
  }, [k, whole, wanted, going, n, again]);
  useEffect(() => {
    if (!ask) return;
    const read = () => void Promise.all(ask.split(",").map((x) => readBeside(client, seasonId, couchId, Number(x), talk))).then(arrived);
    if (wanted) return read();
    return whenQuiet(client, read, going ? 50 : 1000);
  }, [ask, wanted, going, client, seasonId, couchId, talk]);
  return {
    slides,
    drawn: (x: number) => slides && b.drawn.includes(x),
    whole: (x: number) => b.whole.includes(x),
    want: (x: number) => set((s) => (s.n === n ? { ...s, want: x } : s)),
    toward: (x: number) => startTransition(() => set((s) => (s.n === n ? heading(s, x) : s))),
    /** You've turned to it yourself. */
    turned: (x: number) => set((s) => (s.n === n && s.to !== x ? { ...s, to: x } : s)),
  };
}

const Whole = createContext(true);
export const WholePage = Whole.Provider;
/** What's under a page's first screen: a moment after it, where the page was drawn beside another. */
export const UnderTheFold = ({ children }: { children: ReactNode }) => (useContext(Whole) ? children : null);

// ---------- turning ----------

/** The header and the pages, which are drawn apart (the show's frame, the tab), for each other as an episode turns. */
export const overPages: RefObject<Over | null> = { current: null };
export const turning: RefObject<PagesHandle | null> = { current: null };

/** At the foot of an episode, the ones either side by name: the way on for someone who'd never think to swipe, and how anyone knows there's more. */
export function Neighbours({ n, last }: { n: number; last: number }) {
  const say = useSay();
  if (last < 2) return null;
  const cell = (to: number, ahead: boolean) =>
    to >= 1 && to <= last ? (
      <button type="button" data-beside-ep={to} onClick={() => turning.current?.go(to - 1)} className={`nd-press type-row flex min-h-14 items-center gap-2 rounded-[4px] bg-card px-3.5 ${ahead ? "justify-end" : ""}`}>
        {!ahead && <ChevronLeft className="size-5 flex-none text-muted-foreground" aria-hidden />}
        {say.ep(to)}
        {ahead && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
      </button>
    ) : (
      <span />
    );
  return (
    <nav aria-label="Other episodes" data-neighbours className="mx-4 mt-3 grid grid-cols-2 gap-2">
      {cell(n - 1, false)}
      {cell(n + 1, true)}
    </nav>
  );
}
