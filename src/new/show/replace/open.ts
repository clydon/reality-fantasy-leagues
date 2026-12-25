"use client";

import { useSyncExternalStore } from "react";

// Opening the pick over whatever screen you're on (replace/host.tsx draws it): a game's button, its team, a line of news, Replacements' Pick for Rose. No
// component in here, so anything can open it, and the tests can load what does.

export interface PickAsk {
  leagueId: string;
  /** A friend's, for whoever runs the game. */
  player?: string;
  name?: string;
  /** Somebody of yours still in, to swap; true: which of them comes first. */
  swap?: string | true;
}

// (Closed, what was asked for stays, so the sheet still has its faces as it slides away.)
type Asked = { ask: PickAsk | null; open: boolean };
const NONE: Asked = { ask: null, open: false };
let asked = NONE;
const listeners = new Set<() => void>();
const set = (a: Asked) => {
  asked = a;
  listeners.forEach((f) => f());
};

export const openPick = (ask: PickAsk) => set({ ask, open: true });
export const closePick = () => set({ ...asked, open: false });
export function usePickAsk(): Asked {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => asked,
    () => NONE
  );
}
