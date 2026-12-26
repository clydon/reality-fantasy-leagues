// Your games on the Games page (new/play/your-games.tsx), in the order they want you. A show's game is a card; so is a sport's; but a sport's games on one matchup are
// one card between them, however many (organize by the game: a draft, Squares and a pick'em on Texans at Eagles are one place to be). Pure, for its test.
//
//   1. what needs you, by when it closes; one with no time on it is waiting now
//   2. what's on, the latest to start first
//   3. the rest by when each next wants you
//   4. those with no time to give: a show with an episode out that you haven't watched wants you whenever you do
//
// Finished ones aren't here (Who's won has them). A sport's leaves by the clock, whatever has been said of its end: whether a game somebody's saving is over is never told by its card going.

const HOUR = 3_600_000;
/** A game's on this long from its start, for this order: whether it's over is never said by it (a held one's place would tell). */
export const ON_FOR = 4.5 * HOUR;

export interface RowGame {
  leagueId: string;
  seasonId: string;
  /** What it's on: "Texans at Eagles". */
  what: string | null;
  /** A sport's, by what you do in it: "Week 16 picks". */
  name?: string;
  /** The league it's in, as its season is named ("NFL"). */
  season?: string;
}
/** A show's, with when it next wants you: its next episode, and whether that's on now. */
export interface ShowRow extends RowGame {
  next: string | null;
  on?: boolean;
  /** An episode's out that you haven't watched. */
  behind?: boolean;
}
export interface RowTimes {
  leagueId: string;
  league: string;
  live: string[];
  next: string | null;
  ended: boolean;
  /** The one real game it's on, and when that starts; null for a game over several. */
  event: string | null;
  at?: string | null;
  /** When the latest of its games to have begun did (sports/mine.ts). */
  last?: string | null;
}
export interface RowDue {
  leagueId: string;
  text: string;
  deadline: string | null;
}

export type YourItem =
  | { kind: "matchup"; key: string; league: string; event: string; what: string; at: string | null; on: boolean; games: RowGame[]; due: RowDue[] }
  | { kind: "sport"; key: string; league: string; game: RowGame; next: string | null; on: boolean; due: RowDue[] }
  | { kind: "show"; key: string; game: ShowRow; due: RowDue[] };

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** `shows`: your show games still going, as they come; `sports`: your sports games; `times`: when each is played (/api/sports/mine). */
export function yourGames(o: { shows: ShowRow[]; sports: RowGame[]; times: RowTimes[]; due: RowDue[]; now: number }): YourItem[] {
  const { now } = o;
  const dueOf = (ids: string[]) => o.due.filter((d) => ids.includes(d.leagueId)).sort((a, b) => (time(a.deadline) || 0) - (time(b.deadline) || 0));
  const times = new Map(o.times.map((t) => [t.leagueId, t]));
  const items: { item: YourItem; rank: number; at: number; i: number }[] = [];
  const put = (item: YourItem, on: number | null, next: number) => {
    // When one that needs you closes; no time said: it's waiting on you now.
    const [rank, at] = item.due.length ? [1, time(item.due[0].deadline) || now] : on !== null ? [2, -on] : next ? [3, next] : [4, 0];
    items.push({ item, rank, at, i: items.length });
  };

  const matchups = new Map<string, { league: string; event: string; games: RowGame[]; ats: number[] }>();
  for (const g of o.sports) {
    const t = times.get(g.leagueId);
    if (!t) continue;
    if (t.event) {
      const m = matchups.get(t.event) ?? { league: t.league, event: t.event, games: [], ats: [] };
      matchups.set(t.event, m);
      m.games.push(g);
      const at = time(t.at) || time(t.next);
      if (at) m.ats.push(at);
      continue;
    }
    const due = dueOf([g.leagueId]);
    const last = time(t.last);
    const on = t.last === undefined ? t.live.length > 0 : last <= now && last >= now - ON_FOR;
    if (t.ended && !due.length && !on) continue;
    put({ kind: "sport", key: g.leagueId, league: t.league, game: g, next: t.next, on, due }, on ? last || now : null, time(t.next));
  }
  for (const m of matchups.values()) {
    const due = dueOf(m.games.map((g) => g.leagueId));
    const at = m.ats.length ? Math.min(...m.ats) : NaN;
    const on = at <= now && at >= now - ON_FOR;
    // Over by the clock, or no time known for it.
    if (!due.length && !on && !(at > now)) continue;
    put({ kind: "matchup", key: m.event, league: m.league, event: m.event, what: m.games.find((g) => g.what)?.what ?? "", at: Number.isNaN(at) ? null : new Date(at).toISOString(), on, games: m.games, due }, on ? at : null, at);
  }
  for (const g of o.shows) put({ kind: "show", key: g.leagueId, game: g, due: dueOf([g.leagueId]) }, g.on ? time(g.next) || now : null, g.behind ? NaN : time(g.next));
  return items.sort((a, b) => a.rank - b.rank || a.at - b.at || a.i - b.i).map((x) => x.item);
}
