import { personName } from "./person-name";
import StateLogic from "@/lib/game/state-logic.js";
import { tableOf, type GameView } from "@/lib/game/game-view";
import type { BotLevel } from "@/lib/game/computer-players";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "./auth-helpers";
import { pool, withLeagueLock, HttpError } from "./db";
import { refused } from "./game-writes";
import { existingSolo as existing, makeLeague } from "./new-game";
import { latestAired, seasonSchedules, type SeasonSchedule } from "./schedule";
import { followLeagueProgress } from "./follows";
import { seasonCastIdOf } from "./calls";
import { readyLeague } from "./league-read";
import { leagueStates } from "./league-states";
import { gamesHere, viewWithCalls, type GameHere } from "./season-games";

// Playing solo (docs/PLAN-new-design.md step 9 part 3; the mock's solo.js): two kinds of game on no couch
// (db/migrations/0120's leagues.solo), both ordinary leagues the engine, the moves, the reveal and the season sync play
// as they play any game.
//
//   A season's public pool ("Survivor 51 · Everyone"): Survival Pool and a weekly Who goes home? call (settings.calls; since
//   step 12 part 2 the person's Call it, calls.ts, the same call a couch reads) against everyone on the app. Made by the first person to join; nobody runs it (every seat is a
//   member's), and its results are the season's shared facts, which the season sync brings to every league on the season.
//   Usernames only: its seats are named after accounts, there's no chat (couch-chat.ts has no couch; classic's chat routes
//   refuse it) and nobody hears who joined. Someone behind sees it at their mark like any game (game-view.ts through
//   guard.ts); its table is the top ten and you (game-view.ts poolTop), and who's picked is a count. It holds POOL_CAP
//   players: the whole pool is one league's state, read in full whenever it changed (docs/HOSTING.md).
//
//   A practice couch (you against three computer players) sat beside it until the user retired it (2026-11-18): computer players
//   join any game now (docs/PLAN-start-a-game-redo.md E1). Practice games made before then are leagues.solo 'practice' still, on
//   their maker's Games tab as any game of theirs (show-space.ts), never joined (join-league.ts); nothing makes a new one.
//
// Both are for a competition that's set up as a game (an admin's, or one a player made a game: step 10 part 2b) with its
// cast in and an episode still to come. Joining or starting underway plays from the next episode (startEpisode); someone
// behind is told the pick or the draft shows who's still in.

/** The most people one season's public pool holds (docs/HOSTING.md: its state is read in full after every change). */
export const POOL_CAP = 100;

export type { BotLevel };

const nameOf = (user: SessionUser) => personName(user);

interface SeasonRow {
  id: string;
  number: number;
  status: string;
  castIn: boolean;
  slug: string;
  showName: string;
  kind: string;
  /** Set up as a game (shows.set_up_at): an admin's show, or one someone made a game (step 10). */
  ready: boolean;
}

async function seasonRows(ids: string[]): Promise<Map<string, SeasonRow>> {
  const out = new Map<string, SeasonRow>();
  if (!ids.length) return out;
  const { rows } = await pool.query(
    `SELECT ss.id, ss.season_number, ss.status, ss.cast_approved_at IS NOT NULL AS cast_in, s.slug, s.name, s.kind,
            (s.archived = false AND s.set_up_at IS NOT NULL) AS ready
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = ANY($1::uuid[])`,
    [ids]
  );
  for (const r of rows) {
    out.set(r.id, { id: r.id, number: r.season_number, status: r.status, castIn: r.cast_in, slug: r.slug, showName: r.name, kind: r.kind, ready: r.ready });
  }
  return out;
}

/** The first episode whose picks are still open: the next to air. */
function nextOpen(schedule: SeasonSchedule | undefined, now: Date): number | null {
  for (const ep of schedule?.episodes ?? []) if (ep.airAt && new Date(ep.airAt).getTime() > now.getTime()) return ep.number;
  return null;
}

/** Why this season has no solo games, or null. */
export function soloBlocked(row: SeasonRow | undefined, schedule: SeasonSchedule | undefined, now = new Date()): string | null {
  if (!row || !row.ready) return "This show isn't set up for games yet";
  if (row.kind !== "competition") return "Solo games come to this kind of show later";
  if (!row.castIn) return "Its cast isn't in yet";
  if (row.status === "completed") return "The season's over";
  const eps = schedule?.episodes ?? [];
  if (eps.length && row.status !== "upcoming" && nextOpen(schedule, now) === null) return "Every episode has aired";
  return null;
}

/** Where a game made now starts: the next episode to air (1 before the premiere). */
function startNow(schedule: SeasonSchedule | undefined, now: Date): number {
  return nextOpen(schedule, now) ?? latestAired(schedule, now) + 1;
}

async function seasonFor(seasonId: string, now: Date): Promise<{ row: SeasonRow; schedule: SeasonSchedule | undefined }> {
  const [rows, schedules] = await Promise.all([seasonRows([seasonId]), seasonSchedules([seasonId], now)]);
  const row = rows.get(seasonId);
  if (!row) throw new HttpError(404, "Season not found");
  return { row, schedule: schedules.get(seasonId) };
}

const label = (row: SeasonRow) => `${row.showName.replace(/^The /, "")} ${row.number}`;

// ---------- the public pool ----------

/** The season's pool, made now if nobody has yet. */
async function poolLeague(row: SeasonRow, schedule: SeasonSchedule | undefined, now: Date): Promise<string> {
  const have = await existing("public", row.id, null);
  if (have) return have;
  const start = startNow(schedule, now);
  const made = await makeLeague(row, {
    name: `${label(row)} · Everyone`,
    solo: "public",
    createdBy: null,
    type: "pickem",
    after: (s) => {
      // Who goes home? beside the pick (the game spec's extras.calls), and nobody new to a league is behind on its picks: it
      // starts where it's made.
      refused(StateLogic.setGame(s, { ...StateLogic.gameOf(s), span: { from: start, to: null }, extras: { ...StateLogic.gameOf(s).extras, calls: true } }), 409);
    },
  });
  return made ?? (await existing("public", row.id, null))!;
}

export interface PoolInfo {
  seasonId: string;
  label: string;
  /** Null: the season has a pool to join (or will, on the first Join); else why not. */
  blocked: string | null;
  leagueId: string | null;
  players: number;
  full: boolean;
  joined: boolean;
  /** Yours, as you may see it (game-view.ts at your mark: its table is the top ten and you). */
  game: GameView | null;
  /** Not in it: how it stands at your mark, so you see what you'd be joining (the season's own read only, never a list's). Null: nobody's in it. */
  look?: { through: number; top: { userId: string | null; name: string; place: number; total: number }[] } | null;
}

/** The pool as far as `user` has watched, everybody in a small one, a big one's top ten (as many as whoever's in it is sent: game-view.ts poolTop):
 *  nothing past it, and nothing of anybody's pick. */
async function lookAt(user: SessionUser, seasonId: string, leagueId: string): Promise<PoolInfo["look"]> {
  const [states, seen, seats] = await Promise.all([
    leagueStates([leagueId]),
    pool.query<{ n: number }>("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [user.id, seasonId]),
    pool.query<{ player_id: string; user_id: string }>("SELECT player_id, user_id FROM league_memberships WHERE league_id = $1", [leagueId]),
  ]);
  const raw = states.get(leagueId);
  if (!raw || !seats.rows.length) return null;
  const view = StateLogic.spanView(StateLogic.GhostLogic.viewFor(await readyLeague(leagueId, raw), null, Number(seen.rows[0]?.n ?? 0)));
  const who = new Map(seats.rows.map((r) => [r.player_id, r.user_id]));
  const table = tableOf(view, "", (id) => who.get(id) ?? null);
  const top = table.length > 20 ? table.slice(0, 10) : table;
  return { through: StateLogic.SpoilerLogic.latestWithResults(view), top: top.map((r) => ({ userId: r.userId, name: r.name, place: r.place, total: r.total })) };
}

async function poolPlayers(leagueId: string | null): Promise<number> {
  if (!leagueId) return 0;
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM league_memberships WHERE league_id = $1", [leagueId]);
  return rows[0].n;
}

/** Your games on a season, ready to read (season-games.ts), when a solo read hasn't been handed them. */
const yoursOn = async (user: SessionUser, seasonId: string) => (await gamesHere(user, seasonId, null)).here;

/** A season's public pool for you: whether you can join it, how many are in, and yours if you're in. */
export async function poolFor(user: SessionUser, seasonId: string, now = new Date(), here?: GameHere[]): Promise<PoolInfo> {
  const { row, schedule } = await seasonFor(seasonId, now);
  const blocked = soloBlocked(row, schedule, now);
  const leagueId = await existing("public", seasonId, null);
  const players = await poolPlayers(leagueId);
  const h = leagueId ? (here ?? (await yoursOn(user, seasonId))).find((x) => x.game.leagueId === leagueId) : undefined;
  const mine = h ? await viewWithCalls(user, seasonId, h) : null;
  return {
    seasonId,
    label: label(row),
    // A season over keeps your pool to look at; only new joins stop.
    blocked: mine ? null : blocked,
    leagueId,
    players,
    full: players >= POOL_CAP,
    joined: !!mine,
    game: mine,
    ...(!mine && !here && leagueId ? { look: await lookAt(user, seasonId, leagueId) } : {}),
  };
}

/** Join a season's public pool (made now if it's the first): from the next episode to air, never catching up. */
export async function joinPool(user: SessionUser, seasonId: string, now = new Date()): Promise<{ leagueId: string; start: number }> {
  const { row, schedule } = await seasonFor(seasonId, now);
  const blocked = soloBlocked(row, schedule, now);
  if (blocked) throw new HttpError(409, blocked);
  const leagueId = await poolLeague(row, schedule, now);
  const name = nameOf(user);
  let start = 1;
  await withLeagueLock(leagueId, async (s, client) => {
    const { rows } = await client.query("SELECT count(*)::int AS n, bool_or(user_id = $2) AS mine FROM league_memberships WHERE league_id = $1", [leagueId, user.id]);
    if (rows[0].mine) throw new HttpError(409, "You're already in it");
    if (rows[0].n >= POOL_CAP) throw new HttpError(409, `The ${label(row)} pool is full`);
    // Where a pick is still open: this episode's until it airs, else the next.
    const { ep, open } = poolWindow(s);
    // A public pool starts at an episode, never when a phase does (step A3): its start is a number.
    const first = StateLogic.startEpisode(s) ?? 1;
    start = Math.max(first, ep ? (open ? ep.number : ep.number + 1) : 1);
    const p = StateLogic.addPlayer(s, name);
    // Its own season starts here: earlier episodes are history, not missed picks (PickEmLogic.history). Seen at once (no
    // ghost: a pool has nobody to let them in), and never catching up.
    if (start > first) {
      p.lateJoin = { startEpisode: start, catchingUp: false };
      StateLogic.ensureEpisodeNumber(s, start, false);
    } else delete p.lateJoin;
    StateLogic.GhostLogic.convert(s, p.id);
    await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [leagueId, user.id, p.id]);
  });
  await followLeagueProgress(user.id, leagueId);
  return { leagueId, start };
}

function poolWindow(s: LeagueState) {
  const ep = StateLogic.pickEmUpcomingEpisode(s);
  return { ep, open: !!ep && !StateLogic.pickEmDecided(ep, s) && !StateLogic.closedForPlay(ep) };
}

async function seatIn(leagueId: string, userId: string): Promise<string> {
  const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, userId]);
  if (!rows.length) throw new HttpError(404, "You're not in it");
  return rows[0].player_id as string;
}

/** Leave the pool: your seat and its picks go (a pool has no draft to keep them for). */
export async function leavePool(user: SessionUser, seasonId: string): Promise<{ left: true }> {
  const leagueId = await existing("public", seasonId, null);
  if (!leagueId) throw new HttpError(404, "You're not in it");
  const playerId = await seatIn(leagueId, user.id);
  await withLeagueLock(leagueId, async (s, client) => {
    StateLogic.removePlayer(s, playerId);
    await client.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, user.id]);
  });
  return { left: true };
}

/**
 * Your Who goes home? call for the pool's open episode (null takes it back): your Call it's 'out' for that episode (calls.ts),
 * stored against the season's cast, so a couch's Call it reads the same call.
 */
export async function callPool(user: SessionUser, seasonId: string, castawayId: unknown): Promise<{ call: string | null }> {
  const leagueId = await existing("public", seasonId, null);
  if (!leagueId) throw new HttpError(404, "You're not in it");
  const playerId = await seatIn(leagueId, user.id);
  if (castawayId !== null && typeof castawayId !== "string") throw new HttpError(400, "castawayId required");
  const raw = (await leagueStates([leagueId])).get(leagueId);
  if (!raw) throw new HttpError(404, "You're not in it");
  // Its air times stamped (league-read.ts), so the window closes when the episode starts.
  const state = await readyLeague(leagueId, raw);
  const { ep, open } = poolWindow(state);
  if (!ep || !open) throw new HttpError(409, "Calls for this episode closed when it started");
  const start = StateLogic.GhostLogic.startFor(state, playerId);
  if (start === null || start > ep.number) throw new HttpError(409, start === null ? "Your pool hasn't started yet" : `Your pool starts with Episode ${start}`);
  if (castawayId === null) {
    await pool.query("DELETE FROM episode_calls WHERE user_id = $1 AND season_id = $2 AND episode = $3 AND question = 'out'", [user.id, seasonId, ep.number]);
    return { call: null };
  }
  const c = state.castaways.find((x) => x.id === castawayId);
  const castId = c && c.status === "active" ? await seasonCastIdOf(seasonId, c) : null;
  if (!c || !castId) throw new HttpError(400, "They can't be called: pick someone still in");
  await pool.query(
    `INSERT INTO episode_calls (user_id, season_id, episode, question, answer) VALUES ($1, $2, $3, 'out', $4)
     ON CONFLICT (user_id, season_id, episode, question) DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()`,
    [user.id, seasonId, ep.number, castId]
  );
  return { call: c.id };
}

// ---------- Home's Play on your own ----------

export interface SoloSeason {
  seasonId: string;
  pool: PoolInfo;
}

/** Each of your shows' solo games (Home's Play on your own, for somebody on no couch): the season's pool. */
export async function soloFor(user: SessionUser, now = new Date()): Promise<{ seasons: SoloSeason[] }> {
  const { rows } = await pool.query(
    `SELECT season_id FROM show_follows WHERE user_id = $1 AND following
     UNION SELECT solo_season_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id
      WHERE m.user_id = $1 AND l.solo IN ('public', 'practice') AND l.solo_season_id IS NOT NULL`,
    [user.id]
  );
  const ids = rows.map((r) => r.season_id as string);
  const [seasons, schedules] = await Promise.all([seasonRows(ids), seasonSchedules(ids, now)]);
  const out: SoloSeason[] = [];
  for (const id of ids) {
    const row = seasons.get(id);
    const schedule = schedules.get(id);
    // A season with nothing to play and nothing of yours is left out.
    const mine = await pool.query("SELECT 1 FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE m.user_id = $1 AND l.solo IN ('public', 'practice') AND l.solo_season_id = $2", [user.id, id]);
    if (soloBlocked(row, schedule, now) && !mine.rows.length) continue;
    const here = mine.rows.length ? await yoursOn(user, id) : [];
    out.push({ seasonId: id, pool: await poolFor(user, id, now, here) });
  }
  // Soonest to air first, as the hub's shows are; then by name.
  const soon = (s: SoloSeason) => schedules.get(s.seasonId)?.episodes.find((e) => e.airAt && new Date(e.airAt) > now)?.airAt ?? "9";
  out.sort((a, b) => soon(a).localeCompare(soon(b)) || a.pool.label.localeCompare(b.pool.label));
  return { seasons: out };
}
