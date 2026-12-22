"use client";

import { useCallback, useSyncExternalStore } from "react";

// The mid-game calls' switches, kept on this phone: the calls themselves, the points on them (docs/design-round/calls-points.md), and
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

/** "Calls during the game", and "Points on calls". */
export const usePromptSwitch = () => useSwitch(KEY);
export const usePointsSwitch = () => useSwitch(POINTS_KEY);
/** You've answered one. */
export function nowKnown() {
  try {
    localStorage.setItem(KNOWN, "1");
  } catch {
    // A private window: said again next time.
  }
}
