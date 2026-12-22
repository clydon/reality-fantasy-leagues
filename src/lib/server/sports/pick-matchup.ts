import { sportOf } from "@/lib/sports";
import { askPeople, needsNext, type AskPeopleFacts } from "@/lib/sports/ask-people";
import { asksMost, type MostFacts } from "@/lib/sports/game-asks";
import { readInjuries } from "@/lib/sports/live-status";
import { matchupGameOf } from "@/lib/sports/matchup-game";
import { lineOf, pickMatchup, type MatchupRosterPlayer, type PickMatchup } from "@/lib/sports/pick-matchup";
import { pool } from "../db";
import { teamSchedule } from "./find";
import { keptAnswer, liveAnswer } from "./live-proxy";
import { gameWeekRows } from "./projections";
import { playersOf } from "@/lib/sports/projections";
import { sportsProviders } from "./index";
import type { SportsProvider } from "./types";

// A game's matchup for a pick (src/lib/sports/pick-matchup.ts; docs/design-round/week-pickem-journey.md): each team's schedule (find.ts
// teamSchedule, the provider's answers cached), each roster with its injuries (cached a day: cache.ts), and the game's line as the
// league's games last read it (sports_events.odds). Public league data, the same for everyone: nothing of anyone's.
//
// Before a football game starts it also says who each of the matchup screen's most questions is between (`most`: ask-people.ts, from the
// projections, the rosters and the game's own summary: its injury report and the season's leaders). Here and nowhere else: the screen's
// plates are this read's, and the first answer to one (asks.ts) reads this again to keep its two.

/** How old the game's summary may be for that: it changes little before kickoff, and every phone on the game's page asks for it anyway. */
const GOING_MS = 5 * 60_000;

/** The game's summary going in, as the live proxy keeps it (the one ask of ESPN every phone shares), or null when there's none to read.
 *  `fresh`: the newest it has (its own few seconds). */
async function summaryOf(league: string, event: string, o: { base?: string; fresh?: boolean }): Promise<unknown> {
  const url = `/apis/site/v2/sports/${league}/summary?event=${encodeURIComponent(event)}`;
  const had = o.fresh ? null : keptAnswer("site", url, o.base);
  const body = had && Date.now() - had.at < GOING_MS ? had.body : await liveAnswer("site", url, true, o.base ? { base: o.base } : {}).then((a) => a.body, () => null);
  return body ? JSON.parse(body) : null;
}

/** The game's line as last read (any provider's row for it), or null. */
async function oddsOf(league: string, event: string): Promise<{ details?: string | null; spread?: number | null; overUnder?: number | null } | null> {
  const { rows } = await pool.query("SELECT odds FROM sports_events WHERE league = $1 AND event_id = $2 AND odds IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [league, event]);
  return rows[0]?.odds ?? null;
}

/** The matchup of `away` at `home` in `event`, or null when the provider knows neither team. `base`: a check's stand-in ESPN, for the
 *  game's summary; `fresh`: that summary as new as it comes (a question being started on it). */
export async function readPickMatchup(league: string, event: string, away: string, home: string, opts: { providers?: SportsProvider[]; base?: string; fresh?: boolean } = {}): Promise<PickMatchup | null> {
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
  const asks = asksMost(league);
  const [sa, sh, ra, rh, odds, va, vh, summary] = await Promise.all([teamSchedule(league, away, { providers }), teamSchedule(league, home, { providers }), roster(away), roster(home), oddsOf(league, event).catch(() => null), season(away), season(home), asks ? summaryOf(league, event, opts) : null]);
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
  const players = rows ? playersOf(rows, [{ ...sa.team, roster: ra }, { ...sh.team, roster: rh }]) : [];
  const most = asks ? await mostIn(p, league, event, { at, summary, sides: [sa.team.id, sh.team.id], players, rosters: [ra, rh] }) : null;
  return { ...pickMatchup(event, sideIn(sa, ra, va), sideIn(sh, rh, vh), line, positions), players, ...(most ? { most } : {}) };
}

/** Who each most question is between, or null once the game's begun (its summary's word, else its listed start). */
async function mostIn(p: SportsProvider, league: string, event: string, o: { at: string | null; summary: unknown } & Pick<AskPeopleFacts, "sides" | "players" | "rosters">): Promise<MostFacts[] | null> {
  const game = o.summary ? matchupGameOf(o.summary, event) : null;
  if (game ? game.state !== "pre" : !o.at || Date.parse(o.at) <= Date.now()) return null;
  const facts: AskPeopleFacts = { sides: o.sides, leaders: game?.leaders ?? [], players: o.players, rosters: o.rosters, injuries: readInjuries(o.summary) };
  // Nobody projected and a leader ruled out: who's next is the league's own list's (every player's season, kept three hours: cache.ts).
  if (needsNext(facts) && p.leaders) facts.season = (await p.leaders(league).catch(() => null))?.people ?? null;
  return askPeople(facts, p.id);
}
