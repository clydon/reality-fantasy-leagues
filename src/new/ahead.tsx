"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { away } from "./kept-app/away";
import { partsFrom } from "./later";

// A page fetched before it's asked for (docs/PLAN-speed.md step 7). Next fetches every link that comes into view, but these pages are
// made as they're asked for, so what it brings is only their outline: the tap asked the server again anyway, and a sport's Games tab
// had asked for twenty of them for nobody. Now a link fetches nothing until a finger goes down on it, and then the whole page: it's
// on its way for the tenth of a second a tap takes. (Production only, as Next's own is.)
//
// What's fetched is the page's frame, never anyone's data (each page.tsx hands its screen the ids in its address), so one fetched
// ahead can't be out of date. Next keeps it five minutes: a tab gone back to in that time opens with nothing asked.

const ON = process.env.NODE_ENV === "production";
type Router = ReturnType<typeof useRouter>;

/** A finger that's scrolling has moved by now, and the browser has taken it (pointercancel). Frames, not a timer: Chrome holds timers
 *  back for the first tenth of a second of a touch, which is the time there is to win. */
const SETTLED_FRAMES = 2;

/** What a link does as a finger goes down on it. */
export function useTouchAhead(href: unknown) {
  const router = useRouter();
  const frame = useRef(0);
  const stop = () => cancelAnimationFrame(frame.current);
  return {
    down(e: PointerEvent) {
      stop();
      if (!ON || typeof href !== "string" || !href.startsWith("/") || e.button !== 0) return;
      let left = SETTLED_FRAMES;
      const next = () => (left-- ? (frame.current = requestAnimationFrame(next)) : fetchPage(router, href));
      next();
    },
    cancel: stop,
  };
}

/** The whole of a page, now. */
export function fetchPage(router: Router, href: string) {
  if (!ON || away().app) return;
  know(href);
  router.prefetch(href, { kind: "full" });
}

/** Pages with code of their own that most people open next: a show's (its screens aren't sent with Home) and a game's. Once one of each has been
 *  here since the app opened its code is on the phone, and the next one opens in a single ask. */
const KINDS = [
  { at: /^\/show\/[^/]+(\/(tonight|episodes|games|cast|chat))?([?#]|$)/, link: 'a[href^="/show/"]:not([href*="/game/"])', known: false },
  { at: /^\/show\/[^/]+\/game\//, link: 'a[href^="/show/"][href*="/game/"]', known: false },
];
const know = (href: string) => KINDS.forEach((k) => (k.known ||= k.at.test(href)));
const QUIET_MS = 2000;

/** The parts of the app that come by themselves (later.tsx), the likeliest to be opened from a page first; the rest after, as they come. */
const FIRST: [RegExp, string[]][] = [
  [/^\/show\/[^/]+(\/tonight)?$/, ["watch-along", "start"]],
  [/^\/league\//, ["sport-live", "start"]],
  [/./, ["start"]],
];
export const firstOn = (pathname: string): string[] => FIRST.find(([at]) => at.test(pathname))![1];
/** Between one and the next, still quiet. */
const NEXT_MS = 400;
/** The phone's been told to spare its data: nothing comes till it's opened. */
const sparing = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** Once the phone's been quiet a couple of seconds: on a page with shows or games to open, one show's page and one game's are fetched, whichever
 *  (the first a person opens then costs no more than the next; once a visit); then the parts that weren't sent with the page. One at a time. */
export function QuietAhead() {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  useEffect(() => {
    know(pathname);
    // (The kept app has every page's code already, and nowhere to fetch another from.)
    if (!ON || away().app) return;
    let quietFrom = performance.now();
    const busy = () => (quietFrom = performance.now());
    const soon = () => (quietFrom = performance.now() - QUIET_MS + NEXT_MS);
    const asked = new Set<string>();
    let coming = false;
    const t = setInterval(() => {
      if (coming) return;
      const part = sparing() ? undefined : partsFrom(firstOn(pathname)).find((p) => !p.here() && !asked.has(p.key));
      const pages = sparing() ? [] : KINDS.filter((k) => !k.known);
      if (!pages.length && !part) return clearInterval(t);
      if (qc.isFetching() || document.visibilityState === "hidden" || document.readyState !== "complete") return void busy();
      if (performance.now() - quietFrom < QUIET_MS) return;
      const href = pages.map((k) => [...document.querySelectorAll(k.link)].map((x) => x.getAttribute("href")!).find((x) => k.at.test(x))).find(Boolean);
      if (href) {
        fetchPage(router, href);
        soon();
      } else if (part) {
        asked.add(part.key);
        coming = true;
        void part.bring().then(() => ((coming = false), soon()));
      }
    }, 250);
    const moves = ["pointerdown", "scroll", "keydown"] as const;
    moves.forEach((m) => window.addEventListener(m, busy, { passive: true, capture: true }));
    return () => {
      clearInterval(t);
      moves.forEach((m) => window.removeEventListener(m, busy, { capture: true }));
    };
  }, [pathname, qc, router]);
  return null;
}
