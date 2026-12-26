import type { GameView } from "@/lib/game/game-view";

// Your people in a team game, with what each has on one matchup: the watch along's chips (src/new/sports/watch-yours.tsx) and the party's couch line
// (src/lib/server/party-games.ts) read the same.

/** One of your players in a team game (a game-night draft, best ball): who, their team, and what they've scored here as the game
 *  counts it (null before it's read); `counts`, best ball's: among your best that count this week (null in a game where all count). */
export type Holding = { id: string; name: string; last?: string | null; role: string | null; number: string | null; photo: string | null; team: string | null; points: number | null; counts: boolean | null; /** On your bench that week (a lineup's): their points don't count. */ bench?: true;
  /** Their stats on this game that scored most (the read's newest line, a game being played's so far), when it's this game's. */
  stats: { key: string; value: number; points: number }[] | null };

/** Your team in a game whose team scores (a draft, best ball), with each one's points on the matchup's episode: a game on one game
 *  counts the season's (it is that game), a longer one that week's lines (statWeeksOf: who counted, who just missed). */
export function holdingsOf(v: GameView | undefined, episode: number): Holding[] {
  const me = v?.you;
  if (!v || !me || !me.team.length) return [];
  const cast = new Map(v.cast.map((c) => [c.id, c]));
  const one = v.last != null && v.from === v.last;
  const week = me.weeks.find((w) => w.episode === episode) ?? null;
  // A week still being played (lane 6 part 47: best ball's final week read "–" beside a touchdown): its line's points so far.
  const sofar = (id: string) => {
    const c = cast.get(id);
    return c?.statsOf === episode ? (c.statsPoints ?? null) : null;
  };
  const points = (id: string) => (one ? (cast.get(id)?.points ?? null) : week ? ([...week.started, ...week.bench].find((x) => x.id === id)?.points ?? null) : sofar(id));
  // A lineup's bench that week: their points are nobody's, so the list says so (lane 6 part 63: the rows added to more than the score).
  const benched = new Set(!v.lineup || v.best ? [] : week ? week.bench.map((x) => x.id) : v.lineup.episode === episode ? me.team.filter((id) => !v.lineup!.starters.includes(id)) : []);
  return me.team.map((id) => {
    const c = cast.get(id);
    return { id, name: c?.name ?? "", last: c?.last ?? null, role: c?.role ?? null, number: c?.number ?? null, photo: c?.photo ?? null, team: c?.tribe?.name ?? null, points: points(id), stats: c?.stats && c.statsOf === episode ? c.stats : null, counts: v.best && week ? week.started.some((x) => x.id === id) : null, ...(benched.has(id) ? { bench: true as const } : {}) };
  });
}
