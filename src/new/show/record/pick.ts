"use client";

// Which episode a show's Episodes tab is on, shared by its header (the strip and the title: header.tsx) and its page. A link names one
// (`?page=ep8`: Tonight's "Ep 8 in full", the chat's divider, an old bell row); after that it's what you tapped, kept while the app is open, so Back
// from a game's page finds the tab where you left it; with neither, your last episode. Never written to the address: Next puts its own
// back over it (tapping through ten episodes isn't ten steps of Back either).
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { pageEntry, usePageEntry } from "../../nav";

export interface Pick {
  n: number;
  /** The link the address held as it was tapped, the history's entry it was tapped on, and your mark then: a new link, the same one opened
   *  again, or a new last episode, wins over it. */
  link: number | null;
  at: string | null;
  mark: number;
}
const picks = new Map<string, Pick>();
const listeners = new Set<() => void>();

const linkOf = (page: string | null) => {
  const hit = /^ep(\d+)$/.exec(page ?? "");
  return hit ? Number(hit[1]) : null;
};

/** The episode asked for: a fresh link's, else your tap's, else `home`. `at`: the history's entry the page is on (nav.tsx pageEntry; null where
 *  the browser can't say): Back to the one you tapped on finds your tap, and the same link opened from elsewhere is a fresh one. Pure. */
export function pickedOf(pick: Pick | undefined, link: number | null, mark: number, home: number, at: string | null = null): number {
  if (link !== null && (link !== pick?.link || (at !== null && pick?.at != null && at !== pick.at))) return link;
  if (pick && pick.mark === mark) return pick.n;
  return link ?? home;
}

/** The episode the tab is on, and moving it. `home`: where it opens with nothing asked; `last`: the last one with a page. */
export function usePickedEpisode(seasonId: string, mark: number, home: number, last: number): [number, (n: number) => void] {
  const link = linkOf(useSearchParams().get("page"));
  const at = usePageEntry();
  const pick = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => picks.get(seasonId),
    () => undefined
  );
  const n = Math.max(1, Math.min(pickedOf(pick, link, mark, home, at), Math.max(1, last)));
  return [
    n,
    (to) => {
      picks.set(seasonId, { n: to, link: link ?? pick?.link ?? null, at: pageEntry(), mark });
      listeners.forEach((l) => l());
    },
  ];
}

/** What a link asks of the episode it opens: someone's night (?who=), a question (?asked=), Add (?add=1, begun with `who`). */
export interface LinkAsk {
  who: string | null;
  asked: string | null;
  add: boolean;
}
const followed = new Set<string>();
/** A link's ask, the first time its page is drawn, else null: another episode's, or one you've come Back to (it's found as you left it, never
 *  with the sheet you closed up again), or one drawn `beside` the page you're on. */
export function useLinkAsk(ep: number, beside: boolean): LinkAsk | null {
  const params = useSearchParams();
  const [ask] = useState((): LinkAsk | null => {
    if (beside || linkOf(params.get("page")) !== ep || followed.has(`${pageEntry()}?${params}`)) return null;
    const got = { who: params.get("who"), asked: params.get("asked"), add: params.get("add") === "1" };
    return got.who || got.asked || got.add ? got : null;
  });
  useEffect(() => {
    // (With no Navigation API nothing tells two visits apart: the link is followed each time, as it was.)
    if (ask && pageEntry()) followed.add(`${pageEntry()}?${params}`);
    // The link it opened by.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ask;
}
