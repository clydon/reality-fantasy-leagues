"use client";

// Which episode a show's Episodes tab is on, shared by its header (the strip and the title: header.tsx) and its page. A link names one
// (`?page=ep8`: Tonight's "Ep 8 in full", the chat's divider, an old bell row); after that it's what you tapped, kept while the app is open, so Back
// from a game's page finds the tab where you left it; with neither, your last episode. Never written to the address: Next puts its own
// back over it (tapping through ten episodes isn't ten steps of Back either).
import { useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

interface Pick {
  n: number;
  /** The link the address held as it was tapped, and your mark then: a new link, or a new last episode, wins over it. */
  link: number | null;
  mark: number;
}
const picks = new Map<string, Pick>();
const listeners = new Set<() => void>();

const linkOf = (page: string | null) => {
  const hit = /^ep(\d+)$/.exec(page ?? "");
  return hit ? Number(hit[1]) : null;
};

/** The episode asked for: a fresh link's, else your tap's, else `home`. Pure. */
export function pickedOf(pick: Pick | undefined, link: number | null, mark: number, home: number): number {
  if (link !== null && link !== pick?.link) return link;
  if (pick && pick.mark === mark) return pick.n;
  return link ?? home;
}

/** The episode the tab is on, and moving it. `home`: where it opens with nothing asked; `last`: the last one with a page. */
export function usePickedEpisode(seasonId: string, mark: number, home: number, last: number): [number, (n: number) => void] {
  const link = linkOf(useSearchParams().get("page"));
  const pick = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => picks.get(seasonId),
    () => undefined
  );
  const n = Math.max(1, Math.min(pickedOf(pick, link, mark, home), Math.max(1, last)));
  return [
    n,
    (to) => {
      picks.set(seasonId, { n: to, link: link ?? pick?.link ?? null, mark });
      listeners.forEach((l) => l());
    },
  ];
}
