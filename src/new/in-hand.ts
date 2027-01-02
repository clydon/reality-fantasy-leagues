"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { IN_HAND_KEY as KEY, pathToRemember } from "@/lib/resume-page";

// What was in your hands in a watch along: a line half typed, how far back you'd read (BACKLOG 955). Kept on this phone as it changes,
// so when the phone closes the app in the middle and it's opened again on it (last-page.tsx, lib/resume-page.ts), or the page is loaded again, it's as it was.
// Only what's this phone's own: nothing here says how a game or an episode stands. A page you leave takes it with it (its x, Back, another page), and so does
// signing out; one the phone closed never left, so it's still there.

/** Longer ago than this, it's another night's. */
const FOR_MS = 12 * 3_600_000;
type Hand = { path: string; at: number; v: Record<string, unknown> };

/** This page's, once it has been read; undefined till then. */
let hand: Hand | undefined;

function mine(): Hand {
  if (hand) return hand;
  const path = pathToRemember(window.location.pathname, window.location.search) ?? "";
  let was: Hand | null = null;
  try {
    was = JSON.parse(localStorage.getItem(KEY) ?? "null") as Hand | null;
  } catch {
    // Storage off: it lasts the visit.
  }
  return (hand = was && was.path === path && typeof was.at === "number" && Date.now() - was.at < FOR_MS && was.v ? was : { path, at: Date.now(), v: {} });
}

function put(name: string, value: unknown) {
  const h = mine();
  const none = value == null || value === "" || value === false;
  if (none ? !(name in h.v) : h.v[name] === value) return;
  if (none) delete h.v[name];
  else h.v[name] = value;
  h.at = Date.now();
  try {
    if (Object.keys(h.v).length) localStorage.setItem(KEY, JSON.stringify(h));
    else localStorage.removeItem(KEY);
  } catch {
    // Full or off: it lasts the visit.
  }
}

/** The watch along itself, mounted: what's in hand is its for as long as it's up, and goes when it's left. */
export function useHand() {
  useLayoutEffect(() => {
    mine();
    return () => {
      hand = undefined;
      try {
        localStorage.removeItem(KEY);
      } catch {
        // Nothing kept to take away.
      }
    };
  }, []);
}

/** One thing in hand, as a state of the page's: `first` unless it was left with something else in it. `is`: what may be put back (a shape an older page left
 *  isn't). Nothing, an empty line or a no isn't kept. */
export function useInHand<T>(name: string, first: T, is: (x: unknown) => boolean) {
  const [v, set] = useState<T>(() => {
    const was = mine().v[name];
    return was !== undefined && is(was) ? (was as T) : first;
  });
  useEffect(() => put(name, v), [name, v]);
  return [v, set] as const;
}

/** What was left under a name, without holding it as a state (how far back you'd read), and keeping it. */
export const inHand = { read: <T>(name: string, is: (x: unknown) => boolean): T | null => ((was) => (was !== undefined && is(was) ? (was as T) : null))(mine().v[name]), put };

/** As far down as it was: once what's there is drawn that long, held a moment while the rest of it comes in; after four seconds as far as it goes. Never against
 *  a thumb. `room`: the space a look keeps under its last card, so a short one still reaches its top (live-view.tsx): it may have been standing on it, so it's
 *  given what it takes, once what's drawn has settled. Answers with its stop. */
export function downAgain(of: () => Element | null, to: (el: Element) => number, room?: () => HTMLElement | null): () => void {
  const from = Date.now();
  let [goes, since] = [-1, 0];
  const t = window.setInterval(() => {
    const [el, space, now] = [of(), room?.() ?? null, Date.now()];
    if (!el) return now - from > 4000 ? stop() : undefined;
    const y = to(el);
    // How far down it goes by what's drawn alone, and since when that's been so.
    const far = el.scrollHeight - el.clientHeight - (space?.offsetHeight ?? 0);
    if (far !== goes) [goes, since] = [far, now];
    const late = now - from > 4000;
    if (space && now - since > 250) space.style.height = `${Math.max(0, y - far)}px`;
    if ((el.scrollHeight - el.clientHeight >= y || late) && Math.abs(el.scrollTop - y) > 1) el.scrollTo({ top: y, behavior: "instant" });
    if (late || (far >= y && now - since > 600)) stop();
  }, 50);
  const stop = () => {
    window.clearInterval(t);
    for (const e of ["touchstart", "wheel", "keydown"]) window.removeEventListener(e, stop);
  };
  for (const e of ["touchstart", "wheel", "keydown"]) window.addEventListener(e, stop, { passive: true });
  return stop;
}
