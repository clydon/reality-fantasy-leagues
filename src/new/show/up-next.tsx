"use client";

import type { ShowData } from "../screens/show-space";

// Which episode is up next for you. The plate that said it on Tonight (docs/PLAN-up-next.md, the user's pick A of the 2026-11-01 mocks) gave
// way to the progress control (progress.tsx) on 2026-11-15, and went with its Ask the couch sheet on 2026-12-23: git has them.

/** The episode it's about, or null: on a show you play, the next one with results in (not one a catch-up game's strip
 *  reveals); on one you only watch, the next one that's aired past where you are (not while Live's Seen it? asks about it). */
export function upNextEpisode(show: ShowData): { n: number; play: boolean } | null {
  if (!show.header || show.readOnly || show.upNext?.live || show.dropAt != null) return null;
  if (show.plays) {
    const r = show.episodes?.reveal;
    if (!r || (show.play ?? []).some((g) => g.catchUp?.week === r.episode)) return null;
    return { n: r.episode, play: true };
  }
  if (!show.following || show.seenThrough == null) return null;
  const n = show.seenThrough + 1;
  // (Live's "Seen it?" asks about the newest alone: seen-it.tsx. Further behind, the way in does.)
  if (show.seenIt != null && (show.seenIt === n || show.header.show.kind === "sport")) return null;
  return n <= show.latestAired ? { n, play: false } : null;
}
