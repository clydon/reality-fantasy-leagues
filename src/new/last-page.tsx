"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useMe } from "@/new/session";
import { RESUME_DOWN_KEY, RESUME_KEY, isWatchPage, pathToRemember, type ResumePage } from "@/lib/resume-page";

// Remembers each signed-in page as you arrive on it, and stamps it as just left when the app is hidden, so a relaunch
// within the window reopens it (lib/resume-page.ts has the why and the launch half). Mounted once, in the signed-in
// layout, inside a Suspense (useSearchParams). Not while acting as someone: that hour ends, and their page isn't yours.

/** The watch along that's up, while it's on for you (useWatching); null once it isn't, undefined till it has said. */
let watching: ResumePage["on"] | null | undefined;
/** Remembers the page as it is now (RememberPage's, while it's mounted). */
let keep = () => {};

function save(userId: string, path: string) {
  try {
    // Opened and closed again before it had heard how its game stands: what it last said holds.
    const was = watching === undefined ? (JSON.parse(localStorage.getItem(RESUME_KEY) ?? "null") as ResumePage | null) : null;
    const on = !isWatchPage(path) ? null : watching === undefined ? was?.path === path && was.on : watching;
    const y = isWatchPage(path) ? 0 : Math.round(window.scrollY);
    localStorage.setItem(RESUME_KEY, JSON.stringify({ userId, path, at: Date.now(), ...(y > 0 ? { y } : {}), ...(on ? { on } : {}) } satisfies ResumePage));
  } catch {
    /* not remembered: the next launch opens on Home */
  }
}

/** To the next five minutes: the page is remembered again as this moves, not each second. */
const STEP_MS = 5 * 60_000;
/** Said by a watch along while it's up: till when it's likely on, for you (null: it isn't, you've had its end; undefined: not known yet), and its name.
 *  A launch goes back to it till then. Said as soon as it's known, not only as the app is put away: a phone can close it with no word of that. */
export function useWatching(until: number | null | undefined, name: string) {
  const till = until == null ? until : Math.ceil(until / STEP_MS) * STEP_MS;
  useEffect(() => {
    watching = till == null ? till : { until: till, name };
    keep();
    return () => {
      watching = undefined;
    };
  }, [till, name]);
}

/** The watch along a launch went back to is drawn (or can say why not): the cover over it goes (lib/resume-page.ts). */
export function useUncover(drawn: boolean) {
  useLayoutEffect(() => {
    if (drawn) delete document.documentElement.dataset.reopening;
  }, [drawn]);
}

/** As far down the page a launch went back to as you were, once it's drawn that long: for a few seconds, and never against a thumb. */
function backDown(): () => void {
  let y = 0;
  try {
    y = Number(sessionStorage.getItem(RESUME_DOWN_KEY)) || 0;
    sessionStorage.removeItem(RESUME_DOWN_KEY);
  } catch {
    // Storage off: its top, as any page opens.
  }
  if (!y) return () => {};
  const from = Date.now();
  const t = setInterval(() => {
    const there = document.documentElement.scrollHeight - window.innerHeight >= y;
    if (there) window.scrollTo({ top: y, behavior: "instant" });
    if (there || Date.now() - from > 4000) stop();
  }, 50);
  const stop = () => {
    clearInterval(t);
    for (const e of ["touchstart", "wheel", "keydown"]) window.removeEventListener(e, stop);
  };
  for (const e of ["touchstart", "wheel", "keydown"]) window.addEventListener(e, stop, { passive: true });
  return stop;
}

export function RememberPage() {
  useEffect(backDown, []);
  const me = useMe();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const acting = me.impersonating;

  useEffect(() => {
    if (acting) return;
    const path = pathToRemember(pathname, search);
    if (path) save(me.id, path);
  }, [acting, me.id, pathname, search]);

  useEffect(() => {
    if (acting) return;
    const now = () => {
      const path = pathToRemember(window.location.pathname, window.location.search);
      if (path) save(me.id, path);
    };
    const onHide = () => document.visibilityState === "hidden" && now();
    keep = now;
    document.addEventListener("visibilitychange", onHide);
    return () => {
      keep = () => {};
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [acting, me.id]);

  return null;
}
