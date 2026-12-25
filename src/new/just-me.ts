"use client";

import { useSyncExternalStore } from "react";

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

export const useJustMe = (of: string | null): boolean => useSyncExternalStore(subscribe, () => !!of && isJustMe(of), () => false);
