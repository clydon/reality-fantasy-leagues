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

// Several in turn (step-through.tsx, Recap Ep 5 to 7): one story, a tap at a time, across its episodes both ways (the user, 2026-12-22). Each
// episode's is kept until the reveal closes, so going back is instant and asks nothing twice, and a watcher's next one, which writes
// nothing, is read while the one before it is on screen.
const turn = new Map<string, { r: SeasonReveal | null; ask: Promise<SeasonReveal> | null }>();

/** An episode of the run, if it's here already. */
export const inTurn = (seasonId: string, n: number): SeasonReveal | null => turn.get(key(seasonId, n))?.r ?? null;
export function keepInTurn(seasonId: string, n: number, r: SeasonReveal) {
  turn.set(key(seasonId, n), { r, ask: null });
}
/** Reads an episode of the run once, whoever asks first (the one before it, or its own screen). One that failed can be asked for again. */
export function readInTurn(seasonId: string, couchId: string | null, n: number): Promise<SeasonReveal> {
  const k = key(seasonId, n);
  const had = turn.get(k);
  if (had?.r) return Promise.resolve(had.r);
  if (had?.ask) return had.ask;
  const ask = revealEpisode(seasonId, couchId, n).then(
    (r) => {
      if (turn.get(k)?.ask === ask) keepInTurn(seasonId, n, r);
      return r;
    },
    (e) => {
      if (turn.get(k)?.ask === ask) turn.delete(k);
      throw e;
    }
  );
  turn.set(k, { r: null, ask });
  return ask;
}
/** The reveal closed: the next one starts afresh. */
export const turnOver = () => turn.clear();
