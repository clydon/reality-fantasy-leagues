// Sports data from providers (docs/PLAN-sports-data.md): one interface every provider answers, so a league's games, rosters,
// box scores and season lines read the same whoever has them. The first build has one provider, ESPN (espn.ts); others (the
// league's own free API, MLB Stats API for the minor leagues) go behind the same interface when a gap shows (docs/BACKLOG.md,
// "Sports data beyond ESPN"). Nothing here knows a sport: a league is whatever the provider calls one, and a box score's
// columns are the provider's own labels (a hitter's `H-AB AB R H RBI`, an AFL player's `D G B T`), so each sport's relevant
// stats come for free. Every call goes through the cache (cache.ts), so a season costs a handful of calls.

import type { StoredFinal, StoredPlay } from "@/lib/sports/final";
import type { DepthSpot, ListedPlayer } from "@/lib/sports/players-sheet";
import type { LeagueCalendar } from "@/lib/sports/slate";
import type { Standings } from "@/lib/sports/standings";
import type { TeamSeason } from "@/lib/sports/season-averages";

/** A league as the provider names it. `id` is the provider's own handle for it (ESPN's "baseball/mlb"). */
export interface League {
  id: string;
  /** The provider's word for the sport ("baseball", "racing"). */
  sport: string;
  /** Its name, when the provider said it in the same answer ("Major League Baseball"). */
  name: string | null;
}

/** What the provider's own search found for some words: a team (in its league) or a league. */
export interface Found {
  kind: "team" | "league";
  /** The team's id in its league (kind "team"); the league's id again (kind "league"). */
  id: string;
  name: string;
  league: string;
}

export interface Team {
  id: string;
  /** Its full name ("Tampa Bay Rays"). */
  name: string;
  /** The names it also goes by, as the provider gives them ("Rays", "Tampa Bay"); never an abbreviation. */
  also: string[];
  abbreviation: string | null;
  /** Its colour as the provider gives it (ESPN's hex, without the #), when a team list said it (L7). */
  color?: string | null;
  /** Its second one, where the provider gives it. */
  alt?: string | null;
}

/** A league's teams (L7: finding a game by team), with the league's names when the provider said them. */
export interface LeagueTeams {
  league: string;
  name: LeagueName | null;
  teams: Team[];
}

export interface Person {
  id: string;
  name: string;
  /** Their last name as the provider gives it ("Gyllenborg" of "John Michael Gyllenborg"; lane 6 part 53), for their surname
   *  (matchup-game.ts surname); left out when it gives none. */
  last?: string | null;
  /** What they play, as the provider says it ("Relief Pitcher", "Goalkeeper"), when it does. */
  position: string | null;
  headshot: string | null;
}

/** One side of a game: a team (a game between two) or a person (a field: a race, a tournament). */
export interface Competitor {
  team: Team | null;
  person: Person | null;
  home: boolean | null;
  score: string | null;
  winner: boolean | null;
  /** Where they finished, for a field (a race's order). */
  place: number | null;
  /** Their season's record as the scoreboard has it ("6-2", "5-3-1"), when it says; an answer cached before has none. */
  record?: string | null;
  /** A team's points by period once it's begun, in order (the scoreboard's); an answer cached before, or a field, has none. */
  by?: number[];
}

/** A league as the provider names it: in full ("English Premier League", "National Basketball Association") and as people say
 *  it ("Premier League", "NBA"). */
export interface LeagueName {
  name: string;
  short: string | null;
}

/** "pre": not started; "in": being played; "post": over (final, or called off). */
export type EventState = "pre" | "in" | "post";
/** L3 part 3b: why a game wasn't played as listed, as the provider's status names it: postponed (its makeup, when there is one, a
 *  game of its own), canceled (never made up), or suspended (stopped, to be finished later: the same game, being played). */
export type Called = "postponed" | "canceled" | "suspended";

/** A sportsbook's line on a game, as the provider shows it (ESPN's DraftKings): an over/under's default line (L1 part 3). */
export interface Odds {
  /** Whose line it is ("DraftKings"). */
  provider: string | null;
  /** The favourite and the spread, as the book writes it ("PHI -2.5"). */
  details: string | null;
  /** The total points (runs, goals) line. */
  overUnder: number | null;
  /** The home side's spread (-2.5: the home side gives 2.5). */
  spread: number | null;
  /** What it pays on each side to win, where it says both (matchup.ts `readOdds`, `edgeOf`). Never shown. */
  money?: { home: number; away: number };
}

/** A season's stages, in order. */
export type SeasonStage = "pre" | "regular" | "post";

/** One part of an event with several (an F1 weekend's practice, qualifying and race), each with its own field and time. */
export interface EventPart {
  id: string;
  /** The provider's short name for it ("FP1", "Qual", "Race"). */
  name: string | null;
  at: string | null;
  state: EventState;
  competitors: Competitor[];
}

/** A game, a race, a match: what an episode of a sport shows. */
export interface SportsEvent {
  id: string;
  league: string;
  /** As the provider names it ("Tampa Bay Rays at Milwaukee Brewers", "MSC Cruises United States Grand Prix"). */
  name: string;
  short: string | null;
  /** When it starts (the first part's start, for an event in parts). */
  at: string | null;
  state: EventState;
  final: boolean;
  /** L3 part 3b: why it wasn't played as listed (over without being played: postponed or canceled; suspended: still being played,
   *  to be finished later), or null; an answer cached before has none. */
  called?: Called | null;
  /** The provider's season year for it (the stats' season). */
  season: number | null;
  /** Which stage of its season it's in, when the provider says: the preseason, the regular season, or the postseason (playoffs,
   *  finals). Coming in is the stage before the season's games (stats.ts). */
  stage: SeasonStage | null;
  /** A note the provider puts on it ("World Series - Game 1"). */
  note: string | null;
  /** L8 part 1's engine items, part 2: a playoff series' most games (ESPN's series.totalCompetitions: best of 7), or null for a
   *  game of no series (the NFL's playoffs, the regular season); an answer cached before has none. */
  bestOf?: number | null;
  competitors: Competitor[];
  /** Its parts, when it has more than one; else empty. */
  parts: EventPart[];
  /** The line on it, while the provider shows one (ESPN's scoreboard: only before the game); else null. */
  odds: Odds | null;
  /** Its league as the provider names it, when its answer says (ESPN's scoreboard, and a soccer team's schedule); an answer
   *  cached before L5 has none. */
  leagueName?: LeagueName | null;
  /** Who shows it, national first ("FOX"), as the scoreboard lists them; an answer cached before has none. */
  networks?: string[];
  /** The city it's played in, where neither team is at home; absent otherwise (or not said). */
  place?: string;
  /** Its time isn't set yet (ESPN's timeValid false): `at` holds its day only. Absent when set (or not said). */
  tbd?: boolean;
  /** While it's on: its period and clock as the scoreboard had them (minutes old: a live read, /api/sports/now, is fresher). */
  clock?: { period: number | null; display: string | null; detail: string | null; half: boolean; /** How many periods are over. */ ended?: number } | null;
}

/** A player on a team's roster (players only: a provider's coaches and staff are left out). */
/** A player's injury as their roster says it now (step 1.5): a short `code` ("Q", "D", "O", "IR"; another status as the provider
 *  words it), its `status` in the provider's words, and when it was noted. */
export interface Injury {
  code: string;
  status: string;
  date: string | null;
}

/** One of a team's roster: its `position` the sport's key, ESPN's abbreviation ("QB"), where the roster gives one (espn.ts readRoster). */
export interface RosterPlayer extends Person {
  /** The roster's own grouping, when it has one ("Pitchers", "Infielders"). */
  group: string | null;
  jersey: string | null;
  /** Their injury now (step 1.5), null when the roster lists none. */
  injury: Injury | null;
  /** Step 2.3: every position the roster lists them at (ESPN's `positions`: the ones they've played, MLB's), as its abbreviations;
   *  left out when it lists none (the NBA's and NHL's rosters). Their league's rule decides which count (sports/index.ts eligibleFor). */
  positions?: string[] | null;
}

/** One table of a team's lines in a game ("batting", "pitching"; one table for a sport with one kind of line). */
export interface StatTable {
  name: string | null;
  /** The provider's column labels, in its order. */
  labels: string[];
  rows: { person: Person; values: string[]; starter: boolean | null }[];
  /** The team's totals in the same columns, when the provider gives them. */
  totals: string[] | null;
}

export interface BoxScore {
  event: string;
  state: EventState;
  final: boolean;
  teams: { team: Team; score: string | null; winner: boolean | null; tables: StatTable[] }[];
  /** The line before the game (ESPN's summary keeps it after, in its pickcenter), when the provider has one. */
  odds?: Odds | null;
}

/** A player's regular-season line in one of the provider's categories ("Batting", "Expanded Batting"). */
export interface SeasonLine {
  /** The provider's key for the category ("career-batting", "expanded-batting"). */
  category: string;
  name: string;
  /** The provider's name for the season ("2026", "2025-26"). */
  season: string;
  labels: string[];
  values: string[];
  /** The team it was for, as the provider names it (a traded player has a line per team). */
  team: string | null;
}

/** One person's regular season in a league (the leaders read, docs/PLAN-player-stats.md 1.1), in the sport's own stat keys. */
export interface LeaderPerson {
  /** The provider's athlete id. */
  id: string;
  name: string;
  /** "J. Coleman". */
  short: string;
  /** Their team's provider id and abbreviation ("7", "DEN"). */
  team: string | null;
  abbr: string | null;
  position: string | null;
  headshot: string | null;
  /** Games played. */
  games: number;
  /** Their season totals by the sport's keys (nonzero only). */
  stats: Record<string, number>;
}

/** A league's regular season, every player's line (compact: a few hundred KB for the NFL's ~1,800). */
export interface LeagueLeaders {
  /** The provider's year for the season (2026; the NBA's 2026-27 is 2027) and its name for it. */
  season: number;
  label: string;
  people: LeaderPerson[];
  /** When the provider was asked (ISO): a viewer hiding a game later than this is told nothing of it (leaders.ts). */
  at: string;
}

/** One game of a player's log (the person's page: form first), in the sport's own stat keys. */
export interface LoggedLine {
  /** The provider's event id. */
  event: string;
  at: string | null;
  /** The league's week, when it plays by weeks. */
  week: number | null;
  /** Their opponent's abbreviation, and whether they were home. */
  opponent: string | null;
  home: boolean | null;
  /** "W", "L", "T", with the score ("24-17"), when final. */
  result: string | null;
  stats: Record<string, number>;
}

/**
 * What every provider answers. A league or event the provider doesn't have is null (or empty), never an error; an error
 * (SportsUnavailable) means the provider itself didn't answer: down, slow, or asking us to slow down.
 */
export interface SportsProvider {
  /** "espn": stored with every link (season_events.provider), so a later provider never reads another's ids. */
  id: string;
  /** For people ("ESPN"), e.g. in Credits. */
  name: string;
  /** Every league it has, from its own index (never a table kept here). */
  leagues(): Promise<League[]>;
  /** Teams and leagues its own search finds for some words ("Tampa Bay Rays", "Formula 1"), best first. */
  find(text: string): Promise<Found[]>;
  /** A league's events on a day (YYYY-MM-DD, the provider's own calendar day). */
  eventsOn(league: string, date: string): Promise<SportsEvent[]>;
  /** L8: a league's events in a month ("YYYY-MM"), for a season's fixtures at once (a slate's rounds). */
  eventsIn(league: string, month: string): Promise<SportsEvent[]>;
  /** L8: a league's season now (its stages' bounds and its calendar of days or weeks), or null when the provider has none. */
  calendar(league: string): Promise<LeagueCalendar | null>;
  /**
   * A team's games in a season, in order (L1 part 3: a matchup's games straight from it), or null when the provider has no such
   * team. `season` is the provider's year for it (ESPN's 2027 for the NBA's 2026-27), `type` its stage (2 the regular season, 3
   * the postseason); without them, the provider's season and stage now.
   */
  schedule(league: string, team: string, opts?: { season?: number; type?: number }): Promise<SportsEvent[] | null>;
  /** A league's standings now (B1's Standings tab: its groups, each team's line), or null when the provider has no table for it. */
  standings(league: string): Promise<Standings | null>;
  /** L7: a league's teams (the active ones), or null when the provider has no such league or no list for it. */
  teams(league: string): Promise<LeagueTeams | null>;
  /** A team's players, or null when the provider has no such team. Can be empty (AFL's rosters on ESPN are). */
  roster(league: string, team: string): Promise<RosterPlayer[] | null>;
  /** A team's depth chart now (a game's Players sheet before the game's own list is out: src/lib/sports/players-sheet.ts), or null for a
   *  league without them. A provider without them leaves it out. */
  depthChart?(league: string, team: string): Promise<DepthSpot[] | null>;
  /** A team's own list for a game: who's in it, who started, who never got in. Null before it's out (around the start). `over`: the game's
   *  final, so it's the last word (its starters corrected, and who sat), kept apart from one read while it was on. */
  gameList?(league: string, event: string, team: string, o?: { over?: boolean }): Promise<ListedPlayer[] | null>;
  /** Each team's player lines in a game, in the provider's own columns, or null when it has none. */
  boxScore(league: string, event: string): Promise<BoxScore | null>;
  /**
   * L3 part 1: a team game as a game scored by stats reads it (src/lib/sports/final.ts StoredGame: everyone's counts in the sport's
   * keys, their teams and positions, the score), from the same summary as its box score. L3 part 3: a field's or a card's event
   * (StoredField, StoredCard: the standings, or the bouts and results, besides), from the calls the phone's poller makes for it.
   * Null when it has none, or its league isn't a sport the app reads.
   */
  game(league: string, event: string, o?: { fresh?: boolean }): Promise<StoredFinal | null>;
  /**
   * A team game's plays as a part of the game reads them (final.ts keptPlays: docs/PLAN-make-a-game.md step 1), read once it's
   * final for a game a part reads (finals.ts), never cached (20 to 70 KB). Null without a box score; a provider without plays
   * leaves it out.
   */
  plays?(league: string, event: string): Promise<StoredPlay[] | null>;
  /**
   * A player's lines for a season's regular season (its year), or null when the provider has none. Never its postseason: that
   * holds the very games a show of the playoffs is showing.
   */
  seasonStats(league: string, athlete: string, season: number): Promise<SeasonLine[] | null>;
  /**
   * Every player's regular season in a league now (docs/PLAN-player-stats.md 1.1: the Players tab, a pick's Stats side), in the
   * sport's keys (its leaders' field map, src/lib/sports/leaders.ts), or null for a league whose sport has no leaders. Read when a
   * screen opens, cached hours (cache.ts), never polled. A provider without league-wide numbers leaves it out. `season`: an earlier one's
   * (its year), for the Players tab before anyone has played in this one (leaders.ts).
   */
  leaders?(league: string, season?: number): Promise<LeagueLeaders | null>;
  /** A team's season a game (the stats panel: src/lib/sports/season-averages.ts): its own numbers and what its opponents did against
   *  it, read when a matchup opens, cached hours (cache.ts). A provider without them leaves it out. */
  teamSeason?(league: string, team: string): Promise<TeamSeason | null>;
  /** A player's games this regular season (1.2: the person's page, form first), oldest first, in the sport's keys; null for none. */
  gameLog?(league: string, athlete: string): Promise<LoggedLine[] | null>;
}

/** The provider didn't answer (down, slow, or 429): the caller tries again later, and the cache serves what it last had. */
export class SportsUnavailable extends Error {}
