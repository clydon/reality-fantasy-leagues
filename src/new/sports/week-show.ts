"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// Lane 6 part 7 (the part 6 check's P2 3): a week held for you at your own pace is shown from its matchup sheet as from the game's
// page, by the page's own Show (its asks first: your move, then "seen it all?"). The page registers how it shows a week; the sheet,
// drawn elsewhere, asks for it by the game's id. One Show, never a second reveal path.

export interface WeekShow {
  /** The week the page would show (its own pace's next). */
  episode: number;
  /** Ask, then show (the page's flow). */
  go: () => void;
  /** Your move for the week is still to make: the Show is the plain one, the move the yellow. */
  moveDue: boolean;
}

const shows = new Map<string, WeekShow>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** The game's page: how it shows a held week, while it's on screen. */
export function useRegisterWeekShow(leagueId: string | null, show: WeekShow | null) {
  // The page's latest `go` (it changes every render), called through one registered entry.
  const latest = useRef(show);
  useEffect(() => {
    latest.current = show;
  });
  const episode = show?.episode ?? null;
  const moveDue = !!show?.moveDue;
  useEffect(() => {
    if (!leagueId || episode === null) return;
    const entry: WeekShow = { episode, moveDue, go: () => latest.current?.go() };
    shows.set(leagueId, entry);
    emit();
    return () => {
      if (shows.get(leagueId) === entry) shows.delete(leagueId);
      emit();
    };
  }, [leagueId, episode, moveDue]);
}

/** The matchup sheet: the page's Show for this game's week `n`, or null (no page, or another week). */
export function useWeekShow(leagueId: string | null, n: number): WeekShow | null {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (leagueId ? (shows.get(leagueId) ?? null) : null),
    () => null
  );
  return s && s.episode === n ? s : null;
}
