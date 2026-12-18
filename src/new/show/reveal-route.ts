/** Where a hidden row's Reveal on the Episodes tab goes. Every Reveal asks first (the user, 2026-12-18): the episode waiting on you, or
 *  else the row's own, through the airing reveal's ask (up-next.tsx WatchedSheet); one your own-pace games are on, through theirs
 *  (pace-plate.tsx usePaceReveal). Never straight to the reveal. */
export function rowReveal(due: number | null, paceN: number | null, n: number): { ask: number } | { pace: true } {
  if (due !== null) return { ask: due };
  if (paceN !== null && n >= paceN) return { pace: true };
  return { ask: n };
}
