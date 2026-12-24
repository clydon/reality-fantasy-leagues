// Who has whom in a league, by the provider's athlete id, and who's hurt (src/lib/server/sports/rosters.ts makes it; the league's Players tab, a team's best
// players and their rows read it). Pure, for the page, the server and the tests.

/** Someone on the couch who has a player on a team of theirs. */
export interface Holder {
  id: string;
  name: string;
  you: boolean;
  /** The games he's on their team in, by name. */
  games: string[];
}

export interface LeagueRosters {
  /** An athlete's holders, you first, each once however many games they have him in. */
  have: Record<string, Holder[]>;
  /** An athlete's injury as his roster says it now: its letter ("Q", "O", "IR") and its word. */
  hurt: Record<string, { code: string; status: string }>;
}

export interface RosterGame {
  name: string;
  seats: { playerId: string; id: string; name: string }[];
  people: { castId: string; owners: string[] }[];
}

export function rosterBook(games: RosterGame[], athleteOf: Map<string, string>, hurt: { athlete: string; code: string | null; status: string | null }[], me: string): LeagueRosters {
  const have: Record<string, Holder[]> = {};
  for (const g of games) {
    const seat = new Map(g.seats.map((s) => [s.playerId, s]));
    for (const p of g.people) {
      const athlete = athleteOf.get(p.castId);
      if (!athlete) continue;
      for (const o of p.owners) {
        // (A computer player's seat is nobody's.)
        const s = seat.get(o);
        if (!s) continue;
        const had = (have[athlete] ?? []).find((h) => h.id === s.id);
        if (had) had.games.push(g.name);
        else have[athlete] = [...(have[athlete] ?? []), { id: s.id, name: s.name, you: s.id === me, games: [g.name] }];
      }
    }
  }
  for (const k of Object.keys(have)) have[k].sort((a, b) => Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  return { have, hurt: Object.fromEntries(hurt.filter((h) => h.athlete && h.code).map((h) => [h.athlete, { code: h.code!, status: h.status ?? h.code! }])) };
}
