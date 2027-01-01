import { TeamSport, sportOf, type EspnSummary } from "@/lib/sports";
import { askPeople, needsNext, type AskPeopleFacts } from "@/lib/sports/ask-people";
import { asksMost, type MostFacts } from "@/lib/sports/game-asks";
import { readInjuries } from "@/lib/sports/live-status";
import { matchupGameOf } from "@/lib/sports/matchup-game";
import { lineOf, pickMatchup, type MatchupRosterPlayer, type PickMatchup } from "@/lib/sports/pick-matchup";
import { averagesOf, readsSeasons } from "@/lib/sports/pace-breaks";
import { playersSheet, type DepthSpot, type ListedPlayer } from "@/lib/sports/players-sheet";
import { pool } from "../db";
import { sizedHeadshot } from "./espn";
import { teamSchedule, type TeamSchedule } from "./find";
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
//
// Each side's Players sheet comes with it (`sheet`: players-sheet.ts says who starts, who's on the bench and who's out): football's from its
// depth chart and, from an hour before kickoff, the game's own list; basketball's and baseball's from the summary's box score. None of it
// holds the rest up (WAIT_MS): what ESPN hasn't said by then is left out, kept as it comes (cache.ts), and had by the next read.

/** How long past the rest of a matchup who plays may take. */
const WAIT_MS = 500;
/** A game's own list comes out around its start: asked for from this long before it. */
const LIST_MS = 60 * 60_000;
/** A roster's groups that keep someone out of a game, for the few ESPN gives no injury note. */
const KEPT_OUT: Record<string, { code: string; status: string }> = { injuredReserveOrOut: { code: "O", status: "Out" }, suspended: { code: "SUSP", status: "Suspension" } };

/** Away's then home's. */
type Two<T> = [T | null, T | null];

/** What `ask` says within `ms`, else undefined. */
function within<T>(ask: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([ask, new Promise<undefined>((done) => (timer = setTimeout(done, ms, undefined)))]).finally(() => clearTimeout(timer));
}

/** How old the game's summary may be for that: it changes little before kickoff, and every phone on the game's page asks for it anyway. */
const GOING_MS = 5 * 60_000;
/** From an hour before it, when who starts comes out (a box score's), and while it's on. */
const DUE_MS = 60_000;

/** The game's summary going in, as the live proxy keeps it (the one ask of ESPN every phone shares), or null when there's none to read.
 *  `fresh`: the newest it has (its own few seconds). */
async function summaryOf(league: string, event: string, o: { base?: string; fresh?: boolean }): Promise<unknown> {
  const url = `/apis/site/v2/sports/${league}/summary?event=${encodeURIComponent(event)}`;
  const had = o.fresh ? null : keptAnswer("site", url, o.base);
  const old = had ? Date.now() - had.at : Infinity;
  if (had && old < GOING_MS) {
    const s = JSON.parse(had.body);
    const g = old < DUE_MS ? null : matchupGameOf(s, event);
    if (!g || g.state === "post" || !listDue({ at: g.at, final: false })) return s;
  }
  const body = await liveAnswer("site", url, true, o.base ? { base: o.base } : {}).then((a) => a.body, () => null);
  return body ? JSON.parse(body) : null;
}

/** When a game starts and whether it's over: as either side's schedule has it, else (another season's) its own summary. */
interface When {
  at: string | null;
  final: boolean;
}
const onSchedule = (sides: Two<TeamSchedule>, event: string): When | null => sides.flatMap((s) => s?.games ?? []).find((g) => g.id === event) ?? null;
async function whenOf(games: Promise<Two<TeamSchedule>>, summary: Promise<unknown>, event: string): Promise<When | null> {
  const listed = onSchedule(await games, event);
  const own = listed ? null : matchupGameOf(await summary, event);
  return listed ?? (own && { at: own.at, final: own.state === "post" });
}
/** Whether a game's own list is out, or comes any minute. */
const listDue = (g: When | null): boolean => !!g?.at && Date.parse(g.at) - Date.now() <= LIST_MS;

/** A league of a sport the app doesn't read: its players by position, who's out last. */
const UNREAD: Pick<TeamSport, "positions" | "groups" | "sheet"> = { positions: [], groups: [], sheet: {} };

/** Each side's depth chart and own list for the game, asked beside the rest of the matchup, for a sport whose starters are on them. */
function whoPlays(p: SportsProvider, sport: TeamSport | null, league: string, event: string, teams: [string, string], when: Promise<When | null>): { charts: Promise<Two<DepthSpot[]>>; lists: Promise<Two<ListedPlayer[]>> } {
  const none = Promise.resolve<Two<never>>([null, null]);
  const listed = sport?.sheet.starts === "list";
  if (!listed && !sport?.sheet.charts) return { charts: none, lists: none };
  const both = <T>(ask: (team: string) => Promise<T | null> | undefined): Promise<Two<T>> => Promise.all([ask(teams[0]) ?? null, ask(teams[1]) ?? null]).catch(() => [null, null]);
  return {
    charts: both((t) => p.depthChart?.(league, t)),
    lists: !listed ? none : when.then((g) => (listDue(g) ? both((t) => p.gameList?.(league, event, t, { over: !!g?.final })) : none)),
  };
}

/** Each side's Players sheet, from what's been said of who plays by WAIT_MS from now. */
async function sheetsOf(sport: TeamSport | null, o: ReturnType<typeof whoPlays> & { summary: Promise<unknown>; when: Promise<When | null>; teams: [string, string]; rosters: Two<MatchupRosterPlayer[]> }) {
  const [charts, lists, summary, when] = await Promise.all([within(o.charts, WAIT_MS), within(o.lists, WAIT_MS), within(o.summary, WAIT_MS), within(o.when, WAIT_MS)]);
  const report = readInjuries(summary);
  const start = when?.at ? Date.parse(when.at) : null;
  const sheet = (i: 0 | 1) => {
    const roster = o.rosters[i];
    if (!roster) return null;
    const boxed = sport?.sheet.starts === "box" && summary ? sport.listed(summary as EspnSummary, o.teams[i]).map((x) => ({ ...x, photo: sizedHeadshot(x.photo) })) : null;
    return playersSheet(sport ?? UNREAD, { roster, depth: charts?.[i] ?? null, list: boxed ?? lists?.[i] ?? null, report, start, over: !!when?.final });
  };
  const sides = [sheet(0), sheet(1)] as const;
  const late = [charts, lists, summary].includes(undefined);
  const due = !!sport?.sheet.starts && listDue(when ?? null) && !when?.final && sides.some((s) => s?.sheet.starters === null);
  return { sides, lineups: late ? ("late" as const) : due ? ("due" as const) : undefined };
}

/** The game's line as last read (any provider's row for it), or null. */
async function oddsOf(league: string, event: string): Promise<{ details?: string | null; spread?: number | null; overUnder?: number | null } | null> {
  const { rows } = await pool.query("SELECT odds FROM sports_events WHERE league = $1 AND event_id = $2 AND odds IS NOT NULL ORDER BY updated_at DESC LIMIT 1", [league, event]);
  return rows[0]?.odds ?? null;
}

/** The matchup of `away` at `home` in `event`, or null when the provider knows neither team. `base`: a check's stand-in ESPN, for the
 *  game's summary; `fresh`: that summary as new as it comes (a question being started on it), and no Players sheets, which it doesn't read. */
export async function readPickMatchup(league: string, event: string, away: string, home: string, opts: { providers?: SportsProvider[]; base?: string; fresh?: boolean } = {}): Promise<PickMatchup | null> {
  const providers = opts.providers ?? sportsProviders();
  const p = providers[0];
  if (!p) return null;
  const roster = (team: string): Promise<MatchupRosterPlayer[] | null> =>
    p
      .roster(league, team)
      .then((r) =>
        r
          ? r.map((x) => ({
              id: x.id,
              name: x.name,
              ...(x.last ? { last: x.last } : {}),
              position: x.position ?? null,
              photo: x.headshot ?? null,
              jersey: x.jersey ?? null,
              injury: x.injury ? { code: x.injury.code, status: x.injury.status, date: x.injury.date } : (KEPT_OUT[x.group ?? ""] ?? null),
              ...(x.group === "practiceSquad" ? { practice: true } : {}),
            }))
          : null
      )
      .catch(() => null);
  // Each side's season a game (the stats panel's before kickoff: season-averages.ts), where the provider keeps them.
  const season = (team: string) => (p.teamSeason ? p.teamSeason(league, team).catch(() => null) : Promise.resolve(null));
  const asks = asksMost(league);
  const sport = sportOf(league);
  const team = sport instanceof TeamSport ? sport : null;
  const going = asks || (team && !opts.fresh) ? summaryOf(league, event, opts).catch(() => null) : Promise.resolve(null);
  const games = Promise.all([teamSchedule(league, away, { providers }), teamSchedule(league, home, { providers })]);
  const when = whenOf(games, going, event).catch(() => null);
  const who = opts.fresh ? null : whoPlays(p, team, league, event, [away, home], when);
  // (Every player's season in the league: one read every three hours, whoever asks: cache.ts.)
  const seasons = readsSeasons(league) && p.leaders ? p.leaders(league).catch(() => null) : null;
  const [both, ra, rh, odds, va, vh, summary] = await Promise.all([games, roster(away), roster(home), oddsOf(league, event).catch(() => null), season(away), season(home), asks ? going : null]);
  const [sa, sh] = both;
  if (!sa || !sh) return null;
  const sideIn = (s: NonNullable<typeof sa>, r: MatchupRosterPlayer[] | null, v: Awaited<ReturnType<typeof season>>, sheet: ReturnType<typeof playersSheet> | null | undefined) => ({
    season: v,
    id: s.team.id,
    short: s.team.short,
    games: s.games.map((g) => ({ id: g.id, at: g.at, stage: g.stage ?? null, home: g.home, opponent: g.opponent ? { id: g.opponent.id, short: g.opponent.short, abbreviation: g.opponent.abbreviation, color: g.opponent.color, alt: g.opponent.alt } : null, score: g.score, result: g.result, final: g.final, calledOff: g.calledOff })),
    roster: r,
    players: sheet,
  });
  const line = lineOf(odds, [sa.team, sh.team]);
  const positions = (sport?.positions ?? []).map((x) => x.key);
  // Each side's players' projected yards for this game (BACKLOG 551: the most questions' projections), where the league has them.
  const at = onSchedule(both, event)?.at ?? null;
  const rows = await gameWeekRows(league, at ? new Date(at) : null, providers).catch(() => null);
  const players = rows ? playersOf(rows, [{ ...sa.team, roster: ra }, { ...sh.team, roster: rh }]) : [];
  const most = asks ? await mostIn(p, league, event, { at, summary, sides: [sa.team.id, sh.team.id], players, rosters: [ra, rh] }) : null;
  const sheets = who ? await sheetsOf(team, { ...who, summary: going, when, teams: [sa.team.id, sh.team.id], rosters: [ra, rh] }) : null;
  return { ...pickMatchup(event, sideIn(sa, ra, va, sheets?.sides[0]), sideIn(sh, rh, vh, sheets?.sides[1]), line, positions), players, ...(readsSeasons(league) ? { averages: averagesOf(league, (await seasons)?.people ?? null, new Set([...(ra ?? []), ...(rh ?? [])].map((x) => x.id))) } : {}), ...(most ? { most } : {}), ...(sheets?.lineups ? { lineups: sheets.lineups } : {}) };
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
