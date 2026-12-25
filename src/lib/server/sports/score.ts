import { createHmac } from "crypto";
import StateLogic from "@/lib/game/state-logic.js";
import Squares from "@/lib/game/sequence/squares.js";
import Bracket from "@/lib/game/sequence/bracket.js";
import type { BracketField } from "@/lib/game/sequence/bracket";
import type { SportsGameFacts } from "@/lib/game/game-spec";
import type { LeagueState } from "@/lib/game/types";
import type { CategoryDefs } from "@/lib/game/sequence/categories";
import { BoutSport, PLAYOFFS, TeamSport, boutsOf, groupOf, partGame, playoffsFacts, playoffsStart, renamed, sportOf, storedFacts, type PlayWindow, type PlayoffGame, type StatBout, type StoredFinal, type StoredGame, type StoredPeople, type StoredShape, type Stats } from "@/lib/sports";
import { momentFor, momentsKey, type At } from "@/lib/sports/moment-read";
import { pool } from "../db";
import { frozen } from "../request-once";
import { sportsProviders } from "./index";
import { keyOf, liveLines, rowAt, type LiveRow } from "./live-lines";
import { requestSports } from "./request-sports";
import type { SportsProvider } from "./types";
import { ask } from "../ask";
import { once, sharing } from "../request-once";

// A league's sports games as the server reads them (docs/PLAN-start-a-game-gpt.md track L, L3 parts 1 and 3): each episode's game
// or event (a field's, a card's), from the counts saved with it once it was final (finals.ts, sports_events.lines, people and
// shape), in the league's own people. For a game scored by
// stats, each episode's lines by castaway (their derived stats worked out: Sport.full) and each one's position group (their
// roster's, season_cast.role, before the game's: a soccer sub's is "SUB"); the engine's scorer turns them into each holding's
// moments at the game's table (src/lib/game/sequence/stats.js statMoments: L3 part 2 is its hook), and on a card each one's bouts
// (for a table by its bouts' formats: statMoments' boutsOf). For the sports settles, each
// episode's game as the grader reads it (facts.games: answers.js sportsVerdict), as of a viewer's mark: a game they haven't
// marked seen is still to play for them. For a side answer, each episode's sides.
//
// The people: a saved line is the provider's id for its person (ESPN's athlete id), their season_cast row's provider_ids say who,
// and the league's castaway of that name is them. Someone the league's cast doesn't have keeps the provider's id ("espn:4431679"),
// so who has the most is still right when it's nobody's pick.
//
// L8: a league's slate links several games an episode (a day's, a week's, a round's). Its episode's games are each kept apart
// (`slate`, by the provider's event id) as the grader reads one, with each game's lines (`byGame`: a table that scores each game
// on its own, a bonus at 100 yards, adds them up); its `lines` are each castaway's counts over the episode's final games added
// together (a category over a week: the hook's window), derived stats worked out on the sum. `games` and `sides` are an
// episode's one game's: an episode of several has its own in `slate` (the engine lane's hook says how a question names one).
//
// L8 part 1's engine items, part 2: a league's playoffs slate's games, grouped into their series (src/lib/sports/playoffs.ts: each
// game's round from its note, each series' winner the side that took it), are one draw, "playoffs", a series a bout of it
// (`playoffs`: a card's facts, as the grader reads a tennis draw's), as of the mark, for a bracket of the playoffs.

/** A league's sports games, as far as the server knows them. */
export interface LeagueGames {
  /** Each episode's lines (castaway id to counts; a team game's derived stats worked out), for each episode whose game is final
   *  and saved, as far as the mark; an episode of several games (L8), its final ones' counts added up. */
  lines: Map<number, Record<string, Stats>>;
  /** L8: an episode of several games, each final one's lines (event id to castaway id to counts, derived stats worked out). */
  byGame: Map<number, Map<string, Record<string, Stats>>>;
  /** L8: an episode of several games, each one as the grader reads it (event id to its facts), as far as the mark. */
  slate: Map<number, Map<string, SportsGameFacts>>;
  /** Each castaway's position group, where their roster says one (for a table by position; G3 part 3b, a pool of some positions'
   *  players): every castaway's from their season_cast role, else a kept final's position. */
  groups: Record<string, string>;
  /** G3 part 3b: each team's ESPN id by its name, as the season's linked games name it (a castaway's group is their team's name). */
  teamIds: Record<string, string>;
  /** On a card (a fight card, a tennis event's draws), each episode's bouts by castaway, each its own line at its rounds or sets
   *  (statMoments' boutsOf: a table by format). */
  bouts: Map<number, Record<string, StatBout[]>>;
  /** Each episode's game as the grader reads it, as far as the mark (one past it: still to play); an episode of one game. */
  games: Map<number, SportsGameFacts>;
  /** Each episode's sides (the teams' ids), for a side answer; an episode of one game. */
  sides: Map<number, string[]>;
  /** L3 part 2d: the sport's stats as the engine reads them for categories (Sport.categoryDefs: each one's better, group and a
   *  rate's parts), the season's games' sport's. */
  defs: CategoryDefs;
  /** L3 part 2e: a team sport's regulation periods (Sport.periods: halftime's, for squares), or null. */
  periods: number | null;
  /** Lane 6 part 18: its word for them ("quarter"), for How it plays (game-rules.ts), or null. */
  periodWords: { word: string; plural: string } | null;
  /** L3 part 2f: a slate's episodes whose every game is over (final and kept, or off), as far as the mark: its results are in. */
  done: Set<number>;
  /** L3 part 2f part 2: every episode's games by event id (a slate's, or an episode's one), each as the grader reads it as far as
   *  the mark, with its listing (its name, start and sides by name): a question about each game's (AnswerFacts.slate). */
  eachGame: Map<number, Map<string, SportsGameFacts>>;
  /** L8 part 1's engine items, part 2: a playoffs slate's series as one card's bouts (the draw "playoffs"), as far as the mark:
   *  final once the final's series is won. Null for any other season. */
  playoffs: SportsGameFacts | null;
  /** Step 1.1, part 3: the episodes with a game being played whose lines so far are counted in `lines` (live-lines.ts): early. */
  live: Set<number>;
}

/** The season a league plays (its show's slug and season number), or null. */
async function seasonIdOf(state: LeagueState): Promise<string | null> {
  const s = (state.settings ?? {}) as { showId?: string; wikiSeason?: unknown };
  if (!s.showId || s.wikiSeason == null || !Number.isFinite(Number(s.wikiSeason))) return null;
  const { rows } = await ask(pool, "SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2", [s.showId, Number(s.wikiSeason)]);
  return (rows[0]?.id as string | undefined) ?? null;
}

/** Where a game stands for the server: final once its counts are saved (a final without them yet is still being played for
 *  everyone), off once the provider says it's over without a final (postponed, called off). */
function statusOf(r: { state: string | null; final: boolean | null; lines: unknown; starts_at: Date | null }, now: number): SportsGameFacts["status"] {
  if (r.final) return r.lines ? "final" : "in";
  if (r.state === "post") return "off";
  if (r.state === "in") return "in";
  if (r.state === "pre") return "pre";
  return r.starts_at && r.starts_at.getTime() <= now ? "in" : "pre";
}

/** A season's games, cast and slate as leagueGames reads them (stampStats keeps them while its fingerprint holds). */
export interface SeasonRows {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rows: (LiveRow & { note: string | null; best_of: number | null } & Record<string, any>)[];
  cast: { id: string; name: string; role: string | null; provider_ids: Record<string, string> | null }[];
  slated: { stage: string }[];
}

/** The part of the game a league's game is played on (docs/PLAN-make-a-game.md step 1), or null for the whole of it. */
export const partOf = (state: LeagueState): PlayWindow | null => ((StateLogic.gameOf(state) as { part?: PlayWindow } | null)?.part ?? null);

/** A season's linked games, each joined to what's kept of it. */
const linkedGames = (plays: boolean) => `FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
         ${plays ? "LEFT JOIN sports_plays sp ON sp.provider = e.provider AND sp.league = e.league AND sp.event_id = e.event_id" : ""}
        WHERE e.season_id = $1`;
/** A game's row in a word: it moves with any write of the game (updated_at, when it was seen final, its final's lines_at, its line's, its
 *  kept plays') or of how it's linked. */
const rowStamp = (plays: boolean) => `md5(jsonb_build_array(e.name, e.starts_at, e.teams, e.note, e.best_of, f.state, f.final, f.final_at, f.called, f.updated_at, f.lines_at, f.odds_at${plays ? ", sp.kept_at" : ""})::text) AS stamp`;

/** A season's games in one order, whatever was written last (by the episode alone, a week's came as they lay on disk, and each write
 *  shuffled them); `events`, only those. */
async function gameRows(seasonId: string, plays: boolean, events?: string[]): Promise<SeasonRows["rows"]> {
  const { rows } = await pool.query(
    `SELECT e.episode, e.provider, e.league, e.event_id, e.name AS title, e.starts_at, e.teams AS linked, e.note, e.best_of, f.state, f.final, f.final_at, f.teams, f.lines, f.people, f.shape, f.called,
              (f.odds->>'overUnder')::float8 AS line, f.odds_at AS line_at, ${plays ? "sp.plays" : "NULL::jsonb AS plays"}, ${rowStamp(plays)}
         ${linkedGames(plays)}${events ? " AND e.event_id = ANY($2)" : ""} ORDER BY e.episode, e.starts_at, e.event_id COLLATE "C"`,
    events ? [seasonId, events] : [seasonId]
  );
  return rows;
}

/** A season's cast and slate. */
async function seasonPeople(seasonId: string): Promise<Pick<SeasonRows, "cast" | "slated">> {
  const [{ rows: cast }, { rows: slated }] = await Promise.all([
    pool.query("SELECT id, name, role, provider_ids FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL", [seasonId]),
    pool.query("SELECT stage FROM sports_slates WHERE season_id = $1", [seasonId]),
  ]);
  return { cast, slated };
}

/** A season's rows; `plays`, each final game's kept plays too (a part of the game's: only a league with one reads them). */
async function seasonRows(seasonId: string, o: { plays?: boolean } = {}): Promise<SeasonRows> {
  const [rows, people] = await Promise.all([gameRows(seasonId, !!o.plays), seasonPeople(seasonId)]);
  return { rows, ...people };
}

/** A linked game's own key (season_events' primary key, on its season). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rowKey = (r: Record<string, any>) => `${r.episode}|${r.provider}|${r.league}|${r.event_id}`;

/**
 * A season's rows after something moved: each game's stamp is asked for (a few bytes a game), and only the games whose stamp moved are
 * read again; every other row is the one already kept, and with it what's been worked out on it (keptGame). A game on is written every
 * minute or so, and each write had all of the season's box scores read again, about 1.7 MB for an NFL season, by every read of every game
 * on it: 1 to 2 seconds each on the live server, whose database is a trip away (the user, 2026-12-21: a week's picks "took awhile to
 * load in"). A game linked or taken off since: the whole of it, as before.
 */
async function movedRows(seasonId: string, plays: boolean, was: SeasonRows, samePeople: boolean): Promise<SeasonRows> {
  const { rows: now } = await pool.query(`SELECT e.episode, e.provider, e.league, e.event_id, ${rowStamp(plays)} ${linkedGames(plays)}`, [seasonId]);
  const stamps = new Map(now.map((r) => [rowKey(r), r.stamp as string]));
  if (stamps.size !== was.rows.length || was.rows.some((r) => !stamps.has(rowKey(r)))) return seasonRows(seasonId, { plays });
  const moved = [...new Set(was.rows.filter((r) => stamps.get(rowKey(r)) !== r.stamp).map((r) => String(r.event_id)))];
  const [fresh, people] = await Promise.all([moved.length ? gameRows(seasonId, plays, moved) : [], samePeople ? { cast: was.cast, slated: was.slated } : seasonPeople(seasonId)]);
  const by = new Map(fresh.map((r) => [rowKey(r), r]));
  const rows = was.rows.map((r) => by.get(rowKey(r)) ?? r);
  // gameRows' order: a game's start can have moved.
  const at = (r: { starts_at: Date | null }) => r.starts_at?.getTime() ?? Infinity;
  if (moved.length) rows.sort((a, b) => a.episode - b.episode || (at(a) === at(b) ? 0 : at(a) - at(b)) || (String(a.event_id) < String(b.event_id) ? -1 : 1));
  return { rows, ...people };
}

/**
 * A league's sports games, as of `mark` (the viewer's: a game past it is still to play for them; null, as it stands): undefined
 * for a league whose season links no games. `now` is for checks.
 */
export async function leagueGames(state: LeagueState, o: { mark?: number | null; now?: Date; live?: boolean } = {}): Promise<LeagueGames | undefined> {
  const at = await seasonNow(state);
  if (!at) return undefined;
  const data = await keptRows(at.seasonId, !!partOf(state), at.print);
  // `live`: the games being played as they stand too (docs/PLAN-make-a-game.md step 2: a part game's questions are decided the
  // moment its part ends, from the plays), each past `mark` still to play for its viewer as ever.
  const live = o.live ? await liveLines(data.rows).catch(() => null) : null;
  return gamesFrom(state, data, { mark: o.mark, now: o.now, ...(live ? { live: live.games } : {}) });
}

/**
 * leagueGames' working out, from a season's rows. Step 1.1, part 3 (docs/PLAN-sports-ready.md): `live`, the lines so far of games
 * being played (live-lines.ts, by `provider|league|event`), each counted with its episode as a final's lines are, the episode early
 * (`out.live`), and the game itself still being played for the grader (no question settles on it, no matchup is decided by it).
 * `at` (lane 6 part 58, ms): every game as it stood then (live-lines.ts rowAt): one that starts later still to play, one being played
 * then its cut (`live`, a final's too), or nothing of it when it can't be cut.
 */
export function gamesFrom(state: LeagueState, data: SeasonRows, o: { mark?: number | null; now?: Date; live?: Map<string, StoredGame>; at?: At } = {}): LeagueGames | undefined {
  const { rows, cast, slated } = data;
  if (!rows.length) return undefined;
  // Docs/PLAN-make-a-game.md step 1: a game on part of a game scores its one game's part (its plays inside it), decided the moment
  // a play past the part's end is in, live as at the final. Never a slate's (a part is of one game).
  const part = slated.length ? null : partOf(state);
  const now = (o.now ?? new Date()).getTime();
  const mark = o.mark ?? null;
  const who = peopleOf(state, cast);
  // Who's who as renaming reads it (each provider id's castaway), for the kept work of each game (keptGame).
  let whoKey: string | undefined;
  const whoIs = () => (whoKey ??= [...who].map(([k, v]) => `${k}=${v.id}`).join(","));
  const out: LeagueGames = { lines: new Map(), byGame: new Map(), slate: new Map(), groups: {}, teamIds: {}, bouts: new Map(), games: new Map(), sides: new Map(), defs: {}, periods: null, periodWords: null, done: new Set(), eachGame: new Map(), playoffs: null, live: new Set() };
  // L3 part 2f: a slate's episodes with a game not over yet (still to play, being played, or final without its counts kept).
  const open = new Set<number>();
  const slateEps = new Set<number>();
  // L8: a slate's every episode is of several games (one with a single game listed so far too: its shape never changes as more are
  // linked).
  const slate = slated.length > 0;
  // L8 part 1's engine items, part 2: a playoffs slate's every game as the series read it (its note and series length as linked).
  // An event linked to several episodes is one game, its last episode's row (keyed by its id: a later row replaces it).
  // Step 2.7: a full slate's too (its regular season's games name no round, so they're no series of it).
  const playoffs: Map<string, PlayoffGame> | null = slated[0]?.stage === "post" || slated[0]?.stage === "full" ? new Map() : null;
  let row: { note: string | null; best_of: number | null; starts_at: Date | null } | null = null;
  const teamNames = new Map<string, string | null>();
  /** A game's facts: an episode's one, or one of a slate's episode's; with its listing, every episode's by event id (eachGame). */
  let listing: SportsGameFacts["listing"] = undefined;
  const setGame = (n: number, event: string, facts: SportsGameFacts) => {
    if (!out.eachGame.has(n)) out.eachGame.set(n, new Map());
    out.eachGame.get(n)!.set(event, { ...facts, listing });
    if (playoffs && row) playoffs.set(event, { id: event, note: row.note, bestOf: row.best_of, at: row.starts_at ? row.starts_at.toISOString() : null, status: facts.status, sides: facts.sides, episode: n });
    // L3 part 3b: with its listing (its line: an over/under on the game's own line opens with it).
    if (!slate) return void out.games.set(n, { ...facts, listing });
    if (!out.slate.has(n)) out.slate.set(n, new Map());
    out.slate.get(n)!.set(event, facts);
  };
  // An event linked to several episodes (a race weekend's sessions, each a listing's episode: season_events.part) is kept whole,
  // not session by session, so it's scored and settled once, on the last of them; the earlier ones are still being played for the
  // server (never the weekend's places on qualifying's episode, nor its lines twice).
  const lastOf = new Map<string, number>();
  // L3 part 2f: a slate's episode's games with lines, in the rows' order, added up once they're all here (weekLines); the sport's rates.
  const weeks = new Map<number, WeekGames>();
  const rates = new Set<string>();
  const sportOfRows = rows.length ? sportOf(rows[0].league) : null;
  if (sportOfRows) for (const [k, d] of Object.entries(sportOfRows.categoryDefs())) if (d.parts) rates.add(k);
  // G3 part 3b: every castaway's position group from their roster's role (a kept final's position fills in for one with none).
  if (sportOfRows) for (const c of who.values()) {
    const group = groupOf(sportOfRows, c.role);
    if (group && !out.groups[c.id]) out.groups[c.id] = group;
  }
  for (const r of rows) {
    const k = `${r.provider}|${r.league}|${r.event_id}`;
    lastOf.set(k, Math.max(lastOf.get(k) ?? 0, Number(r.episode)));
  }
  for (const r of rows) {
    const n = Number(r.episode);
    row = r;
    // The row's sides with the score it last saw (a final's, before its counts are kept); a game it hasn't seen, the link's.
    const known = ((r.teams ?? r.linked ?? []) as { id: string; score?: number | string | null }[]).map((t) => ({ id: String(t.id), score: Number(t.score) || 0 }));
    const teams = known.map((t) => t.id);
    const named = new Map(((r.linked ?? []) as { id: string; name?: string | null }[]).map((t) => [String(t.id), t.name ?? null]));
    if (playoffs) for (const [id, name] of named) if (!teamNames.get(id)) teamNames.set(id, name);
    for (const [id, name] of named) if (name && !out.teamIds[name]) out.teamIds[name] = id;
    // L3 part 3b: with the latest line read for it (an over/under on the game's own line keeps the one when it opened: answers.ts).
    // Shown away first, then home ("Chiefs at Bills"), as the Who wins? control reads them; the game's own sides keep the provider's order.
    const home = new Set(((r.teams ?? r.linked ?? []) as { id: string; home?: boolean }[]).filter((t) => t.home === true).map((t) => String(t.id)));
    const shown = [...teams].sort((a, b) => Number(home.has(a)) - Number(home.has(b)));
    listing = { league: r.league as string, name: (r.title as string | null) ?? null, startsAt: r.starts_at ? (r.starts_at as Date).toISOString() : null, sides: shown.map((id) => ({ id, name: named.get(id) ?? null })), line: Number.isFinite(r.line) ? (r.line as number) : null, lineAt: r.line_at ? (r.line_at as Date).toISOString() : null };
    if (teams.length && !slate) out.sides.set(n, teams);
    const event = String(r.event_id);
    const sport = sportOf(r.league);
    if (!sport) continue;
    if (!Object.keys(out.defs).length) out.defs = sport.categoryDefs();
    if (out.periods === null && sport instanceof TeamSport) {
      out.periods = sport.periods.regulation;
      out.periodWords = { word: sport.periods.word, plural: sport.periods.plural };
    }
    if (slate) slateEps.add(n);
    if (mark !== null && n > mark) {
      setGame(n, event, { status: "pre", sides: teams.map((id) => ({ id, score: 0 })), lines: {}, teams: {} });
      open.add(n);
      continue;
    }
    const early = Number(r.episode) < (lastOf.get(`${r.provider}|${r.league}|${r.event_id}`) ?? 0);
    const stood = early && statusOf(r, now) === "final" ? "in" : statusOf(r, now);
    // At a viewer's moment (`at`): a game after it is still to play; one being played then is on, its score its cut's or none.
    const at = momentFor(o.at, event);
    const told = at === undefined || stood === "off" ? "whole" : rowAt(r, at);
    const over = told === "cut" && !!o.live?.get(keyOf(r))?.final;
    const was = told === "pre" ? "pre" : told === "cut" && !over && stood === "final" ? "in" : stood;
    // Step 1.1, part 3: a game being played, its lines so far (never a race weekend's earlier session: it's scored on its last). The
    // live feed has it on even when its row, refreshed hourly, still says it's to start.
    const live = (was === "in" || was === "pre") && told !== "pre" && !early ? o.live?.get(keyOf(r)) : undefined;
    const status = live ? "in" : was;
    if (status !== "final" && status !== "off") open.add(n);
    if (status !== "final") {
      // L3 part 3b: a game called off says why (postponed: its makeup, when there is one, a game of its own; cancelled).
      const called = status === "off" && (r.called === "postponed" || r.called === "canceled") ? { called: r.called as "postponed" | "canceled" } : {};
      // Lane 6 part 18: a game being played, its score and the periods it has finished as the live feed has them (Squares pays at a
      // quarter's end while it's on: TeamSport.periodScores, finished periods only), never the row's hourly score.
      const now = live && !live.kind ? { sides: live.sides.map((x) => ({ id: x.id, score: x.score })), ...(live.periods?.length ? { periods: live.periods } : {}) } : null;
      setGame(n, event, { status, sides: status === "pre" || (told === "cut" && !now) ? teams.map((id) => ({ id, score: 0 })) : (now?.sides ?? known), ...(now?.periods ? { periods: now.periods } : {}), lines: {}, teams: {}, ...called });
      if (!live) continue;
      out.live.add(n);
    }
    // The saved final (or a game's lines so far) in the league's people (a team's own ids, its sides, stay as they are).
    const people = (live ? live.people : (r.people ?? {})) as StoredPeople;
    const idOf = (athlete: string) => who.get(`${r.provider}:${athlete}`)?.id ?? `${r.provider}:${athlete}`;
    // Each linked person's provider id by the league's id for them: a question can name a person the provider's way (Make a game).
    const aliases: Record<string, string> = {};
    // Football's list has people its box score hasn't (a receiver nobody threw to: lane 6 part 63), named the same way.
    const kindOf = live ? null : (r.shape as StoredShape | null);
    for (const athlete of [...Object.keys(people), ...(kindOf?.kind === "team" ? (kindOf.played ?? []) : [])]) if (idOf(athlete) !== `${r.provider}:${athlete}`) aliases[idOf(athlete)] = `${r.provider}:${athlete}`;
    const aliased = (f: SportsGameFacts): SportsGameFacts => (Object.keys(aliases).length ? { ...f, aliases } : f);
    for (const [athlete, p] of Object.entries(people)) {
      const c = who.get(`${r.provider}:${athlete}`);
      const group = c ? groupOf(sport, c.role, p.position) : null;
      if (c && group && !out.groups[c.id]) out.groups[c.id] = group;
    }
    // A kept final's own working out (its people renamed, its derived stats) is the same for every league whose people are named alike,
    // and every card made on a season works it out for every game: kept with the season's rows (keptGame).
    const kept = live ? null : keptGame(r, whoIs(), () => renamed(withPlays(storedOf(sport, r.lines as Record<string, Stats>, people, known, r.shape as StoredShape | null), r.plays), idOf));
    const whole = live ? renamed(live, idOf) : kept!.whole;
    let g: StoredFinal = whole;
    if (part && !whole.kind) {
      // Its part's lines and score; without its plays it can't be scored as a part (still being played for the server).
      const pg = partGame(whole, partIn(part, idOf));
      if (!pg) {
        out.live.delete(n);
        setGame(n, event, { status: "in", sides: known, lines: {}, teams: {} });
        continue;
      }
      g = pg.game;
      // Decided mid-game: final for the grader and the stamp (its results are in), never early.
      if (live && pg.decided) {
        out.live.delete(n);
        setGame(n, event, aliased(storedFacts(sport, g, "final")));
      } else if (!live && !pg.decided) {
        setGame(n, event, { status: "in", sides: known, lines: {}, teams: {} });
        continue;
      }
    }
    // The whole game's facts kept with it (keptGame), a part's worked out each time.
    if (!live) setGame(n, event, aliased(kept && g === kept.whole ? (kept.facts ??= frozen(storedFacts(sport, g, "final"))) : storedFacts(sport, g, "final")));
    // A team game's derived stats worked out (total bases); a field's and a card's lines as the phone scores them (statePoints).
    const fullOf = (lines: Record<string, Stats>) => (sport instanceof TeamSport ? Object.fromEntries(Object.entries(lines).map(([id, l]) => [id, sport.full(l)])) : lines);
    // The whole game's (not a part's) kept with it.
    const full = (lines: Record<string, Stats>) => (kept && lines === kept.whole.lines ? (kept.full ??= frozen(fullOf(lines))) : fullOf(lines));
    if (slate) {
      if (!out.byGame.has(n)) out.byGame.set(n, new Map());
      const each = full(g.lines);
      out.byGame.get(n)!.set(event, each);
      const week = weeks.get(n) ?? weeks.set(n, { rows: [], games: [], kept: true, fullOf }).get(n)!;
      week.rows.push(r);
      week.games.push([g.lines, each]);
      week.kept &&= !!kept && g === kept.whole;
      continue;
    }
    out.lines.set(n, full(g.lines));
    if (g.kind === "card") out.bouts.set(n, Object.fromEntries(Object.keys(g.lines).map((id) => [id, boutsOf(g.card, g.byBout, id)])));
  }
  // In the order each week's first game with lines came, as they were set.
  for (const [n, week] of weeks) out.lines.set(n, week.kept ? keptWeek(week.rows, whoIs(), () => weekLines(week, rates)) : weekLines(week, rates));
  for (const n of slateEps) if (!open.has(n)) out.done.add(n);
  if (playoffs) {
    // Its teams by name as linked (a bracket's faces: QuestionView.draw), and its first game's start.
    const games = [...playoffs.values()];
    out.playoffs = { ...playoffsFacts(games), listing: { name: null, startsAt: playoffsStart(games), sides: [...teamNames].map(([id, name]) => ({ id, name })) } };
  }
  return out;
}

/** A slate's episode's games that have lines: each one's own row, its counts and those with its derived stats; `kept`, every one a kept final's. */
interface WeekGames {
  rows: object[];
  games: [Record<string, Stats>, Record<string, Stats>][];
  kept: boolean;
  fullOf: (lines: Record<string, Stats>) => Record<string, Stats>;
}

/** An episode's counts added up: each game's with its derived stats worked out on it (a double-double, a defense's points allowed bracket: L3 part 2f),
 *  and a rate worked out on the counts' sum, never a sum of rates (its raw counts kept apart). */
function weekLines(week: WeekGames, rates: ReadonlySet<string>): Record<string, Stats> {
  const sum: Record<string, Stats> = {};
  const counts: Record<string, Stats> = {};
  for (const [lines, each] of week.games)
    for (const [id, l] of Object.entries(lines)) {
      const had = (sum[id] ??= {});
      for (const [k, v] of Object.entries(l)) had[k] = (had[k] ?? 0) + v;
      const got = (counts[id] ??= {});
      for (const [k, v] of Object.entries(each[id] ?? {})) if (!rates.has(k)) got[k] = (got[k] ?? 0) + v;
    }
  const whole = week.fullOf(sum);
  return Object.fromEntries(Object.entries(counts).map(([id, l]) => [id, { ...l, ...Object.fromEntries(Object.entries(whole[id] ?? {}).filter(([k]) => rates.has(k))) }]));
}

/** Weeks of kept finals, each added up once for everyone named alike, and on the first of its rows as keptGame keeps a game's: every read of a sheet of
 *  picks added up its whole season's box scores, every week of it, to say who won (109 of a read's 125 ms of work on a copy of production, 2026-12-24:
 *  over a second of the live server's one core each time somebody looked). Good while every one of its rows is the one it was made of. */
const keptWeeks = new WeakMap<object, Map<string, { rows: object[]; lines: Record<string, Stats> }>>();
function keptWeek(rows: object[], who: string, make: () => Record<string, Stats>): Record<string, Stats> {
  let byWho = keptWeeks.get(rows[0]);
  if (!byWho) keptWeeks.set(rows[0], (byWho = new Map()));
  const had = byWho.get(who);
  if (had && had.rows.length === rows.length && had.rows.every((r, i) => r === rows[i])) return had.lines;
  const lines = frozen(make());
  byWho.delete(who);
  byWho.set(who, { rows, lines });
  if (byWho.size > KEPT_WHO) byWho.delete(byWho.keys().next().value!);
  return lines;
}

/** A part whose call names players, in the league's own ids for them (its plays are renamed so). */
function partIn(part: PlayWindow, idOf: (athlete: string) => string): PlayWindow {
  const a = part.asks;
  const own = (id: string) => idOf(id.replace(/^[a-z]+:/, ""));
  if (a?.kind === "total" && a.of) return { ...part, asks: { ...a, of: own(a.of) } };
  if (a?.kind === "more") return { ...part, asks: { ...a, of: a.of.map((x) => ({ ...x, id: own(x.id) })) } };
  return part;
}

/**
 * Each provider id's person (`provider:athlete`) with their roster's position: the league castaway linked to their season_cast
 * row (castaway.seasonCastId: two who share a name are two rows, step 1.3), else, for a castaway never linked, by name.
 */
function peopleOf(state: LeagueState, cast: { id: string; name: string; role: string | null; provider_ids: Record<string, string> | null }[]): Map<string, { id: string; role: string | null }> {
  const byName = new Map<string, string>();
  const byRow = new Map<string, string>();
  for (const c of state.castaways ?? []) {
    if (c.seasonCastId) byRow.set(c.seasonCastId, c.id);
    else if (!byName.has(c.name.toLowerCase())) byName.set(c.name.toLowerCase(), c.id);
  }
  const who = new Map<string, { id: string; role: string | null }>();
  for (const c of cast) {
    const id = byRow.get(c.id) ?? byName.get(String(c.name).toLowerCase());
    if (!id) continue;
    for (const [provider, athlete] of Object.entries(c.provider_ids ?? {})) who.set(`${provider}:${athlete}`, { id, role: c.role ?? null });
  }
  return who;
}

/**
 * L3 part 2e: a bracket question's draw for an episode's card (`cls` the draw: tennis's "MS"), as listed now, in the league's people
 * (sequence/bracket.js bracketOf: who's in it, each round's matches and winners so far): the kept final's once it's final (`games`,
 * the grader's, when it has them), else the provider's card as it stands (provider.game: cached an hour until it's final, cache.ts),
 * so an answer made before the event starts is checked against the draw as listed then. Null for an episode with no card linked,
 * or a card with none of that draw. `providers` is for checks. L8 part 1's engine items, part 2: the draw "playoffs" is a league's
 * playoffs slate's series as linked now (leagueGames' `playoffs`, or `playoffs` when the grader has them), whatever the episode.
 */
export async function drawNow(state: LeagueState, episode: number, cls: string, o: { games?: Map<number, SportsGameFacts>; playoffs?: SportsGameFacts | null; providers?: SportsProvider[] } = {}): Promise<BracketField | null> {
  const field = (f: SportsGameFacts | null | undefined) => (f?.bouts ? Bracket.bracketOf(f.bouts, cls) : null);
  // L8 part 1's engine items, part 2: a league's playoffs, its series as linked now (the grader's, when it has them).
  if (cls === PLAYOFFS) {
    // Given (null too: the caller looked), else read now.
    const out = field("playoffs" in o ? o.playoffs : (await leagueGames(state))?.playoffs);
    return out && out.first !== null ? out : null;
  }
  const known = field(o.games?.get(episode));
  if (known && known.first !== null) return known;
  const seasonId = await seasonIdOf(state);
  if (!seasonId) return null;
  const [{ rows }, { rows: cast }] = await Promise.all([
    pool.query("SELECT provider, league, event_id FROM season_events WHERE season_id = $1 AND episode = $2 ORDER BY event_id LIMIT 1", [seasonId, episode]),
    pool.query("SELECT id, name, role, provider_ids FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL", [seasonId]),
  ]);
  const r = rows[0];
  const sport = r ? sportOf(r.league) : null;
  // A check's request through `next dev` asks its stand-in (request-sports.ts; null: none), as live-lines.ts does; else ESPN.
  const asked = requestSports.getStore();
  if (!o.providers && asked === null) return null;
  const p = r ? (o.providers ?? sportsProviders(asked ? { base: asked } : {})).find((x) => x.id === r.provider) : null;
  if (!r || !sport || !(sport instanceof BoutSport) || !p) return null;
  const g = await p.game(r.league, r.event_id);
  if (!g || g.kind !== "card") return null;
  const who = peopleOf(state, cast);
  const f = storedFacts(sport, renamed(g, (athlete) => who.get(`${r.provider}:${athlete}`)?.id ?? `${r.provider}:${athlete}`), g.final ? "final" : "in");
  const out = field(f);
  return out && out.first !== null ? out : null;
}

/** Each kept row's game as gamesFrom works it out (renamed into a league's people, and its lines with their derived stats), by who's who
 *  (the provider ids' castaways): the same for every league named alike, so the cards made on a season (every one on a night a game on
 *  it is being played, since none is kept then: cards.ts `live`) work each game out once. Kept on the row, which lives as long as the
 *  season's rows are kept (keptRows: until a write moves their fingerprint); a few people mappings a row, the oldest let go. Shared by
 *  every league named alike and every later read, and handed out as they are (leagueGames' games, each game's, the lines: the grader's
 *  facts), so frozen for real, never only for the checks: a reader that changed one (a game's sides sorted in place, a line's count)
 *  changed every other league's results and later requests' (the review of the CPU pass, finding 1). A reader that tries now fails.
 *  The freeze reaches the row's own parts too (renamed shares its stat objects, its plays without deltas and its shape's): the rows are
 *  read only, by gamesFrom and live-lines.ts liveLines, neither of which writes one (a sport's `full` copies a line), so a row frozen is
 *  as it was. It costs about 15 ms for all 256 of a copy of production's finals and 0.5 ms for an NFL game's 198 plays (144 ms for a
 *  272-game season), once a kept row: a second league named otherwise walks only its own new objects (the review of the speed fixes,
 *  finding 4). */
const keptGames = new WeakMap<object, Map<string, KeptGame>>();
type KeptGame = { whole: StoredFinal; full?: Record<string, Stats>; facts?: SportsGameFacts };
const KEPT_WHO = 8;
function keptGame(row: object, who: string, make: () => StoredFinal): KeptGame {
  let byWho = keptGames.get(row);
  if (!byWho) keptGames.set(row, (byWho = new Map()));
  const had = byWho.get(who);
  if (had) return had;
  const made: KeptGame = { whole: frozen(make()) };
  byWho.set(who, made);
  if (byWho.size > KEPT_WHO) byWho.delete(byWho.keys().next().value!);
  return made;
}

/** A kept team game with its plays (sports_plays: a part of the game's), when the row read them. */
function withPlays(g: StoredFinal, plays: unknown): StoredFinal {
  return !g.kind && Array.isArray(plays) && plays.length ? { ...g, plays: plays as StoredGame["plays"] } : g;
}

/** A row's kept final as its sport keeps it: a team game's with its sides, a field's or a card's with its shape (one kept as none
 *  has an empty one). */
function storedOf(sport: NonNullable<ReturnType<typeof sportOf>>, lines: Record<string, Stats>, people: StoredPeople, sides: { id: string; score: number }[], shape: StoredShape | null): StoredFinal {
  // A team game's shape is a shootout's goals (L4 part 1a: ESPN's, never in the score) and its periods' ends (L4 part 2).
  if (sport instanceof TeamSport) {
    const t = shape?.kind === "team" ? shape : null;
    const so = t?.shootout ?? {};
    return { final: true, sides: sides.map((s) => (typeof so[s.id] === "number" ? { ...s, shootout: so[s.id] } : s)), ...(t?.periods?.length ? { periods: t.periods } : {}), ...(t?.played ? { played: t.played } : {}), lines, people };
  }
  if (sport instanceof BoutSport) {
    const s = shape?.kind === "card" ? shape : { card: { event: "", bouts: [], field: [] }, byBout: {}, results: [] };
    return { kind: "card", final: true, card: s.card, byBout: s.byBout, results: s.results, lines, people };
  }
  const s = shape?.kind === "field" ? shape : { event: { event: "", field: [], parts: 0, cut: null }, standings: [] };
  return { kind: "field", final: true, event: s.event, standings: s.standings, lines, people };
}

/** A side answer's faces for the window opening at `episode` (a question asked once: the game's first): its game's sides, from
 *  the games the grader read (`games`: facts.games), else read now; null for an episode with no game linked. */
export async function sidesFor(state: LeagueState, episode: number, games?: Map<number, SportsGameFacts>): Promise<Set<string> | null> {
  const sides = games ? games.get(episode)?.sides.map((s) => s.id) : (await leagueGames(state))?.sides.get(episode);
  return sides?.length ? new Set(sides) : null;
}

/** A final game's score as the squares read it (StatsLogic.stamp's `o.games`). */
type GameScore = Pick<SportsGameFacts, "status" | "sides" | "periods">;
/** What a stamp writes (StateLogic.StatsLogic.stamp's `o`). */
type Stamp = { lines: Record<number, Record<string, Stats>>; early: number[]; states: Record<number, Record<string, string>>; bouts: Record<number, Record<string, StatBout[]>>; groups: Record<string, string>; teamIds: Record<string, string>; finals: number[]; defs: CategoryDefs; games: Record<number, GameScore>; periods: number | null; periodWords: { word: string; plural: string } | null; byGame: Record<number, Record<string, Record<string, Stats>>> };
// The league poll reads every 15 s (league-read.ts readyLeague), and a season's kept finals are big (everyone's counts, a game an
// episode): each server instance keeps the last stamp it worked out for a league, with a fingerprint of what it read (32 bytes: the
// season's kept finals, its games called off, its cast's provider ids and positions, the league's castaways), and reads the finals again only when it moves.
// A final is kept once and never written again (finals.ts), so the fingerprint moves exactly when a game is kept or the cast changes.
const stamps = new Map<string, { key: string; stamp: Stamp }>();
const MAX_STAMPS = 200;
const seasons = new Map<string, string>();
// Each season's rows as last read, under the same fingerprint: a live read (step 1.1, part 3) works its stamp out again each time a
// game's answer moves (every 10 s or so while one's on), from these, never the database's again.
const seasonData = new Map<string, { key: string; people: string; data: SeasonRows }>();
const MAX_SEASONS = 20;
// The last live stamp each league's cast worked out, with the live answers it read (their version): every read of a 10 s window
// shares one.
const liveStamps = new Map<string, { key: string; stamp: Stamp }>();

/** A league's games as a stamp writes them (StatsLogic.stamp's `o`). */
function stampOf(g: LeagueGames): Stamp {
  // An episode's one game final (a league's slate's episodes are 2f's: their lines are their final games' already). L3 part 3b:
  // or called off (postponed, cancelled): its results are in, nothing happened (nothing scores, its questions don't count), so
  // the game moves on past it.
  const finals = [...g.games].filter(([, f]) => f.status === "final" || f.status === "off").map(([n]) => n);
  // L3 part 2e: each final game's score, for squares (its sides and each period's end); a called-off one's its status alone (its
  // squares pay nobody: payScore's 'off').
  // Lane 6 part 18: a game being played too (its score and finished periods so far: squares' pays while it's on), only for a copy that
  // counts it (a read with live lines: gamesFrom's `live`).
  const scored = [...finals, ...[...g.live].filter((n) => !finals.includes(n) && g.games.get(n)?.status === "in")];
  const games = Object.fromEntries(scored.map((n) => { const f = g.games.get(n)!; return [n, { status: f.status, sides: f.sides, ...(f.periods ? { periods: f.periods } : {}) }]; }));
  // L3 part 2f: a slate's episode's lines, the week's and each game's (a table scored game by game: byGame). Step 1.1, part 2
  // (docs/PLAN-sports-ready.md): a week in progress too, its games final so far, its results early (StatsLogic.stamp's `early`),
  // so a table moves as each game ends; it's final, and head to head, a race or a cut is decided, once every game in it is over.
  // Part 3: an episode with a game being played counted live (`g.live`), early the same way: a slate's week, or an episode's one game.
  const lines = Object.fromEntries([...g.lines]);
  const early = [...g.lines.keys()].filter((n) => (g.slate.has(n) ? !g.done.has(n) : g.live.has(n)));
  const byGame = Object.fromEntries([...g.byGame].map(([n, m]) => [n, Object.fromEntries(m)]));
  // Lane 6 part 8 (S3's live week): a week in progress, each of its games' state (pre, in, final, off), so a matchup says each
  // starter's to come, live or final. Only for a copy that counts the week (a held one's games all read pre: gamesFrom's mark).
  // An episode of one game says that game's (lane 6 part 64: everyone in it read "hidden" to someone who'd shown it).
  const states = Object.fromEntries(early.map((n) => [n, Object.fromEntries([...(g.slate.get(n) ?? g.eachGame.get(n) ?? [])].map(([event, f]) => [event, f.status]))]));
  return { lines, early, states, bouts: Object.fromEntries(g.bouts), groups: g.groups, teamIds: g.teamIds, finals: [...finals, ...g.done], defs: g.defs, games, periods: g.periods, periodWords: g.periodWords, byGame };
}

/** A season's fingerprint (its finals, links, cast and, for a part of a game, its kept plays), as it stands now. Games read side by
 *  side ask for it once between them, and a request's once for all of it. */
interface Print { key: string; rows: string; people: string; alive: boolean }
const fingerprints = new Map<string, Promise<Print>>();
const fingerprint = (seasonId: string, plays: boolean): Promise<Print> => once(`print:${seasonId}|${plays}`, () => readFingerprint(seasonId, plays));
function readFingerprint(seasonId: string, plays: boolean): Promise<Print> {
  const k = `${seasonId}|${plays}`;
  const going = fingerprints.get(k);
  if (going) return going;
  const ask = (async () => {
    const { rows } = await pool.query(
    `SELECT md5(concat_ws('|',
       (SELECT string_agg(f.event_id || ':' || f.lines_at::text, ',' ORDER BY f.event_id)
          FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
         WHERE e.season_id = $1 AND f.lines_at IS NOT NULL),
       (SELECT string_agg(e.episode || ':' || e.event_id || ':' || coalesce(e.starts_at::text, ''), ',' ORDER BY e.episode, e.event_id) FROM season_events e WHERE e.season_id = $1),
       (SELECT string_agg(f.event_id, ',' ORDER BY f.event_id)
          FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
         WHERE e.season_id = $1 AND f.state = 'post' AND NOT f.final),
       (SELECT string_agg(c.name || ':' || coalesce(c.role, '') || ':' || coalesce(c.provider_ids::text, ''), ',' ORDER BY c.name)
          FROM season_cast c WHERE c.season_id = $1),
       (SELECT string_agg(p.event_id || ':' || p.kept_at::text, ',' ORDER BY p.event_id)
          FROM season_events e JOIN sports_plays p ON p.provider = e.provider AND p.league = e.league AND p.event_id = e.event_id
         WHERE e.season_id = $1 AND $2))) AS key,
       -- What else seasonRows reads that a stamp doesn't: a game being played, its line, how it's linked, who is who. updated_at moves on
       -- every write of a game but its final's (lines_at, above).
       md5(concat_ws('|',
       (SELECT string_agg(concat_ws(':', e.event_id, f.state, f.final, f.updated_at, f.odds_at, e.name, e.teams, e.note, e.best_of), ',' ORDER BY e.episode, e.event_id)
          FROM season_events e LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id WHERE e.season_id = $1),
       (SELECT string_agg(c.id::text, ',' ORDER BY c.id) FROM season_cast c WHERE c.season_id = $1 AND c.provider_ids IS NOT NULL),
       (SELECT string_agg(stage, ',' ORDER BY stage) FROM sports_slates WHERE season_id = $1))) AS rows_key,
       -- Its cast and slate alone (seasonPeople): read again only when they move.
       md5(concat_ws('|',
       (SELECT string_agg(concat_ws(':', c.id, c.name, coalesce(c.role, ''), c.provider_ids), ',' ORDER BY c.id) FROM season_cast c WHERE c.season_id = $1 AND c.provider_ids IS NOT NULL),
       (SELECT string_agg(stage, ',' ORDER BY stage) FROM sports_slates WHERE season_id = $1))) AS people_key,
       EXISTS (SELECT 1 FROM show_seasons WHERE id = $1) AS alive`,
    [seasonId, plays]
  );
    return { key: String(rows[0]?.key), rows: `${rows[0]?.key}|${rows[0]?.rows_key}`, people: String(rows[0]?.people_key), alive: !!rows[0]?.alive };
  })().finally(() => fingerprints.delete(k));
  fingerprints.set(k, ask);
  return ask;
}

/** The season a league plays, and how its games stand: its id kept from the last time it was asked for. A season made again under the same show and number
 *  (one removed and added again; E3's sports tape remaking its run's copy) has a new id: the one kept for it, gone, is looked up again (it stamped nothing,
 *  so a sport's results never came in until a restart). */
async function seasonNow(state: LeagueState): Promise<{ seasonId: string; print: Print } | null> {
  const which = seasonSaid(state);
  const kept = seasons.get(which);
  const seasonId = kept ?? (await seasonIdOf(state));
  if (!seasonId) return null;
  const print = await fingerprint(seasonId, !!partOf(state));
  if (print.alive || !kept) {
    if (print.alive) seasons.set(which, seasonId);
    return { seasonId, print };
  }
  seasons.delete(which);
  return seasonNow(state);
}
const seasonSaid = (state: LeagueState) => ((s) => `${s.showId}/${s.wikiSeason}`)((state.settings ?? {}) as { showId?: string; wikiSeason?: unknown });

/** How a game's season stands, asked for as soon as it's known which game it is, where it's one that will ask: a request keeps it till it's needed. */
export function gamesAhead(state: LeagueState): void {
  const seasonId = seasons.get(seasonSaid(state));
  if (sharing() && seasonId && StateLogic.StatsLogic.reads(state)) fingerprint(seasonId, !!partOf(state)).catch(() => {});
}

/** A season's rows, read again only when its fingerprint moves (272 NFL games' box scores were read and parsed whole for every question
 *  game on every read, 2026-12-17), and then only what moved (movedRows). Nobody changes them. */
async function keptRows(seasonId: string, plays: boolean, print: Print): Promise<SeasonRows> {
  const key = print.rows;
  const dataKey = plays ? `${seasonId}|plays` : seasonId;
  const hit = seasonData.get(dataKey);
  if (hit && hit.key === key) return hit.data;
  const askKey = `${dataKey}|${key}`;
  const going = readingRows.get(askKey);
  if (going) return going;
  const ask = (hit ? movedRows(seasonId, plays, hit.data, hit.people === print.people) : seasonRows(seasonId, { plays }))
    .then((data) => {
      seasonData.delete(dataKey);
      seasonData.set(dataKey, { key, people: print.people, data });
      if (seasonData.size > MAX_SEASONS) seasonData.delete(seasonData.keys().next().value!);
      return data;
    })
    .finally(() => readingRows.delete(askKey));
  readingRows.set(askKey, ask);
  return ask;
}
const readingRows = new Map<string, Promise<SeasonRows>>();

/** For checks: forget every season's rows and what was worked out on them, so the next read reads the whole of it. */
export function forgetSeasonRows() {
  seasonData.clear();
  stamps.clear();
  liveStamps.clear();
}

/** What a game's season has final, as one word: the same while no final of it lands or is put right, whatever the scores of the games being played do. For
 *  what's worked out from finals alone and kept (hub-standing.ts finalStandingAt). Null: it's on no season here. */
export async function finalsPrint(state: LeagueState): Promise<string | null> {
  const id = await seasonIdOf(state);
  const print = id ? await fingerprint(id, false) : null;
  return print?.alive ? `${id}|${print.key}` : null;
}

/**
 * L3 part 2, the engine's hook: a game scored by a sport's stats, its games' lines stamped on `state` in place (StateLogic.StatsLogic
 * .stamp): each final, kept game's lines by castaway on its episode, a card's bouts, the cast's position groups, so the engine's
 * scoring sequence scores them as each holding's moments. Part 2c: a game asking a question a sport's game settles (its final, a
 * stat in it) gets each episode whose game is final (`finals`: its results are in; the grader reads the games themselves,
 * answer-points.ts serverFacts), a game scored by stats those too. As it stands (every final game: the viewer's copy is cut at their
 * mark by the spoiler view, as any result is). Never stored: withLeagueLock leaves the stamped keys out of what it saves. Any other
 * game, or one whose season links no games, is left as it is. Returns the state.
 *
 * Step 1.1, part 3 (docs/PLAN-sports-ready.md): `live`, the games being played counted too, their lines so far (live-lines.ts), as
 * a week in progress. Only for a read whose viewer the season shows everything to (season-games.ts decides): never a write
 * (withLeagueLock), a seat at its own pace or behind, or anyone hiding sports scores. With `at` (lane 6 part 43, ms), each as it
 * stood then, a game over since cut there too (lane 6 part 58; live-lines.ts: a viewer behind live on their own clock, at their
 * moment; season-games.ts decides who may ask).
 */
export async function stampStats(state: LeagueState, o: { live?: boolean; at?: At } = {}): Promise<LeagueState> {
  if (!StateLogic.StatsLogic.reads(state)) return state;
  const at = await seasonNow(state);
  if (!at) return state;
  const { seasonId, print } = at;
  const cast = (state.castaways ?? []).map((c) => `${c.id}:${c.name}`).join(",");
  const partKey = partOf(state) ? `|part:${JSON.stringify(partOf(state))}` : "";
  const key = `${seasonId}|${print.key}|${cast}${partKey}`;
  const id = `${seasonId}|${cast}${partKey}`;
  // The season's rows, read again only when its fingerprint moves (the cast's part of the key is the league's, not the rows').
  const dataOf = () => keptRows(seasonId, !!partOf(state), print);
  let hit = stamps.get(id);
  if (!hit || hit.key !== key) {
    const g = gamesFrom(state, await dataOf());
    if (!g) return state;
    hit = { key, stamp: stampOf(g) };
    stamps.delete(id);
    stamps.set(id, hit);
    if (stamps.size > MAX_STAMPS) stamps.delete(stamps.keys().next().value!);
  }
  // Step 1.1, part 3: the games being played, their lines so far, when this read may have them.
  if (o.live) {
    const data = await dataOf();
    const live = await liveLines(data.rows, o.at === undefined ? {} : { at: o.at }).catch((e) => {
      console.error("[sports] live lines:", e);
      return null;
    });
    if (live || o.at !== undefined) {
      // At a moment, each game as it stood then, the ones over since too (gamesFrom's `at`), with or without a game on.
      const liveKey = o.at === undefined ? `${key}|${live!.version}` : `${print.rows}|${cast}${partKey}|${live?.version ?? ""}@${momentsKey(o.at)}`;
      // A read at a moment (`at`) kept apart from the live one, so neither puts the other out.
      const lid = o.at === undefined ? id : `${id}|at`;
      let lhit = liveStamps.get(lid);
      if (!lhit || lhit.key !== liveKey) {
        const g = gamesFrom(state, data, { ...(live ? { live: live.games } : {}), ...(o.at === undefined ? {} : { at: o.at }) });
        if (g) {
          lhit = { key: liveKey, stamp: stampOf(g) };
          liveStamps.delete(lid);
          liveStamps.set(lid, lhit);
          if (liveStamps.size > MAX_STAMPS) liveStamps.delete(liveStamps.keys().next().value!);
        }
      }
      if (lhit && lhit.key === liveKey) hit = lhit;
    }
  }
  // Each league its own copy of the lines (stamp keeps only its castaways' and the copy is the league's to change); a game of
  // questions, its finals alone (the grader reads the games); the sport's stats' defs only for a game ranked by categories; squares
  // their finals' scores, the sport's periods and each locked episode's digits; a slate's each game's lines beside its week's.
  const { defs, games, periods, periodWords, teamIds, ...lines } = hit.stamp;
  const stamp = StateLogic.SquaresLogic.on(state)
    ? { finals: [...hit.stamp.finals], games: structuredClone(games), periods, periodWords, digits: squareDigits(state) }
    : StateLogic.StatsLogic.on(state)
      ? { ...structuredClone(lines), ...(StateLogic.StatsLogic.categories(state) ? { defs } : {}) }
      : StateLogic.StatsLogic.readsGames(state)
        ? { finals: [...hit.stamp.finals] }
        : {};
  // G3 part 3b: a pool of some teams' or positions' players (PoolLogic), each castaway's position group and the ESPN id of the team
  // they're listed on now (their group's name, as the season's linked games name it).
  const filter = StateLogic.PoolLogic.filter(state);
  if (filter) Object.assign(stamp, { groups: { ...hit.stamp.groups }, ...(Object.keys(teamIds).length ? { teams: teamsOf(state, teamIds) } : {}) });
  return StateLogic.StatsLogic.stamp(state, stamp);
}

/** G3 part 3b: each castaway's team as an ESPN id: the name of the group they're in now (castaway.tribeId) as the linked games name it. */
function teamsOf(state: LeagueState, ids: Record<string, string>): Record<string, string> {
  const named = new Map(Object.entries(ids).map(([name, id]) => [name.toLowerCase(), id]));
  const tribes = new Map((state.tribes ?? []).map((t) => [t.id, t.name]));
  const out: Record<string, string> = {};
  for (const c of state.castaways ?? []) {
    const name = c.tribeId ? tribes.get(c.tribeId) : null;
    const id = name ? named.get(name.toLowerCase()) : undefined;
    if (id) out[c.id] = id;
  }
  return out;
}

/**
 * L3 part 2e: a squares game's digits for each episode that has locked and hasn't kept its own yet (SquaresLogic.toDraw), each drawn
 * from a secret only the server reads and the episode's id (an HMAC: the same every read, and nobody, the phone included, can work
 * them out before the lock, so nobody picks a good number). SquaresLogic.settle keeps them in the league at the next write.
 */
function squareDigits(state: LeagueState): Record<number, { rows: number[][]; cols: number[][] }> {
  const parts = StateLogic.SquaresLogic.parts(state);
  if (!parts) return {};
  const secret = process.env.BETTER_AUTH_SECRET || "gys-squares-dev";
  return Object.fromEntries(StateLogic.SquaresLogic.toDraw(state).map((e: { number: number; id: string }) => [e.number, Squares.digitsOf(createHmac("sha256", secret).update(`squares|${e.id}`).digest("hex"), parts.grid)]));
}
