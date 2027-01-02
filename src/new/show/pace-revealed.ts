"use client";
import { useEffect, useState } from "react";
import type { CatchUpReveal, GameView, PaceNight } from "../data";
import { keepPlace, keptPlace } from "../ui/sheet-history";
import type { Card } from "./reveal";

// The reveal at your own pace, kept while it's up. Everybody else's has an address of its own (?page=reveal) and can be read again; this one is the answer to a write, which can't be asked for twice.
// So its answer is kept in this tab's own storage, and where it was on the history's entry (ui/sheet-history.ts keepPlace): a page loaded again partway, or come back to from the episode its end
// opened, has the card you were on (pace-plate.tsx PaceRevealAgain). Closed, it's gone. For whoever it was shown to, and nobody else signed in here.

/** What a reveal at your own pace showed: its games, each one's own reveal, and the night they share. */
export type PaceRevealed = { games: GameView[]; reveals: CatchUpReveal[]; night: PaceNight | null };
type Kept = { user: string; season: string; done: PaceRevealed; card: Card | null };
type Place = { pace: string };

const KEY = "gys.pace-revealed";
const nameOf = (k: Pick<Kept, "season" | "done">) => `${k.season}:${k.done.reveals[0].episode}`;
/** One is on screen: a Back inside it is its own. */
let up = false;
export function usePaceRevealUp(on: boolean) {
  useEffect(() => {
    if (!on) return;
    up = true;
    return () => void (up = false);
  }, [on]);
}

/** The card it's on, each time that changes. */
export function keepPaceRevealed(k: Kept) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    /* storage off or full: a page loaded again is just the page */
  }
  keepPlace({ pace: nameOf(k) } satisfies Place);
}

export function clearPaceRevealed() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing was kept */
  }
}

function kept(season: string, user: string): Kept | null {
  const place = keptPlace<Partial<Place>>()?.pace;
  if (!place) return null;
  try {
    const k = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept | null;
    return k && k.user === user && k.season === season && nameOf(k) === place ? k : null;
  } catch {
    return null;
  }
}

/** The one this page was on, where the entry on screen says so: as the page is loaded, and each time a Back lands. */
export function usePaceRevealedAgain(season: string, user: string | null): [{ done: PaceRevealed; card: Card | null } | null, () => void] {
  const [again, setAgain] = useState<Kept | null>(null);
  useEffect(() => {
    if (!user) return;
    // (Never taken down by this: a Back may pass over more entries than the one that says so.)
    const look = (show: (k: Kept) => void) => {
      const k = up ? null : kept(season, user);
      if (k) show(k);
    };
    look(setAgain);
    // A Back: up once everybody's heard it. On a page loaded here this hears it before the sheets do (ui/sheet-history.ts hearSteps), and a reveal that went up in the middle of it was taken for
    // the sheet being left: back a card, so from the end of an episode's results to its last game, after Watch the next one and Back (2027-01-01).
    let soon: ReturnType<typeof setTimeout> | undefined;
    const landed = () =>
      look((k) => {
        soon = setTimeout(() => setAgain(k));
      });
    window.addEventListener("popstate", landed);
    return () => {
      clearTimeout(soon);
      window.removeEventListener("popstate", landed);
    };
  }, [season, user]);
  return [again, () => setAgain(null)];
}
