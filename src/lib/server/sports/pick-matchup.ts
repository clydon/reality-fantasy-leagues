import { sportOf } from "@/lib/sports";
import { lineOf, pickMatchup, type MatchupRosterPlayer, type PickMatchup } from "@/lib/sports/pick-matchup";
import { pool } from "../db";
import { teamSchedule } from "./find";
import { gameWeekRows } from "./projections";
import { playersOf } from "@/lib/sports/projections";
import { sportsProviders } from "./index";
import type { SportsProvider } from "./types";

// A game's matchup for a pick (src/lib/sports/pick-matchup.ts; docs/design-round/week-pickem-journey.md): each team's schedule (find.ts
// teamSchedule, the provider's answers cached), each roster with its injuries (cached a day: cache.ts), and the game's line as the
// league's games last read it (sports_events.odds). Public league data, the same for everyone: nothing of anyone's.

/** The game's line as last read (any provider's row for it), or null. */
async function oddsOf(league: string, event: string): Promise<{ details?: string | null; spread?: number | null; overUnder?: number | null } | null> {
  const { rows } = await pool.query("SELECT odds FROM sports_events WHERE league = $1 AND event_id = $2 AND odds IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [league, event]);
  return rows[0]?.odds ?? null;
}

/** The matchup of `away` at `home` in `event`, or null when the provider knows neither team. */
export async function readPickMatchup(league: string, event: string, away: string, home: string, opts: { providers?: SportsProvider[] } = {}): Promise<PickMatchup | null> {
  const providers = opts.providers ?? sportsProviders();
  const p = providers[0];
  if (!p) return null;
  const roster = (team: string): Promise<MatchupRosterPlayer[] | null> =>
    p
      .roster(league, team)
      .then((r) => (r ? r.map((x) => ({ id: x.id, name: x.name, ...(x.last ? { last: x.last } : {}), position: x.position ?? null, photo: x.headshot ?? null, jersey: x.jersey ?? null, injury: x.injury ? { code: x.injury.code, status: x.injury.status } : null })) : null))
      .catch(() => null);
  // Each side's season a game (the stats panel's before kickoff: season-averages.ts), where the provider keeps them.
  const season = (team: string) => (p.teamSeason ? p.teamSeason(league, team).catch(() => null) : Promise.resolve(null));
  const [sa, sh, ra, rh, odds, va, vh] = await Promise.all([teamSchedule(league, away, { providers }), teamSchedule(league, home, { providers }), roster(away), roster(home), oddsOf(league, event).catch(() => null), season(away), season(home)]);
  if (!sa || !sh) return null;
  const sideIn = (s: NonNullable<typeof sa>, r: MatchupRosterPlayer[] | null, v: Awaited<ReturnType<typeof season>>) => ({
    season: v,
    id: s.team.id,
    short: s.team.short,
    games: s.games.map((g) => ({ id: g.id, at: g.at, stage: g.stage ?? null, home: g.home, opponent: g.opponent ? { id: g.opponent.id, short: g.opponent.short, abbreviation: g.opponent.abbreviation, color: g.opponent.color } : null, score: g.score, result: g.result, final: g.final, calledOff: g.calledOff })),
    roster: r,
  });
  const line = lineOf(odds, [sa.team, sh.team]);
  const positions = (sportOf(league)?.positions ?? []).map((x) => x.key);
  // Each side's players' projected yards for this game (BACKLOG 551: the most questions' projections), where the league has them.
  const at = sa.games.find((g) => g.id === event)?.at ?? sh.games.find((g) => g.id === event)?.at ?? null;
  const rows = await gameWeekRows(league, at ? new Date(at) : null, providers).catch(() => null);
  const players = rows ? playersOf(rows, [sa.team, sh.team]) : [];
  return { ...pickMatchup(event, sideIn(sa, ra, va), sideIn(sh, rh, vh), line, positions), players };
}
