import { readOdds, type EspnOdds } from "@/lib/sports/matchup";
// One copy of the sports' classes (the index's): `instanceof` reads them alike wherever they're imported from.
import { FieldSport, LiveEvent, TeamSport, feedOf, idOf, sportOf, storedCard, storedField, storedGame, str, type BoutAnswer, type BoutSport, type EspnSummary, type EventFeed, type FieldAnswer, type Play, type StoredCard, type StoredField } from "@/lib/sports";
import type { CalendarStage, CalendarWeek, LeagueCalendar } from "@/lib/sports/slate";
import { INJURY_CODES } from "@/lib/sports/live-status";
import type { DepthSpot, ListedPlayer } from "@/lib/sports/players-sheet";
import { readTeamSeason } from "@/lib/sports/season-averages";
import type { StandingEntry, StandingGroup, Standings, StatKey } from "@/lib/sports/standings";
import type { LeaderField, SportLeaders } from "@/lib/sports/leaders";
import { espnFetch } from "./espn-fetch";
import { SportsUnavailable, type LeagueName, type LeagueTeams, type BoxScore, type Called, type Competitor, type EventState, type Found, type Injury, type League, type LeagueLeaders, type LeaderPerson, type LoggedLine, type Person, type RosterPlayer, type SeasonLine, type SeasonStage, type SportsEvent, type SportsProvider, type StatTable, type Team } from "./types";

// ESPN (docs/PLAN-sports-data.md, docs/HOSTING.md): free, no key, but unofficial and undocumented, with no stated rate limit or
// terms, so it's asked little (every call is cached: cache.ts) and credited in Credits. Three hosts:
//   site.api.espn.com       a league's scoreboard on a day (with its line before a game), a team's roster and schedule, a game's
//                           summary (its box score, and its line in pickcenter)
//   site.web.api.espn.com   search (teams and leagues by name), an athlete's stats by season
//   sports.core.api.espn.com the index of every sport and league, and a football team's own list for a game (who started)
// and, for a field's or a card's final (L3 part 3: eventFinal), the calls the phone's poller makes for it, asked once.
// A league's id is ESPN's own path for it ("baseball/mlb", "australian-football/afl", "soccer/eng.1", "racing/f1"), read from
// its answers (search's sport and league slug, the index's refs), never from a table here. The readers below turn ESPN's
// answers into the provider shapes (types.ts) and are pure, so tests feed them trimmed real answers (tests/sports-espn.test.js).

const SITE = "https://site.api.espn.com";
const WEB = "https://site.web.api.espn.com";
const CORE = "https://sports.core.api.espn.com";
// No URL in it: site.api.espn.com answers 403 to a User-Agent with one (2026-10-27). Refused anyway (2026-12-21), espn-fetch.ts asks
// site.web.api, which serves the same pages.
const UA = { "User-Agent": "GameYourShow/1.0" };
const TIMEOUT_MS = 8000;

/* ESPN's answers, only the parts read. */
interface RawTeam {
  id?: string | number;
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  nickname?: string;
  location?: string;
  abbreviation?: string;
  logo?: string;
  logos?: { href?: string }[];
  color?: string;
  alternateColor?: string;
  isActive?: boolean;
}
interface RawAthlete {
  id?: string | number;
  displayName?: string;
  fullName?: string;
  lastName?: string;
  position?: { displayName?: string; name?: string; abbreviation?: string };
  headshot?: { href?: string } | string;
  jersey?: string;
  /** A roster's: the player's injuries, the latest first (step 1.5). */
  injuries?: { status?: string; date?: string }[];
  /** A roster's (MLB's): every position they've played (step 2.3). */
  positions?: { abbreviation?: string }[];
}
interface RawStatus {
  type?: { state?: string; completed?: boolean; name?: string; shortDetail?: string };
  /** A game on: its period and clock ("6:41"). */
  period?: number;
  displayClock?: string;
}
interface RawCompetitor {
  homeAway?: string;
  team?: RawTeam;
  athlete?: RawAthlete;
  score?: string | number | { displayValue?: string };
  /** A scoreboard's: its points by period once it's begun ({ value: 7, period: 1 }). */
  linescores?: { value?: number | string; displayValue?: string }[];
  winner?: boolean;
  order?: number;
  /** A scoreboard's: each side's records, the season's first ({ type: "total", summary: "6-2" }). */
  records?: { type?: string; summary?: string }[];
}
interface RawCompetition {
  id?: string | number;
  date?: string;
  type?: { abbreviation?: string; name?: string };
  status?: RawStatus;
  competitors?: RawCompetitor[];
  notes?: { headline?: string }[];
  /** A playoff series' record (a scoreboard's and a schedule's): how many games it is at most, each side's wins. */
  series?: { type?: string; totalCompetitions?: number };
  /** The line, on a scoreboard before the game. */
  odds?: RawOdds[];
  /** Who shows it (a scoreboard's): national first, as ESPN lists them ({ market: "national", names: ["FOX"] }). */
  broadcasts?: { market?: string; names?: string[] }[];
  /** False when its time isn't set yet (a flexed game, a playoff's to-be-decided slot): its `date` is the day only. */
  timeValid?: boolean;
  /** Neither team is at home, and where it's played. */
  neutralSite?: boolean;
  venue?: { address?: { city?: string } };
}
/** A sportsbook's line: a scoreboard's `odds[]`, a summary's `pickcenter[]` (read by matchup.ts's readOdds). */
type RawOdds = EspnOdds;
interface RawEvent {
  id?: string | number;
  date?: string;
  name?: string;
  shortName?: string;
  season?: { year?: number; type?: number; slug?: string };
  /** A team schedule's word for the stage (its `season` has only the year). */
  seasonType?: { type?: number };
  status?: RawStatus;
  competitions?: RawCompetition[];
  /** A soccer team's schedule names each game's competition (a club's cups are other leagues). */
  league?: RawLeague;
}
/** A scoreboard's league ("English Premier League", abbreviation "Premier League"; "National Basketball Association", "NBA"). */
interface RawLeague {
  name?: string;
  abbreviation?: string;
  slug?: string;
  /** L8: a bare scoreboard's season now and its calendar: days (ISO instants), or weeks by stage (football's). */
  season?: { year?: number; displayName?: string; type?: { type?: number } };
  calendarType?: string;
  calendar?: (string | { value?: string; entries?: { label?: string; detail?: string; startDate?: string; endDate?: string }[] })[];
}
/** L8: one of a season's types (the core's …/seasons/{year}/types/{n}): its stage and bounds. */
interface RawSeasonType {
  type?: number;
  name?: string;
  startDate?: string;
  endDate?: string;
}
interface RawStatRow {
  athlete?: RawAthlete;
  position?: { displayName?: string; name?: string };
  starter?: boolean;
  stats?: (string | number)[];
}
interface RawStatTable {
  name?: string;
  type?: string;
  labels?: string[];
  totals?: (string | number)[];
  athletes?: RawStatRow[];
}
interface RawSummary {
  header?: { id?: string | number; competitions?: RawCompetition[] };
  boxscore?: { players?: { team?: RawTeam; statistics?: RawStatTable[] }[] };
  pickcenter?: RawOdds[];
  rosters?: { team?: RawTeam; roster?: (RawStatRow & { stats?: { abbreviation?: string; shortDisplayName?: string; displayValue?: string }[] })[] }[];
}


/** A league's id from ESPN's sport and league slugs. */
export const leagueId = (sport: string, league: string) => `${sport}/${league}`;

/** ESPN's status names for a game not played as listed (L3 part 3b: the Yankees' 2026, recorded: STATUS_POSTPONED and
 *  STATUS_CANCELED, each over and not completed; a makeup is an event of its own). */
const CALLED: Record<string, Called> = { STATUS_POSTPONED: "postponed", STATUS_CANCELED: "canceled", STATUS_CANCELLED: "canceled", STATUS_SUSPENDED: "suspended" };

function stateOf(s: RawStatus | undefined): { state: EventState; final: boolean; called: Called | null } {
  const st = s?.type?.state;
  const called = CALLED[s?.type?.name ?? ""] ?? null;
  // A suspended game is finished later as the same game (its event id kept): still being played, whatever ESPN's state says, so
  // it's never read as called off.
  if (called === "suspended") return { state: "in", final: false, called };
  return { state: st === "in" || st === "post" ? st : "pre", final: s?.type?.completed === true, called: called && st === "post" && s?.type?.completed !== true ? called : null };
}

/**
 * The stage of its season an event is in, from ESPN's season slug ("regular-season", "post-season", "preseason"), else its type
 * (1, 2, 3); a soccer league's season has its own slug ("2026-27-english-premier-league"), which says none.
 */
export function stageOf(s: { type?: number; slug?: string } | undefined): SeasonStage | null {
  const slug = s?.slug ?? "";
  if (/^post-?season$/.test(slug)) return "post";
  if (/^regular-?season$/.test(slug)) return "regular";
  if (/^pre-?season$/.test(slug)) return "pre";
  if (slug) return null;
  return s?.type === 3 ? "post" : s?.type === 2 ? "regular" : s?.type === 1 ? "pre" : null;
}

export function readTeam(t: RawTeam): Team {
  const name = str(t.displayName) ?? str(t.name) ?? "";
  const also = [t.shortDisplayName, t.nickname, t.name, t.location].map(str).filter((x): x is string => !!x && x.length >= 3 && x.toLowerCase() !== name.toLowerCase());
  return { id: idOf(t.id), name, also: [...new Set(also)], abbreviation: str(t.abbreviation) };
}

/**
 * A headshot at the size a face is shown (a 160 px square, ~36 KB), through ESPN's own resizer: its full headshots are ~210 KB
 * each, a team's roster megabytes. Any other address as it is.
 */
export function sizedHeadshot(url: string | null): string | null {
  const m = /^https?:\/\/a\.espncdn\.com(\/i\/headshots\/[^?#]+)$/.exec(url ?? "");
  return m ? `https://a.espncdn.com/combiner/i?img=${m[1]}&w=160&h=160&scale=crop` : url;
}

function readPerson(a: RawAthlete, position?: { displayName?: string; name?: string }): Person {
  const shot = typeof a.headshot === "string" ? a.headshot : a.headshot?.href;
  return {
    id: idOf(a.id),
    name: str(a.displayName) ?? str(a.fullName) ?? "",
    ...(str(a.lastName) ? { last: str(a.lastName) } : {}),
    position: str(a.position?.displayName) ?? str(a.position?.name) ?? str(position?.displayName) ?? str(position?.name),
    headshot: sizedHeadshot(str(shot)),
  };
}

function readCompetitor(c: RawCompetitor): Competitor {
  const score = typeof c.score === "object" && c.score ? str(c.score.displayValue) : str(c.score);
  return {
    team: c.team ? readTeam(c.team) : null,
    person: c.athlete ? readPerson(c.athlete) : null,
    home: c.homeAway === "home" ? true : c.homeAway === "away" ? false : null,
    score,
    winner: typeof c.winner === "boolean" ? c.winner : null,
    place: Number.isInteger(c.order) ? (c.order as number) : null,
    record: str((c.records ?? []).find((r) => r.type === "total")?.summary ?? c.records?.[0]?.summary),
    // A team's points by period (lane 6 part 60: a part's call is settled once the part is over). A field's rounds aren't these.
    ...(c.team && Array.isArray(c.linescores) && c.linescores.length ? { by: c.linescores.map((l) => Number(l?.value ?? l?.displayValue) || 0) } : {}),
  };
}

/** Who shows a game, national first (a scoreboard's broadcasts): ["FOX"]; a local one only when there's no national. */
function networksOf(c: RawCompetition | undefined): string[] {
  const all = c?.broadcasts ?? [];
  const national = all.filter((b) => b.market === "national");
  return [...new Set((national.length ? national : all).flatMap((b) => b.names ?? []).map((n) => n.trim()).filter(Boolean))];
}

/** A game on, its period and clock as the scoreboard has them (ESPN's status), or null. */
function clockOfStatus(s: RawStatus | undefined): SportsEvent["clock"] {
  if (s?.type?.state !== "in") return null;
  const period = Number.isInteger(s.period) ? (s.period as number) : null;
  const half = s.type?.name === "STATUS_HALFTIME";
  // How many periods are over (sport.ts periodScores' rule): the one it's in too between periods.
  const between = half || s.type?.name === "STATUS_END_PERIOD" || /^end\b/i.test(s.type?.shortDetail ?? "");
  return { period, display: str(s.displayClock), detail: str(s.type?.shortDetail), half, ...(period === null ? {} : { ended: between ? period : Math.max(0, period - 1) }) };
}

/** A sportsbook's line (src/lib/sports/matchup.ts, shared with the phone's poller). */
export { readOdds };

/**
 * A scoreboard's events (site.api …/scoreboard), or a team's schedule's (site.api …/teams/{id}/schedule: the same events, its
 * stage in `seasonType`, its scores as { value, displayValue }). An event in parts (an F1 weekend) keeps each part's field on
 * the part.
 */
export function readScoreboard(league: string, raw: { events?: RawEvent[]; leagues?: RawLeague[] } | null): SportsEvent[] {
  const out: SportsEvent[] = [];
  // Its league as ESPN names it: the event's own (a soccer schedule's), else the scoreboard's of the same slug.
  const slug = league.split("/").pop();
  const named = (l: RawLeague | undefined): LeagueName | null => {
    const name = str(l?.name) ?? str(l?.abbreviation);
    return name ? { name, short: str(l?.abbreviation) } : null;
  };
  const board = named(raw?.leagues?.find((l) => l.slug === slug) ?? (raw?.leagues?.length === 1 ? raw.leagues[0] : undefined));
  for (const e of raw?.events ?? []) {
    const id = idOf(e.id);
    if (!id) continue;
    const comps = e.competitions ?? [];
    const whole = stateOf(e.status ?? comps[0]?.status);
    const parts =
      comps.length > 1
        ? comps.map((c) => ({ id: idOf(c.id), name: str(c.type?.abbreviation) ?? str(c.type?.name), at: str(c.date), state: stateOf(c.status).state, competitors: (c.competitors ?? []).map(readCompetitor) }))
        : [];
    // An event of parts (a racing weekend's sessions) is over once every part is: ESPN's own status is its last part over's, final
    // from FP1's end with FP2 to the race to come (Mexico City 2026, recorded live).
    const partsOn = parts.some((p) => p.state !== "post");
    out.push({
      id,
      league,
      name: str(e.name) ?? "",
      short: str(e.shortName),
      at: str(e.date) ?? str(comps[0]?.date),
      state: whole.state === "post" && partsOn ? "in" : whole.state,
      final: whole.final && !partsOn,
      called: partsOn ? null : whole.called,
      season: Number.isInteger(e.season?.year) ? (e.season!.year as number) : null,
      stage: stageOf({ ...e.season, type: e.season?.type ?? e.seasonType?.type }),
      note: str(comps[0]?.notes?.[0]?.headline),
      bestOf: comps[0]?.series?.type === "playoff" && Number.isInteger(comps[0].series.totalCompetitions) ? (comps[0].series.totalCompetitions as number) : null,
      competitors: comps.length === 1 ? (comps[0].competitors ?? []).map(readCompetitor) : [],
      parts,
      odds: readOdds(comps[0]?.odds?.[0]),
      networks: networksOf(comps[0]),
      // docs/PLAN-casual-backend.md 1.6: a time not set yet (ESPN's timeValid false): the day is known, the time isn't.
      ...(comps[0]?.timeValid === false ? { tbd: true } : {}),
      ...(comps[0]?.neutralSite && str(comps[0].venue?.address?.city) ? { place: str(comps[0].venue?.address?.city)! } : {}),
      clock: clockOfStatus(e.status ?? comps[0]?.status),
      leagueName: (e.league && (!e.league.slug || e.league.slug === slug) ? named(e.league) : null) ?? board,
    });
  }
  return out;
}

/**
 * L8: a league's season now (a bare scoreboard's league: its year, name, stage and calendar) with its stages' bounds (the core's
 * season types); null when the scoreboard names no season.
 */
export function readCalendar(raw: { leagues?: RawLeague[] } | null, types: RawSeasonType[]): LeagueCalendar | null {
  const l = raw?.leagues?.[0];
  const season = l?.season?.year;
  if (!l || !Number.isInteger(season)) return null;
  const iso = (x: unknown) => (typeof x === "string" && !Number.isNaN(Date.parse(x)) ? x : null);
  const stages: CalendarStage[] = [];
  for (const t of types) {
    const from = iso(t.startDate);
    const to = iso(t.endDate);
    if (!Number.isInteger(t.type) || !from || !to) continue;
    // ESPN's 1 to 3; a soccer league's season is one type of its own number (14308): its whole season (null); the off season (4)
    // and the NBA's play-in (5) are neither.
    stages.push({ stage: stageOf({ type: t.type }) ?? (t.type! > 5 ? null : "other"), type: t.type!, name: str(t.name) ?? "", from, to });
  }
  const days: string[] = [];
  const weeks: CalendarWeek[] = [];
  for (const c of l.calendar ?? []) {
    if (typeof c === "string") {
      if (iso(c)) days.push(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(c)));
      continue;
    }
    const type = Number(c.value);
    for (const w of c.entries ?? []) {
      const from = iso(w.startDate);
      const to = iso(w.endDate);
      if (Number.isInteger(type) && from && to) weeks.push({ type, label: str(w.label) ?? "", detail: str(w.detail), from, to });
    }
  }
  const name = str(l.name) ?? str(l.abbreviation);
  return { season: season!, label: str(l.season?.displayName) ?? String(season), now: l.season?.type?.type ?? 2, stages, days: [...new Set(days)].sort(), weeks, leagueName: name ? { name, short: str(l.abbreviation) } : null };
}

/** Search's teams and leagues (site.web …/search/v2), each with ESPN's league path; anything without one is left out. */
export function readSearch(raw: { results?: { type?: string; contents?: { uid?: string; displayName?: string; sport?: string; defaultLeagueSlug?: string }[] }[] } | null): Found[] {
  const out: Found[] = [];
  for (const r of raw?.results ?? []) {
    if (r.type !== "team" && r.type !== "league") continue;
    for (const c of r.contents ?? []) {
      const name = str(c.displayName);
      const sport = str(c.sport);
      const slug = str(c.defaultLeagueSlug);
      if (!name || !sport || !slug) continue;
      const league = leagueId(sport, slug);
      if (r.type === "league") out.push({ kind: "league", id: league, name, league });
      else {
        const team = /(?:^|~)t:(\d+)/.exec(c.uid ?? "")?.[1];
        if (team) out.push({ kind: "team", id: team, name, league });
      }
    }
  }
  return out;
}

/**
 * A league's teams (site.api …/{sport}/{league}/teams?limit=1000; L7): the active ones, each with its names, logo and colour, and
 * the league's names; null when the answer has no league (ESPN answers an unknown league's list with none).
 */
export function readTeams(league: string, raw: { sports?: { leagues?: (RawLeague & { shortName?: string; teams?: { team?: RawTeam }[] })[] }[] } | null): LeagueTeams | null {
  const l = raw?.sports?.[0]?.leagues?.[0];
  if (!l) return null;
  const name = str(l.name) ?? str(l.abbreviation);
  const teams = (l.teams ?? [])
    .map((x) => x.team)
    .filter((t): t is RawTeam => !!t && t.isActive !== false && !!idOf(t.id))
    .map((t) => ({ ...readTeam(t), color: str(t.color), ...(str(t.alternateColor) && { alt: str(t.alternateColor) }) }));
  return { league, name: name ? { name, short: str(l.abbreviation) ?? str(l.shortName) } : null, teams };
}

/** ESPN's injury statuses' short tags (the fantasy apps' Q, D, O, IR; MLB's injured lists by their days); another as ESPN words it. */

/** A roster's latest injury (step 1.5): `{ code, status, date }` (the codes: live-status.ts INJURY_CODES, shared with a game's
 *  report), or null for none: hockey's lists give everyone fit an "Active", which every row then wore (lane 6 part 63). */
export function injuryOf(i: { status?: string; date?: string } | undefined): Injury | null {
  const status = str(i?.status);
  if (!status || /^active$/i.test(status)) return null;
  return { code: INJURY_CODES[status.toLowerCase()] ?? status, status, date: str(i?.date) };
}

/**
 * A team's roster (site.api …/teams/{id}/roster): grouped by position (baseball) or one list; players only (its coaches are separate).
 * Each one's position is ESPN's abbreviation for it ("QB", "RP", "G"), the sports' own key (sport.ts positionKey): what a lineup's
 * slots, a face's qualifier and a table's position groups read (BACKLOG 221: the name, "Quarterback", fit no slot). Its name only
 * where it gives no abbreviation.
 */
export function readRoster(raw: { athletes?: (RawAthlete & { position?: unknown; items?: RawAthlete[] })[] } | null): RosterPlayer[] {
  const out: RosterPlayer[] = [];
  const seen = new Set<string>();
  const add = (a: RawAthlete, group: string | null) => {
    const p = readPerson(a);
    if (!p.id || !p.name || seen.has(p.id)) return;
    seen.add(p.id);
    // Step 2.3: every position it lists them at (MLB's roster: the ones they've played), for their league's eligibility rule.
    const positions = Array.isArray(a.positions) ? [...new Set(a.positions.map((x) => str(x?.abbreviation)?.toUpperCase()).filter((x): x is string => !!x))] : [];
    out.push({ ...p, position: str(a.position?.abbreviation)?.toUpperCase() ?? p.position, group, jersey: str(a.jersey), injury: injuryOf(a.injuries?.[0]), ...(positions.length ? { positions } : {}) });
  };
  for (const g of raw?.athletes ?? []) {
    if (Array.isArray(g.items)) for (const a of g.items) add(a, str(g.position));
    else add(g, null);
  }
  return out;
}

interface RawDepth {
  depthchart?: { name?: string; positions?: Record<string, { position?: { abbreviation?: string }; athletes?: RawAthlete[] }> }[];
}

/** A team's depth chart (site.api …/teams/{id}/depthcharts): every formation's places ("3WR 1TE", "Base 3-4 D", "Special Teams"), each with
 *  its people first to last and what it says of their health; null for a league without them (college's answer has none). */
export function readDepthChart(raw: RawDepth | null): DepthSpot[] | null {
  const out: DepthSpot[] = [];
  for (const formation of raw?.depthchart ?? []) {
    // Hockey's power play and penalty kill are the same people again, not who starts.
    if (/^(power play|penalty kill)/i.test(formation.name ?? "")) continue;
    for (const spot of Object.values(formation.positions ?? {})) {
      const at = str(spot.position?.abbreviation)?.toUpperCase();
      const people = (spot.athletes ?? []).filter((a) => idOf(a.id)).map((a) => ({ id: idOf(a.id), injury: injuryOf(a.injuries?.[0]) }));
      if (at && people.length) out.push({ at, people });
    }
  }
  return out.length ? out : null;
}

/** ESPN's football positions by id, as its rosters abbreviate them: a game's own list names a position by its address alone. */
const FOOTBALL_POSITIONS: Record<string, string> = { 1: "WR", 4: "C", 7: "TE", 8: "QB", 9: "RB", 10: "FB", 12: "NT", 22: "PK", 23: "P", 29: "CB", 30: "LB", 31: "DE", 32: "DT", 35: "DB", 36: "S", 37: "DL", 39: "LS", 45: "OL", 46: "OT", 47: "G", 73: "G", 78: "LS", 264: "EDGE" };

interface RawGameList {
  entries?: { playerId?: string | number; displayName?: string; jersey?: string; starter?: boolean; didNotPlay?: boolean; valid?: boolean; statistics?: { $ref?: string }; position?: { $ref?: string } }[];
}

/**
 * Who of a team's own list got into its game (lane 6 part 63), or null where the list can't say. ESPN links someone's numbers once
 * they've had a snap on any unit: of the 2,891 it linked on two weeks' NFL lists (2025's Week 15, 2026's Week 14), 2,888 are in the
 * league's snap counts (the other three's names match nobody there), and nobody it didn't link is. `didNotPlay` alone misses most of the inactive. A college list links only whoever is in the
 * box score, and calls its 22 starters alone `valid`; the NFL's says the same of both, so a list where the two differ can't say.
 */
export function readPlayed(raw: RawGameList | null): string[] | null {
  const entries = (raw?.entries ?? []).filter((e) => idOf(e.playerId));
  if (!entries.some((e) => e.statistics) || entries.some((e) => !!e.statistics !== (e.valid === true))) return null;
  return entries.filter((e) => e.statistics && e.didNotPlay !== true).map((e) => idOf(e.playerId));
}

/** A football team's own list for a game (the core's …/competitors/{team}/roster, out around kickoff): everyone it dressed or left out that
 *  day, by surname, with who started and who never got in; null while there's nobody on it. */
export function readGameList(league: string, raw: RawGameList | null): ListedPlayer[] | null {
  const played = readPlayed(raw);
  const out = (raw?.entries ?? []).flatMap((e): ListedPlayer[] => {
    const id = idOf(e.playerId);
    const name = str(e.displayName);
    if (!id || !name) return [];
    const position = FOOTBALL_POSITIONS[/\/positions\/(\d+)/.exec(e.position?.$ref ?? "")?.[1] ?? ""] ?? null;
    const photo = sizedHeadshot(`https://a.espncdn.com/i/headshots/${league.split("/").pop()}/players/full/${id}.png`);
    return [{ id, name, position, jersey: str(e.jersey), photo, started: e.starter === true, sat: e.didNotPlay === true || (!!played && !played.includes(id)) }];
  });
  return out.length ? out : null;
}

/**
 * A game's box score (site.api …/summary): each team's tables in ESPN's own columns. Most sports have `boxscore.players`
 * (baseball's batting and pitching, AFL's one table); soccer's match sheet has each player's stats on `rosters` instead, read
 * as one table whose columns are the stats' abbreviations in the order they first appear. Null when the game has neither.
 */
export function readBoxScore(raw: RawSummary | null): BoxScore | null {
  if (!raw?.header) return null;
  const comp = raw.header.competitions?.[0];
  const { state, final } = stateOf(comp?.status);
  const sides = new Map((comp?.competitors ?? []).filter((c) => c.team).map((c) => [idOf(c.team!.id), readCompetitor(c)]));
  const teams: BoxScore["teams"] = [];
  const side = (t: RawTeam, tables: StatTable[]) => {
    const team = readTeam(t);
    const c = sides.get(team.id);
    teams.push({ team: c?.team ?? team, score: c?.score ?? null, winner: c?.winner ?? null, tables });
  };
  for (const p of raw.boxscore?.players ?? []) {
    if (!p.team) continue;
    const tables = (p.statistics ?? []).map((t) => ({
      name: str(t.name) ?? str(t.type),
      labels: (t.labels ?? []).map((l) => String(l)),
      rows: (t.athletes ?? []).filter((a) => a.athlete).map((a) => ({ person: readPerson(a.athlete!, a.position), values: (a.stats ?? []).map((v) => String(v)), starter: typeof a.starter === "boolean" ? a.starter : null })),
      totals: Array.isArray(t.totals) && t.totals.length ? t.totals.map((v) => String(v)) : null,
    }));
    side(p.team, tables.filter((t) => t.rows.length));
  }
  if (!teams.length) {
    for (const r of raw.rosters ?? []) {
      if (!r.team) continue;
      const labels: string[] = [];
      const lines = (r.roster ?? []).filter((a) => a.athlete).map((a) => {
        const byLabel = new Map<string, string>();
        for (const s of Array.isArray(a.stats) ? a.stats : []) {
          const label = str(s.abbreviation) ?? str(s.shortDisplayName);
          if (!label) continue;
          if (!labels.includes(label)) labels.push(label);
          byLabel.set(label, str(s.displayValue) ?? "");
        }
        return { person: readPerson(a.athlete!, a.position), byLabel, starter: typeof a.starter === "boolean" ? a.starter : null };
      });
      const rows = lines.filter((l) => l.byLabel.size).map((l) => ({ person: l.person, values: labels.map((x) => l.byLabel.get(x) ?? ""), starter: l.starter }));
      side(r.team, rows.length ? [{ name: null, labels, rows, totals: null }] : []);
    }
  }
  if (!teams.some((t) => t.tables.length)) return null;
  return { event: idOf(raw.header.id), state, final, teams, odds: readOdds(raw.pickcenter?.[0]) };
}

/**
 * An athlete's regular-season lines for one season (site.web …/athletes/{id}/stats): every category ESPN shows by default (its
 * regular season), that year's row, its postseason categories ("postseason-batting") left out: they hold the playoff games
 * themselves. A traded player has a row per team.
 */
export function readSeasonStats(raw: { categories?: { name?: string; displayName?: string; labels?: string[]; statistics?: { season?: { year?: number; displayName?: string }; teamSlug?: string; stats?: (string | number)[] }[] }[] } | null, season: number): SeasonLine[] | null {
  if (!raw) return null;
  const out: SeasonLine[] = [];
  for (const c of raw.categories ?? []) {
    const category = str(c.name);
    if (!category || /^post-?season/i.test(category)) continue;
    for (const row of c.statistics ?? []) {
      if (row.season?.year !== season) continue;
      out.push({ category, name: str(c.displayName) ?? category, season: str(row.season.displayName) ?? String(season), labels: (c.labels ?? []).map((l) => String(l)), values: (row.stats ?? []).map((v) => String(v)), team: str(row.teamSlug) });
    }
  }
  return out.length ? out : null;
}

/* A league's leaders (docs/PLAN-player-stats.md 1.1): ESPN's by-athlete statistics, every player's season in every category. */
interface RawLeaderPage {
  requestedSeason?: { year?: number; displayName?: string };
  categories?: { name?: string; names?: string[] }[];
  athletes?: {
    athlete?: { id?: string | number; displayName?: string; shortName?: string; teamId?: string | number; teamShortName?: string; position?: { abbreviation?: string }; headshot?: { href?: string } };
    categories?: { name?: string; values?: (number | string | null)[] }[];
  }[];
}

/** Innings as ESPN writes them (180.1 is 180 and a third) to outs. */
const outsOf = (ip: number) => Math.trunc(ip) * 3 + Math.round((ip - Math.trunc(ip)) * 10);

/** One number from a "category.name" lookup, several added, or innings as outs; null when the source has none of them. */
function fieldValue(f: LeaderField, look: (path: string) => number | null): number | null {
  if (typeof f === "string") return look(f);
  if (Array.isArray(f)) {
    let v: number | null = null;
    for (const p of f) {
      const x = look(p);
      if (x !== null) v = (v ?? 0) + x;
    }
    return v;
  }
  const ip = look(f.from);
  return ip === null ? null : outsOf(ip);
}

const numOf = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "" || v === "-") return null;
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

/**
 * ESPN's by-athlete pages (one ask's, or several asks' for a sport asked by category: the NFL's offense, defense and special teams)
 * read into the sport's keys, each player once (the first ask they're in names them; games played the most any ask says). Only
 * nonzero numbers are kept: the NFL's ~1,800 players come to ~200 KB, from ~25 MB raw.
 */
export function readLeaders(def: SportLeaders["espn"], answers: { games: string; pages: (RawLeaderPage | null)[] }[], at = new Date().toISOString()): LeagueLeaders | null {
  const people = new Map<string, LeaderPerson>();
  let season: { year?: number; displayName?: string } | undefined;
  for (const ask of answers) {
    for (const page of ask.pages) {
      if (!page) continue;
      season ??= page.requestedSeason;
      const names = new Map((page.categories ?? []).map((c) => [str(c.name) ?? "", (c.names ?? []).map(String)]));
      for (const x of page.athletes ?? []) {
        const a = x.athlete;
        const id = a?.id != null ? String(a.id) : null;
        if (!a || !id) continue;
        const values = new Map((x.categories ?? []).map((c) => [str(c.name) ?? "", c.values ?? []]));
        const look = (path: string) => {
          const [cat, name] = path.split(".");
          const i = names.get(cat)?.indexOf(name) ?? -1;
          return i >= 0 ? numOf(values.get(cat)?.[i]) : null;
        };
        const stats: Record<string, number> = {};
        for (const [key, f] of Object.entries(def.fields)) {
          const v = fieldValue(f, look);
          if (v) stats[key] = Math.round(v * 100) / 100;
        }
        const games = look(ask.games) ?? 0;
        const had = people.get(id);
        if (had) {
          had.games = Math.max(had.games, games);
          for (const [k, v] of Object.entries(stats)) had.stats[k] ??= v;
          continue;
        }
        people.set(id, {
          id,
          name: str(a.displayName) ?? id,
          short: str(a.shortName) ?? str(a.displayName) ?? id,
          team: a.teamId != null ? String(a.teamId) : null,
          abbr: str(a.teamShortName),
          position: str(a.position?.abbreviation),
          headshot: sizedHeadshot(str(a.headshot?.href)),
          games,
          stats,
        });
      }
    }
  }
  if (!people.size || !Number.isInteger(season?.year)) return null;
  return { season: season!.year!, label: str(season?.displayName) ?? String(season!.year), people: [...people.values()], at };
}

interface RawGameLog {
  categories?: { name?: string; count?: number }[];
  names?: string[];
  events?: Record<string, { id?: string; week?: number; atVs?: string; gameDate?: string; score?: string; gameResult?: string; opponent?: { abbreviation?: string } }>;
  seasonTypes?: { displayName?: string; categories?: { type?: string; events?: { eventId?: string; stats?: (string | number)[] }[] }[] }[];
}

/**
 * A player's game log (site.web …/athletes/{id}/gamelog) read into the sport's keys: its regular season's games, oldest first.
 * Its names are found as `gameLog` says, else by the by-athlete "category.name" (the log's categories split its names by count),
 * else by name alone in a log without categories; a pair ("2-3" under "fieldGoalsMade-fieldGoalAttempts") is two numbers.
 */
export function readGameLog(def: SportLeaders["espn"], raw: RawGameLog | null): LoggedLine[] | null {
  if (!raw?.names?.length) return null;
  // Each column's category, from the categories' counts in order.
  const catOf: string[] = [];
  for (const c of raw.categories ?? []) for (let i = 0; i < (c.count ?? 0); i++) catOf.push(str(c.name) ?? "");
  const columns = raw.names.map((n, i) => ({ names: String(n).split("-"), cat: catOf[i] ?? null }));
  // A log without categories (the NBA's, the MLB's) names its numbers bare, and a hitter's "hits" isn't a pitcher's: a category of
  // the fields counts only when the log has a name only that category uses ("atBats", "innings"; the NBA's three all do).
  const inLog = new Set(columns.flatMap((c) => c.names));
  const catsOfName = new Map<string, Set<string>>();
  for (const f of Object.values(def.fields)) {
    for (const p of typeof f === "string" ? [f] : Array.isArray(f) ? f : [f.from]) {
      const [cat, name] = p.split(".");
      if (!catsOfName.has(name)) catsOfName.set(name, new Set());
      catsOfName.get(name)!.add(cat);
    }
  }
  const active = new Set([...catsOfName].filter(([name, cats]) => cats.size === 1 && inLog.has(name)).map(([, cats]) => [...cats][0]));
  const regular = (raw.seasonTypes ?? []).find((s) => /regular/i.test(s.displayName ?? "")) ?? null;
  if (!regular) return null;
  const out: LoggedLine[] = [];
  for (const c of regular.categories ?? []) {
    if (c.type && c.type !== "event") continue;
    for (const e of c.events ?? []) {
      const id = e.eventId ? String(e.eventId) : null;
      if (!id) continue;
      const found = new Map<string, number>();
      const bare = new Map<string, number>();
      columns.forEach((col, i) => {
        // Only a pair's value is split ("2-3"): a single number can be negative ("-3" yards).
        const parts = col.names.length > 1 ? String(e.stats?.[i] ?? "").split("-") : [e.stats?.[i]];
        col.names.forEach((n, j) => {
          const v = numOf(parts[j]);
          if (v === null) return;
          if (col.cat) found.set(`${col.cat}.${n}`, v);
          bare.set(n, v);
        });
      });
      const look = (path: string) => {
        if (raw.categories?.length) return found.get(path) ?? null;
        const [cat, name] = path.split(".");
        return active.has(cat) ? (bare.get(name) ?? null) : null;
      };
      const stats: Record<string, number> = {};
      for (const [key, f] of Object.entries(def.fields)) {
        const own = def.gameLog?.[key];
        const v = own ? (found.get(own) ?? bare.get(own) ?? null) : fieldValue(f, look);
        if (v) stats[key] = v;
      }
      const ev = raw.events?.[id];
      const score = str(ev?.score);
      out.push({
        event: id,
        at: str(ev?.gameDate),
        week: typeof ev?.week === "number" ? ev.week : null,
        opponent: str(ev?.opponent?.abbreviation),
        home: ev?.atVs === "vs" ? true : ev?.atVs === "@" ? false : null,
        result: ev?.gameResult ? `${ev.gameResult}${score ? ` ${score}` : ""}` : null,
        stats,
      });
    }
  }
  out.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
  return out;
}

/* A league's standings (the Standings tab): ESPN's `apis/v2` table, groups nested as the league nests them. */
interface RawStat {
  name?: string;
  type?: string;
  value?: number;
  displayValue?: string;
  summary?: string;
}
interface RawStandingNode {
  id?: string | number;
  name?: string;
  abbreviation?: string;
  children?: RawStandingNode[];
  standings?: { seasonDisplayName?: string; entries?: { team?: RawTeam; stats?: RawStat[]; note?: { description?: string; color?: string } }[] };
}

/** Our keys for the numbers the tab can draw, each from the first of ESPN's names or types that the entry has. */
const STAND_KEYS: [StatKey, string[]][] = [
  ["pct", ["winPercent", "winpercent"]],
  ["gb", ["gamesBehind", "gamesbehind"]],
  ["pts", ["points"]],
  ["gp", ["gamesPlayed", "gamesplayed"]],
  ["diff", ["pointDifferential", "pointdifferential"]],
  ["streak", ["streak"]],
  ["l10", ["lasttengames"]],
  ["home", ["home", "homerecord"]],
  ["road", ["road", "awayrecord"]],
  ["div", ["vsdiv", "divisionrecord", "vsdivision"]],
  ["conf", ["vsconf"]],
  ["pf", ["pointsFor", "pointsfor"]],
  ["pa", ["pointsAgainst", "pointsagainst"]],
];

/**
 * ESPN's standings (`/apis/v2/sports/<league>/standings?level=3`) read into the tab's shape: every node with entries a group, its
 * parent the node above it unless that's the league itself (a league of one level has none), and only the numbers the tab draws
 * (the answer is 0.1-6 MB raw; this is a few KB). Null for a league ESPN has no table for.
 */
export function readStandings(league: string, raw: RawStandingNode | null, asOf = new Date().toISOString()): Standings | null {
  if (!raw) return null;
  const groups: StandingGroup[] = [];
  const parents = new Map<string, { id: string; name: string; short: string | null }>();
  let season: string | null = null;
  const walk = (n: RawStandingNode, up: RawStandingNode | null) => {
    const entries = n.standings?.entries ?? [];
    if (entries.length) {
      // A soccer table's season says its name too ("2026-27 English Premier League"): the season alone.
      season ??= str(n.standings?.seasonDisplayName)?.match(/^\d{4}(?:-\d{2,4})?/)?.[0] ?? str(n.standings?.seasonDisplayName);
      const parent = up && up !== raw ? up : null;
      if (parent) parents.set(String(parent.id), { id: String(parent.id), name: str(parent.name) ?? "", short: str(parent.abbreviation) });
      const name = (str(n.name) ?? "").replace(/^\d{4}(?:-\d{2,4})?\s+/, "");
      groups.push({ id: String(n.id ?? n.name), name, short: str(n.abbreviation), parent: parent ? String(parent.id) : null, entries: entries.flatMap((e) => (e.team?.id == null ? [] : [standingOf(e, league)])) });
    }
    for (const c of n.children ?? []) walk(c, n);
  };
  walk(raw, null);
  // A table of people, not teams (racing's drivers), has no rows here.
  for (let i = groups.length - 1; i >= 0; i--) if (!groups[i].entries.length) groups.splice(i, 1);
  if (!groups.length) return null;
  // Two levels only when every group has its conference (college's mix of conferences with and without divisions reads flat).
  const two = groups.every((g) => g.parent);
  return { league, season, parents: two ? [...parents.values()] : [], groups: two ? groups : groups.map((g) => ({ ...g, parent: null })), asOf };
}

function standingOf(e: { team?: RawTeam; stats?: RawStat[]; note?: { description?: string; color?: string } }, league: string): StandingEntry {
  const stats = e.stats ?? [];
  const find = (names: string[]) => names.map((n) => stats.find((s) => s.name === n || s.type === n)).find(Boolean);
  const shown = (s: RawStat | undefined) => str(s?.summary) ?? str(s?.displayValue);
  const num = (names: string[]) => {
    const v = find(names)?.value;
    return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
  };
  const out: StandingEntry["stats"] = {};
  for (const [key, names] of STAND_KEYS) {
    const v = shown(find(names));
    if (v != null && v !== "") out[key] = v;
  }
  const wins = num(["wins"]) ?? 0;
  const losses = num(["losses"]) ?? 0;
  const ties = num(["ties"]);
  const otl = num(["otLosses", "otlosses", "overtimeLosses"]);
  const total = shown(stats.find((s) => s.type === "total" || s.name === "overall"));
  // Soccer's record as its tables say it, wins-draws-losses (ESPN's summary is wins-losses-draws).
  const soccer = league.startsWith("soccer/");
  const record = soccer ? `${wins}-${ties ?? 0}-${losses}` : (total ?? (stats.some((s) => s.name === "wins") ? [wins, losses, ...(otl ? [otl] : ties ? [ties] : [])].join("-") : null));
  const clincher = str(find(["clincher"])?.displayValue)?.toLowerCase() ?? null;
  const t = e.team ?? {};
  return {
    team: String(t.id),
    short: str(t.shortDisplayName) ?? str(t.name) ?? str(t.displayName) ?? String(t.id),
    abbreviation: str(t.abbreviation),
    color: str(t.color), alt: str(t.alternateColor),
    wins: stats.some((s) => s.name === "wins") ? wins : null,
    losses: stats.some((s) => s.name === "losses") ? losses : null,
    seed: num(["playoffSeed", "playoffseed"]),
    rank: num(["rank"]),
    record,
    stats: out,
    clinch: clincher === "e" ? "out" : clincher && /^[xyzw*p]$/.test(clincher) ? "in" : null,
    mark: clincher,
    // Its colour as given, once with its # (ESPN wrote one "##B5E7CE").
    note: e.note?.description ? { text: e.note.description, color: str(e.note.color) ? `#${str(e.note.color)!.replace(/^#+/, "")}` : null } : null,
  };
}

/**
 * One of ESPN's answers: its body, or null for its "none" (404 or 400: no such league, team, game, athlete or event). ESPN not
 * answering, answering otherwise than 2xx, or with something that isn't JSON: SportsUnavailable.
 */
async function answerOf(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await espnFetch(url, { headers: UA, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (e) {
    throw new SportsUnavailable(`ESPN didn't answer (${(e as Error).name})`);
  }
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new SportsUnavailable(`ESPN answered ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new SportsUnavailable("ESPN's answer wasn't JSON");
  }
}

/**
 * A field's or a card's final (L3 part 3), from the calls the phone's poller makes (live-event.ts's feed for its sport: golf's
 * board and leaderboard; a race weekend's board, then its core's lists, statistics and F1's statuses; a tennis event's board; a
 * card's board and FightCenter, then its rounds, each bout's plays and each fighter's statistics), asked once, in the feed's
 * rounds, each answer as answerOf reads it. Final once ESPN says so and the feed has nothing left to ask (a counted series'
 * statistics filled in, a card's settled) and every call answered. Null when ESPN has no such event (a first call's "none", or
 * answers with no event in them); ESPN failing a first call (its board: an outage) is SportsUnavailable; failing a later one (a
 * driver's statistics) keeps what's had as not final, so one call never holds the event up for good (saveFinals keeps it as far
 * as it is once it's old).
 */
async function eventFinal(sport: FieldSport | BoutSport, league: string, event: string, hosts: { site: string; core: string; web: string }): Promise<StoredField | StoredCard | null> {
  const feed = feedOf(sport);
  if (!feed) return null;
  let down: SportsUnavailable | null = null;
  let none = false;
  let short = false;
  const ask = async <A, P extends Play, E, S>(f: EventFeed<A, P, E, S>): Promise<{ answer: A | null; had: A | null; done: boolean; error: string | null }> => {
    const live: LiveEvent<A, P, E, S> = new LiveEvent({
      feed: f,
      league,
      event,
      base: hosts.site,
      core: hosts.core,
      web: hosts.web,
      fetch: async (url) => {
        // A first call (its board; not an optional one, a card's FightCenter) or a later round's.
        const key = Object.entries(live.urls).find(([, u]) => u === url)?.[0];
        const first = key != null && !(f.optional ?? []).includes(key);
        try {
          const body = await answerOf(url);
          if (body === null) {
            if (first) none = true;
            return { ok: false, status: 404, json: async () => ({}) };
          }
          return { ok: true, status: 200, json: async () => body };
        } catch (e) {
          if (first) down ??= e as SportsUnavailable;
          else short = true;
          throw e;
        }
      },
    });
    await live.poll();
    return { answer: live.answer, had: live.answer ?? f.answer(live.had, new Date().toISOString()), done: live.done, error: live.lastError };
  };
  const got = sport instanceof FieldSport ? await ask(feed as EventFeed<FieldAnswer, Play, unknown, unknown>) : await ask(feed as EventFeed<BoutAnswer, Play, unknown, unknown>);
  if (down) throw down;
  if (none || !got.had) return null;
  // Answers with an event the sport's reader couldn't read.
  if (!got.answer) throw new Error(got.error ?? "ESPN's answer couldn't be read");
  const g = sport instanceof FieldSport ? storedField(sport, got.answer as FieldAnswer) : storedCard(sport, got.answer as BoutAnswer);
  return g && { ...g, final: g.final && got.done && !short };
}

/** The index's refs ("http://sports.core.api.espn.com/v2/sports/baseball/leagues/mlb?lang=en") to the slug after `after`. */
const slugsOf = (raw: { items?: { $ref?: string }[] } | null, after: string) =>
  (raw?.items ?? []).map((i) => new RegExp(`/${after}/([^/?]+)`).exec(i.$ref ?? "")?.[1]).filter((x): x is string => !!x);

/**
 * ESPN as a provider. `base` (a check's stand-in, scripts/dev-test/fake-espn.js) answers for all three hosts at one origin;
 * without it, ESPN itself. Not cached: cache.ts's withCache wraps it, and everything in the app asks through that.
 */
export function espn(base?: string): SportsProvider {
  const site = base ?? SITE;
  const web = base ?? WEB;
  const core = base ?? CORE;
  const get = async <T,>(url: string): Promise<T | null> => (await answerOf(url)) as T | null;
  const path = (league: string) => league.split("/").map(encodeURIComponent).join("/");
  // A team's own list for a game: ~28 KB raw; a 404 until ESPN has it.
  const listOf = (league: string, event: string, team: string) => {
    const [sport, slug, id] = [...league.split("/"), event].map(encodeURIComponent);
    return get<RawGameList>(`${core}/v2/sports/${sport}/leagues/${slug}/events/${id}/competitions/${id}/competitors/${encodeURIComponent(team)}/roster`);
  };
  return {
    id: "espn",
    name: "ESPN",
    async leagues(): Promise<League[]> {
      const sports = slugsOf(await get(`${core}/v2/sports?limit=100`), "sports");
      const out: League[] = [];
      for (const sport of sports) {
        for (const slug of slugsOf(await get(`${core}/v2/sports/${encodeURIComponent(sport)}/leagues?limit=1000`), "leagues")) out.push({ id: leagueId(sport, slug), sport, name: null });
      }
      return out;
    },
    async find(text) {
      return readSearch(await get(`${web}/apis/search/v2?query=${encodeURIComponent(text)}&limit=10`));
    },
    async eventsOn(league, date) {
      return readScoreboard(league, await get(`${site}/apis/site/v2/sports/${path(league)}/scoreboard?dates=${date.replace(/-/g, "")}&limit=300`));
    },
    // L8: a month's games at once (ESPN answers a month, "202611", where it refuses a range of days); a month of MLB's is ~400.
    async eventsIn(league, month) {
      return readScoreboard(league, await get(`${site}/apis/site/v2/sports/${path(league)}/scoreboard?dates=${month.replace(/-/g, "")}&limit=1000`));
    },
    async calendar(league) {
      const raw = await get<{ leagues?: RawLeague[] }>(`${site}/apis/site/v2/sports/${path(league)}/scoreboard`);
      const year = raw?.leagues?.[0]?.season?.year;
      if (!raw || !Number.isInteger(year)) return null;
      // Its stages' bounds, one call each (the core lists them as refs, at ESPN's own host: asked at ours).
      const [sport, slug] = league.split("/").map(encodeURIComponent);
      const refs = await get<{ items?: { $ref?: string }[] }>(`${core}/v2/sports/${sport}/leagues/${slug}/seasons/${year}/types?limit=20`);
      const types = await Promise.all(
        (refs?.items ?? []).map((r) => {
          const at = /\/v2\/sports\/[^?]+/.exec(r.$ref ?? "")?.[0];
          return at ? get<RawSeasonType>(`${core}${at}`) : Promise.resolve(null);
        })
      );
      return readCalendar(raw, types.filter((t): t is RawSeasonType => !!t));
    },
    async schedule(league, team, opts = {}) {
      const q = [opts.season ? `season=${opts.season}` : "", opts.type ? `seasontype=${opts.type}` : ""].filter(Boolean).join("&");
      const raw = await get<{ events?: RawEvent[] }>(`${site}/apis/site/v2/sports/${path(league)}/teams/${encodeURIComponent(team)}/schedule${q ? `?${q}` : ""}`);
      return raw ? readScoreboard(league, raw).sort((a, b) => (a.at ?? "").localeCompare(b.at ?? "")) : null;
    },
    async teams(league) {
      return readTeams(league, await get(`${site}/apis/site/v2/sports/${path(league)}/teams?limit=1000`));
    },
    async standings(league) {
      return readStandings(league, await get(`${site}/apis/v2/sports/${path(league)}/standings?level=3`));
    },
    async roster(league, team) {
      const raw = await get<Parameters<typeof readRoster>[0]>(`${site}/apis/site/v2/sports/${path(league)}/teams/${encodeURIComponent(team)}/roster`);
      return raw ? readRoster(raw) : null;
    },
    // ~220 KB raw (each player's links and news), read to ~5 KB.
    async depthChart(league, team) {
      return readDepthChart(await get(`${site}/apis/site/v2/sports/${path(league)}/teams/${encodeURIComponent(team)}/depthcharts`));
    },
    // Read to ~10 KB.
    async gameList(league, event, team) {
      return readGameList(league, await listOf(league, event, team));
    },
    // ~90 KB raw (every category, the opponents' too), read to the ~1 KB the stats panel's rows read.
    async teamSeason(league, team) {
      const raw = await get(`${site}/apis/site/v2/sports/${path(league)}/teams/${encodeURIComponent(team)}/statistics`);
      return raw ? readTeamSeason(raw) : null;
    },
    async boxScore(league, event) {
      return readBoxScore(await get(`${site}/apis/site/v2/sports/${path(league)}/summary?event=${encodeURIComponent(event)}`));
    },
    async game(league, event) {
      const sport = sportOf(league);
      if (!sport) return null;
      if (!(sport instanceof TeamSport)) return eventFinal(sport, league, event, { site, core, web });
      const raw = await get<EspnSummary>(`${site}/apis/site/v2/sports/${path(league)}/summary?event=${encodeURIComponent(event)}`);
      const g = raw ? storedGame(sport, raw) : null;
      if (!g?.final || sport.whoPlayed !== "list") return g;
      // Both teams' lists, or nothing said of who played (one not out yet, or refused): the final is kept without it and says once it's
      // read again (finals.ts, a day on). Everyone with a line got in, whatever a list says.
      const lists = await Promise.all(g.sides.map((s) => listOf(league, event, s.id).then(readPlayed, () => null)));
      return lists.length && lists.every((l) => l) ? { ...g, played: [...new Set([...lists.flatMap((l) => l!), ...Object.keys(g.people), ...Object.keys(g.lines)])] } : g;
    },
    async plays(league, event) {
      const sport = sportOf(league);
      if (!(sport instanceof TeamSport)) return null;
      const raw = await get<EspnSummary>(`${site}/apis/site/v2/sports/${path(league)}/summary?event=${encodeURIComponent(event)}`);
      return raw ? (storedGame(sport, raw, { plays: true })?.plays ?? []) : null;
    },
    async seasonStats(league, athlete, season) {
      return readSeasonStats(await get(`${web}/apis/common/v3/sports/${path(league)}/athletes/${encodeURIComponent(athlete)}/stats?season=${season}`), season);
    },
    // ~25 MB raw for the NFL's three asks (~1 MB gzipped on the wire), read into ~200 KB; asked hours apart at most (cache.ts).
    async leaders(league, season) {
      const def = sportOf(league)?.leaders?.espn;
      if (!def) return null;
      const answers = await Promise.all(
        def.asks.map(async (ask) => {
          const url = (page: number) => `${web}/apis/common/v3/sports/${path(league)}/statistics/byathlete?${ask.category ? `category=${encodeURIComponent(ask.category)}&` : ""}seasontype=2&${season ? `season=${season}&` : ""}isqualified=false&limit=1000&page=${page}`;
          const first = await get<RawLeaderPage & { pagination?: { pages?: number } }>(url(1));
          const more = Math.min(Math.max((first?.pagination?.pages ?? 1) - 1, 0), 2);
          const rest = await Promise.all(Array.from({ length: more }, (_, i) => get<RawLeaderPage>(url(i + 2))));
          return { games: ask.games, pages: [first, ...rest] };
        })
      );
      return readLeaders(def, answers);
    },
    async gameLog(league, athlete) {
      const def = sportOf(league)?.leaders?.espn;
      if (!def) return null;
      return readGameLog(def, await get(`${web}/apis/common/v3/sports/${path(league)}/athletes/${encodeURIComponent(athlete)}/gamelog`));
    },
  };
}
