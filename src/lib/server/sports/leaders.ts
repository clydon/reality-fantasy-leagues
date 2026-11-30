import { sportOf } from "@/lib/sports";
import type { LeagueCalendar } from "@/lib/sports/slate";
import type { StatsTable, TableRow } from "@/lib/stats/table";
import { HttpError, pool } from "../db";
import { leadersBefore } from "./cache";
import { SportsUnavailable, type LeagueLeaders, type LoggedLine, type SportsProvider } from "./types";

// A league's players by the numbers (docs/PLAN-player-stats.md 1.1, 1.2, 1.5): every player's regular season from the provider's
// leaders (cache.ts: 3 hours, the answer before kept), as the stats table's rows (src/lib/stats/table.ts) with the sport's chips
// (src/lib/sports/leaders.ts), for the league's Players tab and a pick's Stats side; and one player's games (their game log, the
// league's kept finals in place of its own where we have them), for the person's page. Read when a screen opens, never polled.
//
// Held: whether a game's numbers may be told is the phone's rule (src/lib/sports/hide.ts: Hide sports scores, a score shown this
// visit, a game seen), so the phone says when the first game it holds began (`hideFrom`) and the numbers come from an answer the
// provider gave before then (now's, else the one kept before it); with neither, the rows come without numbers and say why.

/** A league's table, its season named, and when its numbers were asked of the provider. */
export interface LeagueTable extends StatsTable {
  league: string;
  /** The season's name ("2026", "2026-27"). */
  season: string;
  /** When the provider was asked (ISO), or null with nothing to show. */
  at: string | null;
}

const isLeague = (v: string) => /^[a-z0-9-]+\/[a-z0-9.-]+$/.test(v);

/** "through Week 11" (a calendar of weeks: the last week before `from`), "through Nov 22" (the day before), or null. */
export function throughWords(from: string, cal: LeagueCalendar | null): string | null {
  const t = Date.parse(from);
  if (!Number.isFinite(t)) return null;
  const weeks = (cal?.weeks ?? []).filter((w) => Date.parse(w.to) <= t || (Date.parse(w.from) < t && Date.parse(w.to) > t));
  const now = weeks.find((w) => Date.parse(w.from) < t && Date.parse(w.to) > t);
  const before = weeks.filter((w) => Date.parse(w.to) <= t).sort((a, b) => Date.parse(b.to) - Date.parse(a.to))[0];
  if (cal?.weeks?.length) {
    // The week the held game is in has begun: the numbers count the weeks before it.
    const last = now ? (cal.weeks.filter((w) => Date.parse(w.to) <= Date.parse(now.from)).sort((a, b) => Date.parse(b.to) - Date.parse(a.to))[0] ?? null) : before;
    if (last?.label) return `through ${last.label}`;
  }
  const day = new Date(t - 86_400_000);
  return `through ${day.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}`;
}

/** A league's players and their season, as the stats table's rows; `hideFrom`: the first held game's start (ISO). */
export async function leagueTable(league: string, providers: SportsProvider[], o: { hideFrom?: string | null } = {}): Promise<LeagueTable> {
  const sport = sportOf(league);
  if (!isLeague(league) || !sport) throw new HttpError(400, "Say which league");
  const chips = sport.leaders?.chips ?? [];
  const p = providers[0];
  const empty = (through: string, held: StatsTable["held"] = null): LeagueTable => ({ league, season: through, at: null, chips, rows: [], through, word: "player", held, source: null });
  if (!p?.leaders || !sport.leaders) return empty("");
  let got: LeagueLeaders | null;
  let teams: { id: string; name: string; also: string[]; abbreviation: string | null; color?: string | null }[] = [];
  try {
    [got, teams] = await Promise.all([p.leaders(league), p.teams(league).then((t) => t?.teams ?? []).catch(() => [])]);
  } catch (e) {
    if (e instanceof SportsUnavailable) return { ...empty("", { line: "The numbers can't be read right now. Try again in a while." }), source: p.name };
    throw e;
  }
  if (!got) return empty("");
  let held: StatsTable["held"] = null;
  const hideFrom = o.hideFrom && Number.isFinite(Date.parse(o.hideFrom)) ? o.hideFrom : null;
  if (hideFrom && Date.parse(got.at) > Date.parse(hideFrom)) {
    // Asked since a game you're holding began: the answer before it, if that one's older than the game.
    const before = await leadersBefore<LeagueLeaders>(p.id, league, { db: pool });
    const cal = await p.calendar(league).catch(() => null);
    const words = throughWords(hideFrom, cal);
    if (before && Date.parse(before.at) <= Date.parse(hideFrom)) {
      got = before;
      held = { line: `You're hiding a game's score, so these count ${words ?? "from before it"}.`, show: true };
    } else {
      held = { line: "You're hiding a game's score, so the numbers wait until you've seen it.", show: true };
      got = { ...got, people: got.people.map((x) => ({ ...x, games: 0, stats: {} })) };
    }
  }
  const colour = new Map(teams.map((t) => [t.id, t.color ? `#${t.color}` : null]));
  const named = new Map(teams.map((t) => [t.id, t.also[0] ?? t.name]));
  const rows: TableRow[] = got.people.map((x) => ({
    id: x.id,
    name: x.name,
    short: x.short,
    photo: x.headshot,
    tag: x.abbr ? { label: x.abbr, colour: (x.team && colour.get(x.team)) ?? null, name: (x.team && named.get(x.team)) ?? null } : null,
    sub: x.position,
    team: x.team,
    games: x.games,
    stats: { ...x.stats, GP: x.games },
  }));
  const names = Object.fromEntries(sport.stats.map((s) => [s.key, { short: s.short, label: s.label }]));
  return { league, season: got.label, at: got.at, chips, rows, through: got.label, word: "player", held, source: p.name, names };
}

/** One game of a player's log as the person's page shows it. */
export interface PlayerGame extends LoggedLine {
  /** Counted from the league's own kept final (exact, corrections taken), else the provider's log. */
  kept: boolean;
}

/**
 * A player's games this regular season, oldest first: the provider's log, with each game the league keeps a final of (sports_events,
 * by the provider's event id) read from that instead. `hideFrom`: nothing from a game that began then or later (a held game).
 */
export async function playerGames(league: string, athlete: string, providers: SportsProvider[], o: { hideFrom?: string | null } = {}): Promise<{ games: PlayerGame[]; held: boolean; source: string | null }> {
  if (!isLeague(league) || !sportOf(league)) throw new HttpError(400, "Say which league");
  if (!/^[\w.-]{1,40}$/.test(athlete)) throw new HttpError(400, "Say whose");
  const p = providers[0];
  if (!p?.gameLog) return { games: [], held: false, source: null };
  let log: LoggedLine[] | null;
  try {
    log = await p.gameLog(league, athlete);
  } catch (e) {
    if (e instanceof SportsUnavailable) return { games: [], held: false, source: p.name };
    throw e;
  }
  const ids = (log ?? []).map((g) => g.event);
  const kept = new Map<string, Record<string, number>>();
  if (ids.length) {
    const { rows } = await pool.query("SELECT event_id, lines->$3 AS line FROM sports_events WHERE provider = $1 AND league = $2 AND final AND lines ? $3 AND event_id = ANY($4)", [p.id, league, athlete, ids]);
    for (const r of rows) if (r.line && typeof r.line === "object") kept.set(String(r.event_id), r.line as Record<string, number>);
  }
  const cut = o.hideFrom && Number.isFinite(Date.parse(o.hideFrom)) ? Date.parse(o.hideFrom) : null;
  const all = (log ?? []).map((g) => ({ ...g, stats: kept.get(g.event) ?? g.stats, kept: kept.has(g.event) }));
  const games = cut === null ? all : all.filter((g) => g.at && Date.parse(g.at) < cut);
  return { games, held: games.length < all.length, source: p.name };
}
