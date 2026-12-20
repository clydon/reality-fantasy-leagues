"use client";

import { revealEpisode, type SeasonReveal } from "../data";

// A reveal written while its ask waits (reveal-ask.tsx WatchedSheet; the user, 2026-12-19: "once we are done loading it immediately goes
// to the reveal cards without a gap"): the ask's Yes writes the reveal and keeps it here, the reveal screen (reveal.tsx Broadcast) draws
// its first card from it at once instead of writing again behind a loading frame. Kept a minute, for the screen that opens next.

const kept = new Map<string, { r: SeasonReveal; at: number }>();
const key = (seasonId: string, n: number) => `${seasonId}:${n}`;

export async function prefetchReveal(seasonId: string, couchId: string | null, n: number): Promise<SeasonReveal> {
  const r = await revealEpisode(seasonId, couchId, n);
  kept.set(key(seasonId, n), { r, at: Date.now() });
  return r;
}

/** The reveal its ask just wrote, if one did in the last minute. */
export function keptReveal(seasonId: string, n: number): SeasonReveal | null {
  const k = kept.get(key(seasonId, n));
  return k && Date.now() - k.at < 60_000 ? k.r : null;
}

/** The screen has it: the next reveal of this episode writes again. */
export function dropKeptReveal(seasonId: string, n: number) {
  kept.delete(key(seasonId, n));
}
