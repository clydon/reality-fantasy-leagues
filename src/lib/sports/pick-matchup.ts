import type { MostFacts } from "./game-asks";
import type { PlayersSheet } from "./players-sheet";
import type { ProjectedPlayer } from "./projections";
import type { Stats } from "./sport";
import type { TeamSeason } from "./season-averages";
import { MONEYLINE } from "./matchup";
// A game's matchup for someone picking a winner (docs/design-round/week-pickem-journey.md; the user, 2026-12-06: "matchups have some
// expandable stats; their record, past games, anyone hurt"): the line and total, each side's record, home or away record, last five
// results, points a game and who's hurt, and their meetings this season. Pure: the server's read (src/lib/server/sports/pick-matchup.ts)
// gives it each team's schedule (find.ts teamSchedule), roster (with each player's injury) and the game's line. Records count the
// regular season's finals when the schedule says stages, else every final. Who's hurt is everyone the roster lists with an injury,
// ordered by how bad (out first, then doubtful, questionable, then any other status such as the NBA's day-to-day), then by the sport's
// own list of positions (football's quarterback first): no sport's curated "who matters". Tests: tests/pick-matchup.test.js.

/** A game of a team's schedule, as find.ts lists it (teams.ts ScheduleGame's fields this reads). */
export interface MatchupScheduleGame {
  id: string;
  at: string | null;
  stage?: "pre" | "regular" | "post" | null;
  home: boolean | null;
  opponent: { id: string; short: string; abbreviation: string | null; color?: string | null; alt?: string | null } | null;
  score: [number, number] | null;
  result: "W" | "L" | "T" | null;
  final: boolean;
  calledOff: boolean;
}

/** A player on a team's roster, with their injury as the roster says it now (types.ts RosterPlayer's fields this reads). */
export interface MatchupRosterPlayer {
  id: string;
  name: string;
  /** Their last name as the roster gives it (lane 6 part 53), for their surname; absent when it gives none. */
  last?: string | null;
  position: string | null;
  /** Their headshot, when the roster has one (a face goes with the name). */
  photo?: string | null;
  jersey?: string | null;
  /** `date`: when it was said (ISO). */
  injury: { code: string; status: string; date?: string | null } | null;
  /** On the practice squad: not on the team for a game unless they're called up for it. */
  practice?: boolean;
}

export interface MatchupSideIn {
  id: string;
  short: string;
  games: MatchupScheduleGame[];
  roster: MatchupRosterPlayer[] | null;
  /** Its season a game (the team statistics read), when the provider has it. */
  season?: TeamSeason | null;
  /** Who plays for it in this game (players-sheet.ts playersSheet), where the sport and the reads are to hand. */
  players?: { people: MatchupPlayer[]; sheet: PlayersSheet } | null;
}

export interface MatchupResult {
  event: string;
  at: string | null;
  /** W, L or T, from this team's side. */
  result: "W" | "L" | "T";
  /** This team's score first. */
  score: [number, number];
  home: boolean | null;
  opponent: { id: string; short: string; abbreviation: string | null; color?: string | null; alt?: string | null } | null;
}

export interface MatchupHurt {
  id: string;
  name: string;
  position: string | null;
  photo: string | null;
  /** The short code (O, D, Q, IR, a list's days) and the status in words ("Questionable"). */
  code: string;
  status: string;
}

export interface MatchupSide {
  id: string;
  short: string;
  /** "8-3" ("6-4-1" with a tie); null before any final. */
  record: string | null;
  /** Its record where it plays this game: at home for the home side, away for the away side. */
  where: { home: boolean; record: string } | null;
  /** The last five finals, the newest first. */
  last: MatchupResult[];
  /** Points a game, scored and allowed, to one place; null before any final. */
  points: { scored: number; allowed: number } | null;
  /** Who's hurt, the worst and the sport's first positions first. */
  hurt: MatchupHurt[];
  /** Whether a roster was read (an empty `hurt` then means nobody listed, not unknown). */
  rosterKnown: boolean;
  /** Everyone on its Players sheet (the stats panel's, a tap away), the sport's positions in order then by name: the whole roster, and
   *  whoever the game's own list has besides; empty when unread. */
  roster: MatchupPlayer[];
  /** How that sheet lists them: who starts, the bench, who's out, by the sport's units (players-sheet.ts); null when unread. */
  sheet: PlayersSheet | null;
  /** Its season a game (season-averages.ts), or null without one. */
  season: TeamSeason | null;
}

/** A player on a side's roster as the Players sheet shows them: face, surname and number, position, and an injury's code and words. */
export interface MatchupPlayer {
  id: string;
  name: string;
  /** Their last name as the roster gives it (lane 6 part 53), for their surname; absent when it gives none. */
  last?: string | null;
  position: string | null;
  photo: string | null;
  jersey: string | null;
  code: string | null;
  status: string | null;
  /** Said since the game began (hurt in it): not shown to someone its score is held from, or who's behind live. */
  since?: true;
}

export interface PickMatchup {
  event: string;
  /** The line: the favorite's side and points, "even", or null with none out; the total (over/under) when there is one. */
  line: { favorite: string | null; by: number | null; even: boolean; total: number | null } | null;
  /** Each side's players' projected yards for this game, where the league has projections (lib/sports/projections.ts playersOf). */
  players?: ProjectedPlayer[];
  /** What everybody on the two of them makes a game this season, by their id, for a sport whose questions ask by it (pace-breaks.ts averagesOf): empty where nobody says. */
  averages?: Record<string, Stats>;
  /** Who each of the matchup screen's most questions is between (ask-people.ts), before it starts; absent once it has, and for a sport
   *  that asks none. */
  most?: MostFacts[];
  /** Who plays may change within minutes: "late", ESPN was slow to say, so ask again in a moment; "due", the game's own list comes out
   *  any time from an hour before it starts. */
  lineups?: "late" | "due";
  /** Away first, home second. */
  sides: [MatchupSide, MatchupSide];
  /** Their finals against each other this season, the newest first: the winner's id (null for a tie) and the score, winner first. */
  meetings: { event: string; at: string | null; winner: string | null; score: [number, number] }[];
}

/** How bad an injury is, worst first (the codes: live-status.ts INJURY_CODES; a list's IL10 and the like count as a list). */
const SEVERITY = (code: string) => (code === "O" || code === "IR" || code === "PUP" || /^IL\d+$/.test(code) ? 0 : code === "D" ? 1 : code === "Q" ? 2 : 3);

const finals = (games: MatchupScheduleGame[]) => {
  const done = games.filter((g) => g.final && !g.calledOff && g.result && g.score);
  return done.some((g) => g.stage) ? done.filter((g) => g.stage === "regular" || g.stage === "post") : done;
};
const regular = (games: MatchupScheduleGame[]) => (games.some((g) => g.stage) ? games.filter((g) => g.stage === "regular") : games);
const recordOf = (games: MatchupScheduleGame[]): string | null => {
  if (!games.length) return null;
  const n = (r: string) => games.filter((g) => g.result === r).length;
  const t = n("T");
  return `${n("W")}-${n("L")}${t ? `-${t}` : ""}`;
};
const time = (g: { at: string | null }) => (g.at ? Date.parse(g.at) : 0);

/** The line from the book's words ("KC -3.5", "EVEN") and its numbers, read against the two sides' abbreviations. */
export function lineOf(odds: { details?: string | null; spread?: number | null; overUnder?: number | null } | null, sides: { id: string; abbreviation?: string | null; short?: string | null }[]): PickMatchup["line"] {
  if (!odds) return null;
  const total = typeof odds.overUnder === "number" && Number.isFinite(odds.overUnder) ? odds.overUnder : null;
  const d = (odds.details ?? "").trim();
  if (/^(even|pk|pick|pick'?em)$/i.test(d) || odds.spread === 0) return { favorite: null, by: null, even: true, total };
  const m = /^(.+?)\s+-(\d+(?:\.\d+)?)$/.exec(d);
  const who = m?.[1].toLowerCase();
  const fav = who ? sides.find((s) => [s.abbreviation, s.short].some((x) => x?.toLowerCase() === who)) : null;
  if (!fav && total === null) return null;
  // A moneyline ("WSH -155", hockey's and baseball's) names the favourite, never by how many (matchup.ts MONEYLINE).
  return { favorite: fav?.id ?? null, by: fav && m && Number(m[2]) < MONEYLINE ? Number(m[2]) : null, even: false, total };
}

/**
 * The matchup: each side's season from its schedule (finals only, never the game itself), its roster's injuries, their meetings and
 * the line. `positions`: the sport's positions in its own order (sport.positions' keys), for who's hurt.
 */
export function pickMatchup(event: string, away: MatchupSideIn, home: MatchupSideIn, line: PickMatchup["line"], positions: string[] = []): PickMatchup {
  const rank = (p: string | null) => {
    const i = p ? positions.indexOf(p.toUpperCase()) : -1;
    return i < 0 ? positions.length : i;
  };
  const side = (s: MatchupSideIn, atHome: boolean): MatchupSide => {
    const played = finals(s.games).filter((g) => g.id !== event);
    const season = regular(played);
    const where = season.filter((g) => g.home === atHome);
    const last = [...played].sort((a, b) => time(b) - time(a)).slice(0, 5);
    const sums = season.reduce((t, g) => ({ f: t.f + g.score![0], a: t.a + g.score![1] }), { f: 0, a: 0 });
    const hurt = (s.roster ?? [])
      .filter((p) => p.injury)
      .map((p) => ({ id: p.id, name: p.name, position: p.position, photo: p.photo ?? null, code: p.injury!.code, status: p.injury!.status }))
      .sort((a, b) => SEVERITY(a.code) - SEVERITY(b.code) || rank(a.position) - rank(b.position) || a.name.localeCompare(b.name));
    return {
      id: s.id,
      short: s.short,
      record: recordOf(season),
      where: where.length ? { home: atHome, record: recordOf(where)! } : null,
      last: last.map((g) => ({ event: g.id, at: g.at, result: g.result!, score: g.score!, home: g.home, opponent: g.opponent })),
      points: season.length ? { scored: Math.round((sums.f / season.length) * 10) / 10, allowed: Math.round((sums.a / season.length) * 10) / 10 } : null,
      hurt,
      rosterKnown: s.roster !== null,
      roster:
        s.players?.people ??
        (s.roster ?? [])
          .map((p) => ({ id: p.id, name: p.name, ...(p.last ? { last: p.last } : {}), position: p.position, photo: p.photo ?? null, jersey: p.jersey ?? null, code: p.injury?.code ?? null, status: p.injury?.status ?? null }))
          .sort((a, b) => rank(a.position) - rank(b.position) || a.name.localeCompare(b.name)),
      sheet: s.players?.sheet ?? null,
      season: s.season ?? null,
    };
  };
  const meetings = finals(away.games)
    .filter((g) => g.id !== event && g.opponent?.id === home.id)
    .sort((a, b) => time(b) - time(a))
    .map((g) => {
      const [a, h] = g.score!;
      const winner = g.result === "W" ? away.id : g.result === "L" ? home.id : null;
      return { event: g.id, at: g.at, winner, score: [Math.max(a, h), Math.min(a, h)] as [number, number] };
    });
  return { event, line, sides: [side(away, false), side(home, true)], meetings };
}
