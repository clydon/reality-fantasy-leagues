// Your games in the Games page's one row (new/play/your-row.tsx), in the order they matter tonight: a show's game a card, a sport's games on
// one matchup one card between them (organize by the game: a draft, Squares and a pick'em on Texans at Eagles are one place to be), a
// sport's longer game (a season, a week's Pick'em) a card of its own. Pure, for its test.
//
//   1. what's on, the latest to start first; then what needs you, by when it closes, and what's on later today, by when it starts; then what's just over
//   2. a matchup tomorrow
//   3. the rest of your games, as they come
//   4. matchups further off, the next three

const HOUR = 3_600_000;
/** A game's on this long from its start, for the row's order: whether it's over is never said by it (a held one's place would tell). */
export const ON_FOR = 4.5 * HOUR;
/** A matchup stays by tonight's games this long past its start: its end, and the morning after a late one. */
const AFTER = 16 * HOUR;
/** Before, or after, any time a card has. */
const AGES = 1e15;
/** Matchups further off than tomorrow in the row; the rest are on the whole list. */
const LATER = 3;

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
  | { kind: "matchup"; key: string; league: string; event: string; what: string; at: string | null; games: RowGame[]; due: RowDue[] }
  | { kind: "sport"; key: string; league: string; game: RowGame; next: string | null; due: RowDue[] }
  | { kind: "show"; key: string; game: RowGame; due: RowDue[] };

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** `shows`: your show games still going, as they come; `sports`: your sports games; `times`: when each is played (/api/sports/mine). */
export function yourRow(o: { shows: RowGame[]; sports: RowGame[]; times: RowTimes[]; due: RowDue[]; now: number }): YourItem[] {
  const { now } = o;
  const dueOf = (ids: string[]) => o.due.filter((d) => ids.includes(d.leagueId)).sort((a, b) => (time(a.deadline) || 0) - (time(b.deadline) || 0));
  const times = new Map(o.times.map((t) => [t.leagueId, t]));
  const items: { item: YourItem; rank: number; at: number; i: number }[] = [];
  // When one that needs you closes; no time said: it's waiting on you now.
  const closes = (due: RowDue[]) => time(due[0].deadline) || now;
  const put = (item: YourItem, rank: number, at: number) => items.push({ item, rank, at, i: items.length });

  const on = new Map<string, { league: string; event: string; games: RowGame[]; ats: number[]; live: boolean }>();
  for (const g of o.sports) {
    const t = times.get(g.leagueId);
    const due = dueOf([g.leagueId]);
    if (t?.event) {
      const m = on.get(t.event) ?? { league: t.league, event: t.event, games: [], ats: [], live: false };
      on.set(t.event, m);
      m.games.push(g);
      const at = time(t.at) || time(t.next);
      if (at) m.ats.push(at);
      m.live ||= t.live.length > 0;
    } else if (t) {
      // By the clock, as a matchup is: whether its last game's over is never said by its card going, or moving, as that ends.
      const last = time(t.last);
      if (t.ended && !due.length && !(last >= now - AFTER)) continue;
      const playing = t.last === undefined ? t.live.length > 0 : last >= now - ON_FOR;
      const next = time(t.next);
      const near = playing || (!!next && sameDay(next, now));
      put({ kind: "sport", key: g.leagueId, league: t.league, game: g, next: t.next, due }, due.length || near ? 1 : 3, due.length ? closes(due) : near ? (playing ? now : next) : 0);
    }
  }
  for (const m of on.values()) {
    const due = dueOf(m.games.map((g) => g.leagueId));
    const at = m.ats.length ? Math.min(...m.ats) : NaN;
    // Over since yesterday (or no time known for it): on the whole list, with how it went.
    if (!due.length && !m.live && !(at >= now - AFTER)) continue;
    const near = m.live || (at <= now && at >= now - AFTER) || sameDay(at, now);
    const tomorrow = sameDay(at, now + 24 * HOUR);
    const item: YourItem = { kind: "matchup", key: m.event, league: m.league, event: m.event, what: m.games.find((g) => g.what)?.what ?? "", at: Number.isNaN(at) ? null : new Date(at).toISOString(), games: m.games, due };
    // Begun: the latest first, ahead of everything still to come; one that's likely over, after it.
    const begun = near && at <= now;
    const when = begun ? (now - at < ON_FOR ? now - at - AGES : now - at + AGES) : near ? at || now : due.length ? closes(due) : at || Infinity;
    put(item, near || due.length ? 1 : tomorrow ? 2 : 4, when);
  }
  for (const g of o.shows) {
    const due = dueOf([g.leagueId]);
    put({ kind: "show", key: g.leagueId, game: g, due }, due.length ? 1 : 3, due.length ? closes(due) : 0);
  }
  const sorted = items.sort((a, b) => a.rank - b.rank || (a.rank === 3 ? 0 : a.at - b.at) || a.i - b.i);
  let later = 0;
  return sorted.filter((x) => x.rank !== 4 || later++ < LATER).map((x) => x.item);
}
