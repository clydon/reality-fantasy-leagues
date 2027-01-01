"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Often } from "@/lib/sports/ask-pace";

// The mid-game calls' switches, kept on this phone: how often you're asked, the points on them (docs/design-round/calls-points.md), and
// whether you've ever answered one.

const KEY = "gys-call-prompts";
const POINTS_KEY = "gys-call-points";
/** Set once you've answered one on this phone: until then a game's first two say what they are. */
const KNOWN = "gys-call-known";
export const known = () => {
  try {
    return localStorage.getItem(KNOWN) === "1";
  } catch {
    return false;
  }
};
const listeners = new Set<() => void>();
const isOn = (key: string) => {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return true;
  }
};
const heard = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
/** One of them: on unless you've turned it off on this phone. */
function useSwitch(key: string): [boolean, () => void] {
  const on = useSyncExternalStore(heard, () => isOn(key), () => true);
  const toggle = useCallback(() => {
    try {
      if (isOn(key)) localStorage.setItem(key, "off");
      else localStorage.removeItem(key);
    } catch {
      // A private window: it stays on.
    }
    listeners.forEach((l) => l());
  }, [key]);
  return [on, toggle];
}

/** How often you're asked (the questions' spec, "Fewer, for yourself"): in a room, alone and on a game with your couch alike. "off" is what it said when there were two ways. */
const oftenNow = (): Often => {
  try {
    const was = localStorage.getItem(KEY);
    return was === "off" ? "none" : was === "big" ? "big" : "all";
  } catch {
    return "all";
  }
};
export function setOften(x: Often) {
  try {
    if (x === "all") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, x === "none" ? "off" : x);
  } catch {
    // A private window: it stays as it was.
  }
  listeners.forEach((l) => l());
}
export const useOften = (): Often => useSyncExternalStore(heard, oftenNow, () => "all");
/** Said on this phone tonight already, whatever's asked after: the offer to be asked less is made once a game. */
const OFFERED = "gys-call-fewer";
export function offeredFewer(event: string): boolean {
  try {
    return localStorage.getItem(OFFERED) === event;
  } catch {
    return false;
  }
}
export function nowOffered(event: string) {
  try {
    localStorage.setItem(OFFERED, event);
  } catch {
    // A private window: it's offered again.
  }
}
export const usePointsSwitch = () => useSwitch(POINTS_KEY);
/** You've answered one. */
export function nowKnown() {
  try {
    localStorage.setItem(KNOWN, "1");
  } catch {
    // A private window: said again next time.
  }
}
