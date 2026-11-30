"use client";

import { useSyncExternalStore } from "react";

// Where you left a game's watch along (BACKLOG 306, docs/design-round/watch-along-late-journey.md): written by the live view as you
// leave it (the page hidden or closed, and every 15 s while it's up), read by its Welcome back (back 15 minutes or more later with the
// clock running) and by every card and sheet, which say "You're at Q2 0:00" instead of the score while you're behind on your own
// clock. This phone's, kept 3 days (your place with your account is the next step: BACKLOG 306's backend).

export type Left = {
  /** When you left (or were last seen with it up), wall time. */
  wall: number;
  /** Your moment then (the last play you'd seen, live), or null before the game reached you. */
  moment: number | null;
  /** That moment as the game says it ("Q2 0:00", "Halftime"). */
  words: string | null;
  /** Live, or your own clock. */
  mode: "live" | "synced";
  /** Your clock was running (live always is). */
  running: boolean;
};

const PREFIX = "gys-sport-left:";
const KEEP_MS = 3 * 86_400_000;
const EMPTY: Record<string, Left> = {};
const listeners = new Set<() => void>();
let cache: Record<string, Left> | null = null;

function all(): Record<string, Left> {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  const out: Record<string, Left> = {};
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    for (const k of keys) {
      const v = JSON.parse(localStorage.getItem(k) ?? "null") as Left | null;
      if (v && typeof v.wall === "number" && Date.now() - v.wall < KEEP_MS) out[k.slice(PREFIX.length)] = v;
      else localStorage.removeItem(k);
    }
  } catch {
    /* storage off: nothing kept, nothing held for a place */
  }
  return (cache = out);
}

/** Where you left this game, if it's kept. */
export const readLeft = (event: string): Left | null => all()[event] ?? null;

/** Keep (or with null, forget) where you left a game. Screens hear of it only when what they'd say changes (not each 15 s). */
export function writeLeft(event: string, v: Left | null) {
  const was = all()[event] ?? null;
  try {
    if (v) localStorage.setItem(PREFIX + event, JSON.stringify(v));
    else localStorage.removeItem(PREFIX + event);
  } catch {
    /* storage off */
  }
  const said = (x: Left | null) => (x ? `${x.mode}|${x.words}|${x.running}` : "");
  if (said(was) === said(v)) {
    // Only the time moved: the same snapshot, updated in place (no screen redraws for it).
    if (v) all()[event] = v;
    return;
  }
  const next = { ...all() };
  if (v) next[event] = v;
  else delete next[event];
  cache = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Every place kept on this phone, by game. */
export function useLeftPlaces(): Record<string, Left> {
  return useSyncExternalStore(subscribe, all, () => EMPTY);
}
