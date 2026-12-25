"use client";

import { useSyncExternalStore } from "react";
import { ALONE_HEADER } from "@/lib/alone-header";

// Just me (docs/design-round/one-room-shape.md): one game, or one episode, watched with the couch's switch off. They can't tell you're in it, by any
// screen, and what you say and answer in it is yours. Chosen at the door, or at the switch under who's here; the next one starts with the couch on again.
//
// Kept on this phone, by the game's id or the episode's, and read wherever something would tell the couch:
//   your phone saying where you are      sports/live-view.tsx: a watch along on no couch says nothing (data.ts useOnGame)
//   your place, kept with your account   sports/place.ts: the last word on the switch goes with it, and while that's off nobody's told you're on it, whichever
//                                        of your screens says so: a laptop left open on it with the couch hears, and is just you too (server/sports/watching.ts)
//   "I'm watching", and "I'm in"         data.ts useSetWatching: never made by opening it, and what was there is taken back (useCouchSwitch)
//   an episode's watch along             show/watch-along.tsx: open on no couch
//   what you type, and what you answer   sports/alone.ts: on this phone alone; an episode's are yours on no couch, as one watched privately has them
//   a Reddit thread you add              data.ts useRedditAdded: yours, not the couch's
// And what would tell a site admin, who may be on the couch too: the page every request comes from (below; server/visits.ts).
// scripts/dev-test/check-just-me.js opens each of them again, one at a time, and has to notice.

const PREFIX = "gys-just-me:";
/** Nobody comes back to one after this. */
const KEEP_MS = 30 * 86_400_000;

const listeners = new Set<() => void>();
/** The last word on each: when it was said; less than nothing where that was the couch on again. */
let kept: Map<string, number> | null = null;

function all(): Map<string, number> {
  if (kept) return kept;
  const out = new Map<string, number>();
  try {
    for (const k of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "")) {
      if (!k.startsWith(PREFIX)) continue;
      const word = Number(localStorage.getItem(k));
      if (Date.now() - Math.abs(word) < KEEP_MS) out.set(k.slice(PREFIX.length), word);
      else localStorage.removeItem(k);
    }
  } catch {
    // Storage off: it holds for as long as the page is open.
  }
  return (kept = out);
}

/** An episode's, beside a game's own id. */
export const episodeOf = (seasonId: string, n: number) => `${seasonId}:${n}`;

/** Whether this game, or this episode, is just you. */
export const isJustMe = (of: string): boolean => typeof window !== "undefined" && (all().get(of) ?? 0) > 0;
/** The last word on it here, for your account (sports/place.ts): undefined where it was never turned. */
export const lastWord = (of: string): number | undefined => (typeof window === "undefined" ? undefined : all().get(of));

function say(of: string, word: number) {
  kept = new Map(all()).set(of, word);
  try {
    localStorage.setItem(PREFIX + of, String(word));
  } catch {
    // As above.
  }
  listeners.forEach((l) => l());
  unsaid();
}

export function setJustMe(of: string, on: boolean) {
  if (isJustMe(of) === on) return;
  const now = Math.max(Date.now(), Math.abs(lastWord(of) ?? 0) + 1);
  say(of, on ? now : -now);
}

/** Your account's word on it, from whichever screen of yours said it: the last one holds. */
export function hearWord(of: string, word: number) {
  if (Math.abs(word) > Math.abs(lastWord(of) ?? 0)) say(of, word);
}

function subscribe(l: () => void) {
  // Another tab of the app turned it.
  const elsewhere = (e: StorageEvent) => {
    if (e.key !== null && !e.key.startsWith(PREFIX)) return;
    kept = null;
    l();
  };
  listeners.add(l);
  window.addEventListener("storage", elsewhere);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", elsewhere);
  };
}

// ---- the site's own list of who's been here (the desk's People) ----

/** What you're on by yourself, by the page's address: a game (its page, or its watch along over any page), or an episode's watch along. A night planned with the
 *  couch is with them. */
export function aloneAt(href: string): "game" | "episode" | null {
  const u = new URL(href, "http://x");
  const [q, p] = [u.searchParams, u.pathname.split("/").filter(Boolean)];
  const game = q.get("page") === "live" ? q.get("event") : p[0] === "league" && p[3] === "game" ? decodeURIComponent(p[4] ?? "") : null;
  if (game) return isJustMe(game) ? "game" : null;
  return p[0] === "show" && q.get("page") === "watch" && !q.get("plan") && isJustMe(episodeOf(p[1] ?? "", Number(q.get("ep")))) ? "episode" : null;
}

const REFERRER = "strict-origin-when-cross-origin";
/** What a picture's request says of the page it's on: while it's just you, the site and no more. (A fetch says it in its own words, below.) */
function unsaid(): "game" | "episode" | null {
  if (typeof document === "undefined") return null;
  const alone = aloneAt(window.location.href);
  let m = document.querySelector<HTMLMetaElement>("meta[data-alone]");
  if (!m && !alone) return null;
  if (!m) {
    m = document.createElement("meta");
    m.name = "referrer";
    m.dataset.alone = "";
    m.content = "origin";
    document.head.append(m);
  }
  const says = alone ? "origin" : REFERRER;
  if (m.content !== says) m.content = says;
  return alone;
}

// Installed once, as read-only.tsx's and kept-reads.tsx's are: before the first read of a page opened on it.
if (typeof document !== "undefined" && !(window as { __gysAlone?: boolean }).__gysAlone) {
  (window as { __gysAlone?: boolean }).__gysAlone = true;
  const base = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const alone = unsaid();
    if (!alone) return base(input, init);
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) return base(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(ALONE_HEADER, alone);
    return base(input, { ...init, headers });
  };
  unsaid();
}

export const useJustMe = (of: string | null): boolean => useSyncExternalStore(subscribe, () => !!of && isJustMe(of), () => false);
