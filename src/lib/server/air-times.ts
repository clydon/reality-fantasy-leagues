import type { Pool, PoolClient } from "pg";
import type { LeagueState } from "@/lib/game/types";
import StateLogic from "@/lib/game/state-logic.js";
import * as Air from "@/lib/game/air-schedule.js";
import { markedStart } from "@/lib/game/day-only";
import * as Spec from "@/lib/game/game-spec";
import { byesOf, gameLocksOf, locksOf, type Closes } from "@/lib/sports/locks";
import { paceBegun, paceBy, paceFloor, paceHours, playoffsEndBefore, windowOpenedAt, type PlayWindow, type WindowPlay } from "@/lib/sports";
import { liveLines, type LiveRow } from "./sports/live-lines";
import { seenTo } from "./sports/places";
import { playoffsOver, teamInPlayoffs, type PlayoffGame } from "@/lib/sports/playoffs";
import { stampCardChoices } from "./card-choices";
import { stampVoteRecords } from "./vote-records";
import { stampSecretRoles } from "./secret-roles";
import { stampTwists } from "./twists";
import { stampHostCards } from "./host-cards";
import { DEFAULT_RUNTIME_MIN } from "./schedule";
import { ask } from "./ask";
import { pool } from "./pool";
import { sharing } from "./request-once";

// Stamps each episode with when it airs (ep.airsAt), from the league's season schedule in the
// catalog (show_seasons' premiere/air time/zone, overridden by the wiki's own per-episode dates --
// the same clock auto-research and reminders run on). Lineups and Eliminator Pool picks lock at that
// moment (StateLogic.ActiveRosterLogic.isLineupLocked / PickEmLogic.setPick), so it's stamped both
// on every write (withLeagueLock, before the mutation is validated) and on every read.
//
// A catching-up league is left unstamped: it plays at its own pace, so the broadcast's clock means
// nothing to it -- its episodes lock when their results are revealed. So is a league whose season
// isn't in the catalog or has no schedule.
//
// Step A14 part 4: `leagueId` (the game's), for a game with secret roles: dealt once it has started and stamped once revealed
// (secret-roles.ts), after the air times its start reads. Left out (a caller with no league to name), none are stamped. Part 5: the
// top scorer's twist, each closed episode's filed and stamped (twists.ts), last: its close reads the air times, its chooser the
// game's walk with the vote records and roles stamped. Part 6: a rotating host's card, each episode's filed once the host's time is
// up and stamped (host-cards.ts), after the air times its close reads.
export async function stampAirTimes(db: Pool | PoolClient, state: LeagueState, leagueId?: string): Promise<void> {
  // The schedule every stamp below reads, asked now, beside the first of them (a request's reads only: it's there for stampAirs).
  const { showId, wikiSeason } = state.settings ?? {};
  if (db === pool && sharing() && showId && wikiSeason != null) airRows(db, showId, wikiSeason).catch(() => {});
  // Step A11 part 4: head to head's playoffs at the season's end read its length (stampSeasonLength, below).
  await stampSeasonLength(db, state);
  // Step 2.7: a sport's game with no end of its own (through the final) ends with its season, once that's over (stampSeasonLast).
  await stampSeasonLast(db, state);
  // Step C7 part 2: a card the bot chooses, each episode's choice as it stood when the card came out (card-choices.ts), by the
  // broadcast's clock, so a league at its own pace has it too.
  await stampCardChoices(db, state);
  // Step A14 part 3: a bounty, who voted for whom in each episode the league has results for, as research says it (vote-records.ts).
  await stampVoteRecords(db, state);
  await stampAirs(db, state);
  // docs/PLAN-story-games.md: a story's episodes that have aired, on a game that asks about each.
  await stampBeen(db, state);
  await stampSecretRoles(db, state, leagueId);
  await stampHostCards(db, state, leagueId);
  await stampTwists(db, state, leagueId);
}

/** A season's schedule as its games' air times are stamped from it. */
const airRows = (db: Pool | PoolClient, showId: string, wikiSeason: number) =>
  ask(
    db,
    `SELECT ss.id AS season_id, to_char(ss.premiere_date, 'YYYY-MM-DD') AS premiere_date, to_char(ss.air_time, 'HH24:MI') AS air_time, ss.air_tz,
            sad.air_dates AS wiki_air_dates, sad.runtimes, ss.episode_minutes, ss.release, s.kind = 'sport' AS sport, ss.status = 'completed' AS over, ss.episode_count
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       -- The wiki's dates with research-confirmed starts over them (0067): a week off moves the locks too.
       LEFT JOIN season_air_dates sad ON sad.season_id = ss.id
      WHERE s.slug = $1 AND ss.season_number = $2`,
    [showId, wikiSeason]
  );

/** Each of a season's games' teams, as they're linked (stampPlaying). */
const playingRows = (db: Pool | PoolClient, seasonId: string) => ask(db, "SELECT episode, teams FROM season_events WHERE season_id = $1 AND teams IS NOT NULL", [seasonId]);

/** What a game's stamps will ask of its season, asked for as soon as it's known which game it is: a request keeps them till they're needed. */
export function airsAhead(state: LeagueState, seasonId: string): void {
  const { showId, wikiSeason } = state.settings ?? {};
  if (!sharing() || !showId || wikiSeason == null) return;
  airRows(pool, showId, wikiSeason).catch(() => {});
  if (StateLogic.AnswerLogic.questions(state).length) playingRows(pool, seasonId).catch(() => {});
}

/**
 * docs/PLAN-story-games.md: each episode of a story that's aired, on a game that asks about each ("Will we see it?"), as one that's been (`ep.been`): nobody goes home in a story,
 * so no results come and none are waited for. By the broadcast's clock whatever the game's pace (whoever hasn't seen it has it taken out of their copy: the spoiler view), a season
 * that's over all of them. An episode the game has no row for yet gets one, the same each time it's read.
 */
async function stampBeen(db: Pool | PoolClient, state: LeagueState): Promise<void> {
  state.episodes.forEach((ep) => delete ep.been);
  if (!StateLogic.AnswerLogic.questions(state).some(Spec.isSee)) return;
  const { showId, wikiSeason } = state.settings ?? {};
  if (!showId || wikiSeason == null) return;
  const r = (await airRows(db, showId, wikiSeason)).rows[0];
  if (!r) return;
  const season = { premiereDate: r.premiere_date, airTime: r.air_time, airTz: r.air_tz, sport: false };
  const dates = r.wiki_air_dates || {};
  const runtimes = (r.runtimes || {}) as Record<string, number>;
  const from = StateLogic.startEpisode(state) ?? 1;
  const to = Math.min(StateLogic.endEpisode(state) ?? Infinity, Math.max((r.episode_count as number | null) ?? 0, ...Object.keys(dates).map(Number).filter(Number.isInteger), ...state.episodes.map((e) => e.number)));
  for (let n = from; n <= to; n++) {
    const at = Air.episodeAirTime(season, n, dates);
    const long = r.release === "binge" ? 0 : Number.isInteger(runtimes[n]) ? runtimes[n] : ((r.episode_minutes as number | null) ?? DEFAULT_RUNTIME_MIN);
    if (!(at ? at.getTime() + long * 60_000 <= Date.now() : r.over)) continue;
    let ep = state.episodes.find((e) => e.number === n);
    if (!ep) (ep = StateLogic.ensureEpisodeNumber(state, n, false)).id = `been-${n}`;
    ep.been = true;
  }
}

async function stampAirs(db: Pool | PoolClient, state: LeagueState): Promise<void> {
  const clear = () => state.episodes.forEach((ep) => {
    delete ep.airsAt;
    delete ep.endsAt;
    delete ep.locksAt;
    delete ep.gameStarts;
    delete ep.holdingGames;
    delete (ep as { gameTeams?: Record<string, string[]> }).gameTeams;
    delete (ep as { shownGames?: unknown }).shownGames;
  });
  delete state.paceFloor;
  delete state.paceBegun;
  delete state.paceHours;
  const { showId, wikiSeason } = state.settings;
  if (!showId || wikiSeason == null) return clear();
  if (StateLogic.RevealLogic.isCatchingUp(state)) {
    clear();
    return stampShownGames(db, state, showId, wikiSeason);
  }
  const { rows } = await airRows(db, showId, wikiSeason);
  if (!rows.length) return clear();
  const season = { premiereDate: rows[0].premiere_date, airTime: rows[0].air_time, airTz: rows[0].air_tz, sport: !!rows[0].sport };
  const wikiAirDates = rows[0].wiki_air_dates || {};
  // Each episode's end beside its start (StateLogic.hasEnded: a commissioner's results wait for it), from its length as schedule.ts
  // reads it: research's for this episode, else the season's, else an hour. A season that drops at once has nothing on air.
  const runtimes = (rows[0].runtimes || {}) as Record<string, number>;
  const minutes = (n: number) =>
    rows[0].release === "binge" ? 0 : Number.isInteger(runtimes[n]) ? runtimes[n] : ((rows[0].episode_minutes as number | null) ?? DEFAULT_RUNTIME_MIN);
  const live = !StateLogic.GhostLogic.ownPace(state);
  for (const ep of state.episodes) {
    // (Marked where its listing gave a day and no hour, so nothing here says one: lib/game/day-only.js.)
    const at = markedStart(Air.episodeAirTime(season, ep.number, wikiAirDates), season, wikiAirDates);
    if (at) {
      // Played live, that one closes at midnight as its day begins (air-schedule.js dayLock), and is over when it would have been.
      ep.airsAt = ((live && Air.dayLock(season, ep.number, wikiAirDates)) || at).toISOString();
      ep.endsAt = new Date(at.getTime() + minutes(ep.number) * 60_000).toISOString();
    } else {
      delete ep.airsAt;
      delete ep.endsAt;
    }
  }
  await stampSportLocks(db, state, rows[0].season_id as string);
}

/**
 * Round e3n: a seat catching up on a sport's game at its own pace (the viewer's copy) still sees each player's game that week, who
 * he faces and a bye (game-view.ts gamesOf), never its locks: the week stays open until the seat shows its results (BACKLOG 218's
 * one-game rule). Display only, as `ep.shownGames`; never saved (StatsLogic.stampedKeys).
 */
async function stampShownGames(db: Pool | PoolClient, state: LeagueState, showId: string, wikiSeason: number): Promise<void> {
  if (!StateLogic.StatsLogic.on(state) || Spec.gameOf(state.settings).closes !== "game") return;
  const { rows } = await ask(db, "SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [showId, wikiSeason]);
  if (!rows.length) return;
  const seasonId = String(rows[0].id);
  await stampByes(db, state, seasonId);
  await stampGameLocks(db, state, seasonId);
  for (const ep of state.episodes) {
    const e = ep as typeof ep & { gameTeams?: Record<string, string[]>; byeTeams?: string[]; shownGames?: unknown };
    if (e.gameStarts) e.shownGames = { gameStarts: e.gameStarts, holdingGames: e.holdingGames ?? {}, gameTeams: e.gameTeams ?? {}, byeTeams: e.byeTeams ?? [] };
    delete e.gameStarts;
    delete e.holdingGames;
    delete e.gameTeams;
    delete e.byeTeams;
  }
}

/**
 * L4 part 1a: a sport's game whose spec closes daily or weekly (its sport's lock cadence, spec.ts specCloses) carries each
 * episode's lock (ep.locksAt: a league's slate's episode at its own first game, else its day's or week's first start among the
 * game's own episodes, from their games' starts, season_events.starts_at: src/lib/sports/locks.ts); any other league, and an episode with no linked game, none. Asks nothing of
 * the database otherwise.
 * L8 part 1's engine items: one that closes at each game's start, each episode's games with their starts and each holding's games
 * (stampGameLocks), never saved (StatsLogic.stampedKeys).
 */
async function stampSportLocks(db: Pool | PoolClient, state: LeagueState, seasonId: string): Promise<void> {
  state.episodes.forEach((ep) => {
    delete (ep as { partLock?: string | null }).partLock;
    delete ep.locksAt;
    delete ep.gameStarts;
    delete ep.holdingGames;
    delete (ep as { gameTeams?: Record<string, string[]> }).gameTeams;
    delete (ep as { shownGames?: unknown }).shownGames;
    delete (ep as { byeTeams?: string[] }).byeTeams;
    delete (ep as { playingTeams?: string[] }).playingTeams;
  });
  // Step 1.5: a game scored by a sport's stats on a league's slate, each week's teams on a bye (sports/locks.ts byesOf).
  if (StateLogic.StatsLogic.on(state)) await stampByes(db, state, seasonId);
  // A game asking questions: each episode's teams playing, so a question about one names only their players (AnswerLogic.faces).
  if (StateLogic.AnswerLogic.questions(state).length) await stampPlaying(db, state, seasonId);
  // Step 2.6: a team sport's game at its own pace, the last episode its seats have watched by now at the latest.
  await stampPaceFloor(db, state, seasonId);
  // Docs/PLAN-make-a-game.md step 1: a game on part of a game locks when the part begins.
  const part = (Spec.gameOf(state.settings) as { part?: PlayWindow }).part;
  if (part) return stampPartLocks(db, state, seasonId, part);
  const closes = Spec.gameOf(state.settings).closes;
  if (closes === "game") return stampGameLocks(db, state, seasonId);
  if (closes !== "daily" && closes !== "weekly") return;
  const locks = await sportLocks(db, seasonId, closes, { from: StateLogic.startEpisode(state) ?? 1, to: StateLogic.endEpisode(state) });
  for (const ep of state.episodes) {
    const at = locks.get(ep.number);
    if (at) ep.locksAt = at;
  }
}

/**
 * A game on part of a game (docs/PLAN-make-a-game.md step 1): its episode's picks close when the part begins, its first play, read
 * from the game's plays as they come (live-lines.ts, the live feed every read and write shares) or as they were kept at the final
 * (sports_plays); `partLock` null while it hasn't begun (open, the game's own start long past), its time once it has. Writes see it
 * too, so a pick made after the part began is refused (closedForPlay).
 */
async function stampPartLocks(db: Pool | PoolClient, state: LeagueState, seasonId: string, part: PlayWindow): Promise<void> {
  const opens = await partOpens(db, seasonId, part);
  for (const [n, at] of opens) {
    const ep = state.episodes.find((e) => e.number === n) as ({ partLock?: string | null } & object) | undefined;
    if (ep) ep.partLock = at === null ? null : new Date(at).toISOString();
  }
}

/**
 * The moment a move on a part of the game is made at (docs/PLAN-make-a-game.md step 1b; the user, 2026-11-29: "these games possible
 * for someone watching behind"): the game's time on the mover's own clock (`at`, ms: the live view's, a play's time), on their word
 * as own pace is, never later than now; now without one (live).
 */
export function moveMoment(at: unknown, now = Date.now()): number {
  const t = typeof at === "number" ? at : typeof at === "string" ? Number(at) : NaN;
  return Number.isFinite(t) && t > 0 ? Math.min(t, now) : now;
}

/** Whether a league's part of the game had begun by `moment` (ms), or by when live last told `userId` how it stood before they put their
 *  clock behind (places.ts seenTo): its game's part's first play at or before it. False for a league with no part, or a game not linked. */
export async function partBegunBy(db: Pool | PoolClient, state: LeagueState, moment: number, userId: string): Promise<boolean> {
  const part = (Spec.gameOf(state.settings) as { part?: PlayWindow }).part;
  const { showId, wikiSeason } = state.settings;
  if (!part || !showId || wikiSeason == null) return false;
  const { rows } = await ask(db, "SELECT ss.id FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2", [showId, Number(wikiSeason)]);
  if (!rows[0]) return false;
  const n = StateLogic.startEpisode(state) ?? 1;
  const at = (await partOpens(db, rows[0].id as string, part)).get(n);
  return at != null && (at <= moment || at <= (await seenTo(userId, { seasonId: rows[0].id as string, episode: n }, db)));
}

/**
 * When a part of the game began, each of a season's episodes' (ms), or null while it hasn't: from the game's plays as they come
 * (live-lines.ts) or as they were kept at the final (sports_plays); a game over with no plays kept, its start (never open for good).
 * The lock (stampPartLocks) and a start (start-spec.ts: a part already begun can't be started) read the same.
 */
export async function partOpens(db: Pool | PoolClient, seasonId: string, part: PlayWindow): Promise<Map<number, number | null>> {
  const out = new Map<number, number | null>();
  const { rows } = await ask(
    db,
    `SELECT e.episode, e.provider, e.league, e.event_id, e.starts_at, f.state, f.final, f.lines, sp.plays
       FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
       LEFT JOIN sports_plays sp ON sp.provider = e.provider AND sp.league = e.league AND sp.event_id = e.event_id
      WHERE e.season_id = $1`,
    [seasonId]
  );
  const live = rows.some((r) => !r.plays) ? await liveLines(rows as LiveRow[]).catch(() => null) : null;
  for (const r of rows) {
    const plays = (r.plays ?? live?.games.get(`${r.provider}|${r.league}|${r.event_id}`)?.plays ?? null) as WindowPlay[] | null;
    const at = plays ? windowOpenedAt(plays, part) : null;
    // Over with no plays to read (none kept): closed from its start, never open for good.
    const over = !plays && r.final && r.lines;
    out.set(Number(r.episode), at !== null ? at : over && r.starts_at ? (r.starts_at as Date).getTime() : null);
  }
  return out;
}

/**
 * Step 2.6 (docs/PLAN-sports-ready.md; BACKLOG 218): a team sport's game at its own pace carries the last episode its seats have
 * watched by now at the latest (state.paceFloor, never saved: sports/pace.ts paceFloor, from its episodes' first games played and its
 * sport's `pace.by`), for GhostLogic.keepPace. Any other game, and an individual sport's, none. One query, only for such a game.
 */
async function stampPaceFloor(db: Pool | PoolClient, state: LeagueState, seasonId: string): Promise<void> {
  delete state.paceFloor;
  delete state.paceBegun;
  delete state.paceHours;
  if (!StateLogic.GhostLogic.ownPace(state)) return;
  const { rows } = await ask(
    db,
    `SELECT s.sports_league,
            (SELECT json_agg(json_build_object('episode', e.episode, 'at', e.starts_at)) FROM season_events e
              WHERE e.season_id = ss.id AND e.starts_at IS NOT NULL AND ${PLAYED}) AS starts
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND s.kind = 'sport'`,
    [seasonId]
  );
  const league = typeof rows[0]?.sports_league === "string" ? (rows[0].sports_league as string).replace(/^[a-z]+:/, "") : null;
  if (!league) return;
  const starts = (rows[0].starts ?? []) as { episode: number; at: string | null }[];
  const begun = paceBegun(starts, Date.now());
  if (begun !== null) state.paceBegun = begun;
  const by = paceBy(league);
  if (!by) return;
  // BACKLOG 469 (d): the honour window's limit, for the floor and for each player's own game in a seat behind's week (rewindTo).
  const hours = paceHours(league);
  if (hours !== null) state.paceHours = hours;
  const floor = paceFloor(starts, Date.now(), by, undefined, hours);
  if (floor !== null) state.paceFloor = floor;
}

/** Step 1.5: each episode's teams on a bye (ep.byeTeams: their names, as the linked games name them), for a league's slate's episodes
 *  whose games are all linked; never saved (StatsLogic.stampedKeys). One query. */
async function stampByes(db: Pool | PoolClient, state: LeagueState, seasonId: string): Promise<void> {
  const { rows } = await ask(
    db,
    "SELECT e.episode, e.teams FROM season_events e WHERE e.season_id = $1 AND e.teams IS NOT NULL AND EXISTS (SELECT 1 FROM sports_slates x WHERE x.season_id = $1)",
    [seasonId]
  );
  if (!rows.length) return;
  const byes = byesOf(rows.map((r) => ({ episode: r.episode as number, teams: ((r.teams ?? []) as { name?: string | null }[]).map((t) => t.name).filter((n): n is string => !!n) })));
  for (const ep of state.episodes) {
    const b = byes.get(ep.number);
    if (b) (ep as { byeTeams?: string[] }).byeTeams = b;
  }
}

/** Each sports episode's teams playing (ep.playingTeams: their names, as the linked games name them and its people's groups are named),
 *  for AnswerLogic.faces (the user, 2026-11-21: one game's players for one game's question); never saved (StatsLogic.stampedKeys).
 *  A show's season links no games: nothing. One query. */
async function stampPlaying(db: Pool | PoolClient, state: LeagueState, seasonId: string): Promise<void> {
  const { rows } = await playingRows(db, seasonId);
  if (!rows.length) return;
  const by = new Map<number, Set<string>>();
  for (const r of rows) {
    const names = ((r.teams ?? []) as { name?: string | null }[]).map((t) => t?.name).filter((n): n is string => !!n);
    if (!names.length) continue;
    const s = by.get(r.episode as number) ?? new Set<string>();
    names.forEach((n) => s.add(n));
    by.set(r.episode as number, s);
  }
  for (const ep of state.episodes) {
    const s = by.get(ep.number);
    if (s) (ep as { playingTeams?: string[] }).playingTeams = [...s];
  }
}

/** L3 part 3b: a linked game the provider says is over without being played (postponed, cancelled: sports_events' state 'post', not
 *  final) locks nothing: its start never comes, so a holding of its team stays free to move (until the lineup's own lock) and a
 *  day's or a week's lock is its first game played. A suspended game is still being played (state 'in'): it locks as it started. */
export const PLAYED = `NOT EXISTS (SELECT 1 FROM sports_events f WHERE f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id AND f.state = 'post' AND NOT f.final)`;

/**
 * L8 part 1's engine items: a lineup locking at each game's start, each episode's games in the game's span (their starts, and the end
 * of each one's day: a holding's lock) and each holding's games by its team (season_cast's group, the team's name as the link has it).
 * Two queries, only for such a game. L3 part 3b: a game called off isn't one of them (PLAYED).
 */
async function stampGameLocks(db: Pool | PoolClient, state: LeagueState, seasonId: string): Promise<void> {
  const to = StateLogic.endEpisode(state);
  const { rows } = await ask(
    db,
    `SELECT e.episode, e.event_id, e.starts_at, e.teams FROM season_events e WHERE e.season_id = $1 AND e.episode >= $2 AND ($3::int IS NULL OR e.episode <= $3) AND ${PLAYED}`,
    [seasonId, StateLogic.startEpisode(state) ?? 1, to]
  );
  if (!rows.length) return;
  const { rows: cast } = await ask(db, "SELECT id, name, tribe_name FROM season_cast WHERE season_id = $1 AND tribe_name IS NOT NULL", [seasonId]);
  // A castaway's own row (castaway.seasonCastId: two who share a name are two rows, step 1.3), else by name.
  const teamByRow = new Map(cast.map((c) => [String(c.id), String(c.tribe_name)]));
  const teamByName = new Map(cast.map((c) => [String(c.name).toLowerCase(), String(c.tribe_name)]));
  const teamOf = new Map<string, string>();
  for (const c of state.castaways ?? []) {
    const team = (c.seasonCastId ? teamByRow.get(c.seasonCastId) : undefined) ?? teamByName.get(c.name.toLowerCase());
    if (team) teamOf.set(c.id, team);
  }
  const games = rows.map((r) => ({
    episode: r.episode as number,
    eventId: String(r.event_id),
    at: r.starts_at ? (r.starts_at as Date).toISOString() : null,
    teams: ((r.teams ?? []) as { name?: string | null }[]).map((t) => t.name).filter((n): n is string => !!n),
  }));
  const locks = gameLocksOf(games, teamOf);
  for (const ep of state.episodes) {
    const l = locks.get(ep.number);
    if (!l) continue;
    ep.gameStarts = l.gameStarts;
    ep.holdingGames = l.holdingGames;
    // Round e3n: each game's two sides, for a lineup to say who each player faces (game-view.ts gamesOf).
    (ep as { gameTeams?: Record<string, string[]> }).gameTeams = Object.fromEntries(games.filter((g) => g.episode === ep.number).map((g) => [g.eventId, g.teams]));
  }
}

/**
 * Each episode's lock on a sport's season, by `closes`, from its linked games' starts; `span` the game's episodes (from, to: null
 * to the season's end), so a game that starts later never locks with a game before it. A league's slate (L8 part 3) locks each
 * episode at its own first game: the episode is the week. L3 part 3b: its first game played (one called off locks nothing: PLAYED).
 */
export async function sportLocks(db: Pool | PoolClient, seasonId: string, closes: Closes, span: { from: number; to: number | null } = { from: 1, to: null }): Promise<Map<number, string>> {
  const { rows } = await ask(
    db,
    `SELECT e.episode, e.starts_at, EXISTS (SELECT 1 FROM sports_slates x WHERE x.season_id = $1) AS slate
       FROM season_events e WHERE e.season_id = $1 AND e.episode >= $2 AND ($3::int IS NULL OR e.episode <= $3) AND ${PLAYED}`,
    [seasonId, span.from, span.to]
  );
  const starts = rows.map((r) => ({ episode: r.episode as number, at: r.starts_at ? (r.starts_at as Date).toISOString() : null }));
  return locksOf(starts, closes, { slate: rows[0]?.slate === true });
}

/**
 * Step A11 part 4: a head-to-head game whose playoffs sit at the season's end (StateLogic.MatchupLogic.readsSeasonLength) carries the
 * season's length as its schedule says it (state.seasonEpisodes, show_seasons.episode_count: public, not a spoiler, so a league
 * catching up gets it too), for the engine to place them (MatchupLogic.playoffsFrom); any other league carries none. Stamped with
 * the air times, and again after a write's mutation (db.ts withLeagueLock), so a write that turns head to head on saves it.
 *
 * Step 2.2 (BACKLOG 214): on a league's regular-season slate whose league's fantasy playoffs end before its regular season does (the
 * NFL's: sports/index.ts playoffsEndBefore), the last week they may use (state.playoffsBy: Week 17 of 18), so the final is never
 * in Week 18, when teams rest their starters. A team's own season, or the playoffs' slate, carries none.
 * Step 2.7: on a full slate (the regular season, then the playoffs) the same, from its regular season's end, for a game that ends in
 * its regular season; one that runs on into the playoffs places its own at its own end (none: the final at the Super Bowl's week).
 */
export async function stampSeasonLength(db: Pool | PoolClient, state: LeagueState): Promise<void> {
  const { showId, wikiSeason } = state.settings;
  // BACKLOG 115: a pool whose finale is winner-only reads the length too, so the finale's pick can say the rule (PickEmLogic
  // finaleEpisode). Nothing else in a pool reads it, and it has no playoffs.
  const playoffs = StateLogic.MatchupLogic.readsSeasonLength(state);
  if ((!playoffs && !StateLogic.PickEmLogic.winnerFinale(state)) || !showId || wikiSeason == null) {
    delete state.seasonEpisodes;
    delete state.playoffsBy;
    return;
  }
  const { rows } = await ask(
    db,
    `SELECT ss.episode_count, x.league, x.stage, x.regular_through FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       LEFT JOIN sports_slates x ON x.season_id = ss.id
      WHERE s.slug = $1 AND ss.season_number = $2`,
    [showId, wikiSeason]
  );
  const n = rows[0]?.episode_count;
  if (Number.isInteger(n) && n > 0) state.seasonEpisodes = n;
  else delete state.seasonEpisodes;
  const regular = regularLength(rows[0]);
  const to = StateLogic.endEpisode(state);
  const inRegular = rows[0]?.stage === "regular" || (rows[0]?.stage === "full" && to !== null && regular !== null && to <= regular);
  const rest = inRegular && typeof rows[0]?.league === "string" ? playoffsEndBefore(rows[0].league) : 0;
  if (playoffs && rest && regular !== null && regular - rest >= 1) state.playoffsBy = regular - rest;
  else delete state.playoffsBy;
}

/** A slate's regular season's length: a regular slate's every episode, a full slate's up to its playoffs; else null. */
function regularLength(row: { episode_count?: unknown; stage?: unknown; regular_through?: unknown } | undefined): number | null {
  if (!row) return null;
  const n = row.stage === "full" ? row.regular_through : row.stage === "regular" ? row.episode_count : null;
  return Number.isInteger(n) && (n as number) > 0 ? (n as number) : null;
}

/**
 * Step 2.7 (docs/PLAN-sports-ready.md): where a sport's season's regular season ends, for a season that goes on into its playoffs
 * (a full slate, a team's season that takes its playoff games): `through`, its last regular episode, and `fantasy`, where a game
 * scored by players' stats ends by default (the NFL's Week 17: fantasySeasonEnd). Null for any other season (a regular or a
 * playoffs slate, a matchup of games picked one by one, a show's): its end is its season's.
 */
export async function regularEnd(db: Pool | PoolClient, seasonId: string): Promise<{ through: number; fantasy: number } | null> {
  const { rows } = await ask(
    db,
    `SELECT x.league, x.regular_through AS slate, m.regular_through AS team FROM show_seasons ss
       LEFT JOIN sports_slates x ON x.season_id = ss.id AND x.stage = 'full'
       LEFT JOIN sports_matchups m ON m.season_id = ss.id
      WHERE ss.id = $1`,
    [seasonId]
  );
  const through = rows[0]?.slate ?? rows[0]?.team;
  if (!Number.isInteger(through) || through < 1) return null;
  const rest = rows[0]?.slate && typeof rows[0]?.league === "string" ? playoffsEndBefore(rows[0].league) : 0;
  return { through, fantasy: rest && through - rest >= 1 ? through - rest : through };
}

/**
 * Step 2.7: a sport's game with no end of its own (on through the final: settings' span `to` null) carries its season's last
 * episode once its season is over (state.seasonLast, never saved: StatsLogic.stampedKeys), so it ends there (StateLogic.lastEpisode,
 * gameOver) and never before: a season that grows as its playoffs are listed (a day's slate, a team's season) runs on while more may
 * come. Over: a full or a playoffs slate's final decided (playoffs.ts playoffsOver), a team's season's team out (team-season.ts's
 * ended_at; its games so far read again here, so a loss counts within the hour, not the next morning), else the season completed (every
 * game played). Any other game (an end of its own, a show's) carries none. One or two queries, only for such a game.
 */
export async function stampSeasonLast(db: Pool | PoolClient, state: LeagueState): Promise<void> {
  delete state.seasonLast;
  const { showId, wikiSeason } = state.settings;
  if (!showId || wikiSeason == null || StateLogic.endEpisode(state) !== null || StateLogic.startEpisode(state) === null) return;
  const { rows } = await ask(
    db,
    `SELECT ss.id, ss.episode_count, ss.status, x.stage, m.key, m.regular_through AS team_through, m.ended_at
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
       LEFT JOIN sports_slates x ON x.season_id = ss.id LEFT JOIN sports_matchups m ON m.season_id = ss.id
      WHERE s.slug = $1 AND ss.season_number = $2 AND s.kind = 'sport'`,
    [showId, wikiSeason]
  );
  const r = rows[0];
  const n = r?.episode_count;
  if (!r || !Number.isInteger(n) || n < 1) return;
  // BACKLOG 471, 10: a season of games someone chose (one game, a few: its key is its games', matchup.ts matchupKey) never grows, so
  // it ends with its last game from the start: a one-game draft says One game while it's played (a team's season, ":season:",
  // grows with its playoffs; a slate has a stage). Over only once that game's results are in (gameOver: a game in progress is early).
  if (r.key && !r.stage && !/:season:/.test(r.key as string)) {
    state.seasonLast = n;
    return;
  }
  let over = false;
  if (r.stage === "full" || r.stage === "post" || (r.key && Number.isInteger(r.team_through))) {
    const team = r.stage ? null : /:season:([^:]+):\d{4}$/.exec(r.key as string)?.[1] ?? null;
    if (r.ended_at) over = true;
    else {
      const { rows: games } = await ask(
        db,
        `SELECT e.event_id, e.starts_at, e.note, e.best_of, e.episode, f.state, f.final, f.teams FROM season_events e
           LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
          WHERE e.season_id = $1 AND e.note IS NOT NULL`,
        [r.id]
      );
      const list: PlayoffGame[] = games.map((g) => ({
        id: String(g.event_id),
        note: g.note ?? null,
        bestOf: g.best_of ?? null,
        at: g.starts_at ? (g.starts_at as Date).toISOString() : null,
        status: g.final ? "final" : g.state === "in" ? "in" : g.state === "post" ? "off" : "pre",
        sides: ((g.teams ?? []) as { id: string; score?: number | string | null }[]).map((t) => ({ id: String(t.id), score: Number(t.score) || 0 })),
        episode: g.episode,
      }));
      // A team's own games say only that it lost or won the final: out with no game of its own waits for the job (ended_at).
      over = team ? ["out", "champion"].includes(teamInPlayoffs(team, list)) : playoffsOver(list);
    }
  }
  // Every game played (a regular slate's, a matchup's; a postseason that's no one bracket, college's, once its days are past). A team's
  // season that grows completes only once its team is out (matchup.ts refreshSportsEvents).
  if (r.status === "completed") over = true;
  if (over) state.seasonLast = n;
}

/**
 * BACKLOG 226 (the user, 2026-11-20): where a fantasy season on a league's regular-season slate ends, when its league's ends before
 * the regular season does (the NFL's Week 17 of 18: sports/index.ts playoffsEndBefore), or null (another league, a team's own
 * season, the playoffs' slate). A game scored by players' stats started to the season's end runs to it (start-spec.ts, the sports
 * route); a maker who picks a later week keeps it.
 */
export async function fantasySeasonEnd(db: Pool | PoolClient, seasonId: string): Promise<number | null> {
  const { rows } = await ask(db, "SELECT ss.episode_count, x.league, x.stage, x.regular_through FROM show_seasons ss JOIN sports_slates x ON x.season_id = ss.id WHERE ss.id = $1", [seasonId]);
  // Step 2.7: a full slate's regular season is its first episodes.
  const n = regularLength(rows[0]);
  const rest = n !== null && typeof rows[0]?.league === "string" ? playoffsEndBefore(rows[0].league) : 0;
  return rest && n !== null && n - rest >= 1 ? n - rest : null;
}
