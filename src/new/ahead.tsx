"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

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
  if (!ON) return;
  if (GAME.test(href)) gameKnown = true;
  router.prefetch(href, { kind: "full" });
}

const GAME = /^\/show\/[^/]+\/game\//;
const QUIET_MS = 2000;
/** One game's page has been here since the app opened: its code is on the phone, and the next one opens in a single ask. */
let gameKnown = false;

/** Once the phone's been quiet a couple of seconds on a page with games to open, one game's page is fetched, whichever: the first a
 *  person opens then costs no more than the next. Once a visit. */
export function QuietAhead() {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  useEffect(() => {
    if (GAME.test(pathname)) gameKnown = true;
    if (!ON || gameKnown) return;
    let quietFrom = performance.now();
    const busy = () => (quietFrom = performance.now());
    const t = setInterval(() => {
      if (gameKnown) return clearInterval(t);
      if (qc.isFetching() || document.visibilityState === "hidden") return void busy();
      if (performance.now() - quietFrom < QUIET_MS) return;
      const href = document.querySelector<HTMLAnchorElement>('a[href^="/show/"][href*="/game/"]')?.getAttribute("href");
      if (href) fetchPage(router, href);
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
