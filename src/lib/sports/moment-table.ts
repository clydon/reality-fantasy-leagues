// A game's table at your own moment on one of its games (lane 6 part 33, the NFL live test's bug 3: behind live on your own clock the
// watch along read the server's tables, which are live's, so it said "–" and "Table hidden" where a holder should see where they stand).
// The server's totals are everything counted so far; what this game put in them (matchup-couch.ts `counted`: a pick's, a week's pick
// of it, Pick a few's, once it's settled) comes back out until your clock reaches its final, so nothing past your moment is in the
// places. Before it's settled live nothing of it is counted anywhere, so the server's table is already your moment's. Pure: the watch
// along (src/new/sports/watch-yours.tsx, live-view.tsx) and tests/sports-moment-table.test.js share it.

export interface MomentSeat {
  playerId: string;
  total: number;
}

/** Everyone's total and place at your moment, best first: level people share a place ("T2"). `counted`: this game's points in each
 *  seat's total, by player id (null: none counted yet); `over`: the final reached on your clock (everything counted is yours to see);
 *  `share`: what this game would give each seat if it ended at your moment (a one-game pick's side ahead, Pick a few's leaders), put
 *  in where it isn't counted for you yet. */
export function tableAtMoment<T extends MomentSeat>(rows: T[], counted: Record<string, number> | null, over: boolean, share: Record<string, number> | null = null): (T & { place: number; rank: string })[] {
  const total = (r: T) => (over && counted ? r.total : r.total - (counted?.[r.playerId] ?? 0) + (share?.[r.playerId] ?? 0));
  const at = rows.map((r) => ({ ...r, total: Math.round(total(r) * 10) / 10 }));
  at.sort((a, b) => b.total - a.total);
  return at.map((r) => {
    const place = 1 + at.filter((x) => x.total > r.total).length;
    const tied = at.filter((x) => x.total === r.total).length > 1;
    return { ...r, place, rank: tied ? `T${place}` : String(place) };
  });
}

/** Your moment on a game's own clock now, on your own clock (lane 6 part 33): a synced clock's, running on from when it was kept (clock.ts
 *  momentOf), else the place's when you left it on your own clock; null live, or with no moment kept. */
export function ownMoment(
  clock: { mode: string; at?: number; wall?: number; running?: boolean } | null,
  place: { mode: "live" | "synced"; moment: number | null; wall: number; running: boolean } | null,
  now: number
): number | null {
  if (clock?.mode === "synced" && typeof clock.at === "number" && typeof clock.wall === "number") return Math.min(clock.running ? clock.at + (now - clock.wall) : clock.at, now);
  if (place?.mode === "synced" && place.moment !== null) return Math.min(place.running ? place.moment + (now - place.wall) : place.moment, now);
  return null;
}

/** Whether your own clock on a game is short of its final now (lane 6 part 33: the bell holds its result till then; sports/places.ts
 *  behindOn). Live, or no moment: not behind. `finalAt`: the game's final as kept (null: not final yet, so behind). */
export function behindAt(
  clock: { mode: string; at?: number; wall?: number; running?: boolean } | null,
  place: { mode: "live" | "synced"; moment: number | null; wall: number; running: boolean } | null,
  finalAt: number | null,
  now: number
): boolean {
  const moment = ownMoment(clock, place, now);
  if (moment === null) return false;
  return finalAt === null || moment < finalAt;
}

/** When a period's end shows on your own clock (lane 6 part 34, Squares' pays held for an own clock): the next period's first play
 *  (the watch along counts a period over once you're into the next: watch-yours.tsx endsAt); null while none has come. `at`: a
 *  play's time as ESPN stamps it (ISO) or ms. */
export function periodEndAt(plays: { at?: string | number | null; period: number; final?: boolean }[], period: number): number | null {
  let out: number | null = null;
  for (const p of plays) {
    if (p.final || p.period <= period || p.at == null) continue;
    const ms = typeof p.at === "number" ? p.at : Date.parse(p.at);
    if (Number.isFinite(ms) && (out === null || ms < out)) out = ms;
  }
  return out;
}

/** When a notice kept till your clock reaches a moment shows in the bell (lane 6 part 34, Squares' pays; notify-prefs.ts readNotes):
 *  null while your clock on its game is short of `until.at`; else when your clock got there (`yours.reached`), never before it was
 *  kept. No `until`, or not on your own clock on that game (live, or the place forgotten): when it was kept. */
export function shownAt(kept: number, until: { event: string; at: number } | null, yours: { moment: number; reached: (m: number) => number } | undefined): number | null {
  if (!until || !yours) return kept;
  return yours.moment < until.at ? null : Math.max(kept, yours.reached(until.at));
}
