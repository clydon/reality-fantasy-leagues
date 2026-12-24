import type { PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import { catchUpBots } from "./bots";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { pool } from "./pool";
import { behindOn } from "./sports/places";
import { scoresFor } from "./sports/score-switch";

// A team sport's game at its own pace, never more than one game behind (docs/PLAN-sports-ready.md step 2.6; BACKLOG 218), the
// server's half. The floor (the last episode its seats have watched by now at the latest: sports/pace.ts) is stamped with the air
// times (air-times.ts stampPaceFloor), so every write (db.ts withLeagueLock, here) and a read with a seat behind it (league-read.ts
// readyLeague) moves them on, and the hourly sports job readies every such game (keepAllSportPace) so a mark moves within the hour
// when nobody looks. A seat's mark lives in three places, as a reveal writes it (reveal.ts markRevealed): the game's state
// (lateJoin.seenThrough), the membership's (results_seen_through) and the person's on the show (show_follows.seen_through, forward
// only), so the guard, the Games tab and the hub all agree. Computer players play the weeks they pass first (catchUpBots).
//
// Holding off waits for nothing (the user, 2026-12-20; lane 6 part 59): a seat whose people all show sports scores keeps up with the
// week as it's played (seatsShowing, GhostLogic.showLive), so its page says what its bell does: the table live, the final by itself.
// Someone holding, or watching one of the week's games behind live, waits as ever (heldWeek holds a week already counted).

type Queryable = { query: typeof pool.query };

/** Whether this person is watching one of these games behind live, not having shown it: their week waits for them. */
async function waitsOn(db: Queryable, userId: string, events: string[]): Promise<boolean> {
  const behind = await behindOn(userId, events, Date.now(), db);
  if (!behind.size) return false;
  const { rows } = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [userId, [...behind]]);
  return rows.length < behind.size;
}

/** An episode's games begun by now, on a season. */
async function begunIn(db: Queryable, seasonId: string, episode: number): Promise<{ league: string; event: string }[]> {
  const { rows } = await db.query("SELECT league, event_id FROM season_events WHERE season_id = $1 AND episode = $2 AND starts_at <= now()", [seasonId, episode]);
  return rows.map((r) => ({ league: String(r.league), event: String(r.event_id) }));
}

/** The seats short of the week being played whose people all show scores and wait on none of its games. Asked of the database only
 *  while a person's seat is short of it (`state` with its air times stamped). */
export async function seatsShowing(db: Queryable, leagueId: string, state: LeagueState): Promise<string[]> {
  const G = StateLogic.GhostLogic;
  const n = G.shownTarget(state);
  const short = n === null ? [] : G.shownShort(state);
  if (n === null || !short.length) return [];
  const { rows } = await db.query(
    `SELECT m.player_id, m.user_id, ss.id AS season_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.league_id = $1 AND m.player_id = ANY($2::text[]) ORDER BY m.user_id`,
    [leagueId, short]
  );
  const waits = new Set<string>();
  let games: { league: string; event: string }[] | null = null;
  // One at a time: inside a write they share its connection.
  for (const r of rows) {
    if (waits.has(r.player_id)) continue;
    games ??= await begunIn(db, r.season_id, n);
    // (By their switches alone: a score they hold and have had shown moves them on by the reveal, never here.)
    const theirs = [...(await scoresFor(r.user_id, games, db)).values()];
    const sees = theirs.length > 0 && theirs.every((g) => !g.waits) && !(await waitsOn(db, r.user_id, games.map((g) => g.event)));
    if (!sees) waits.add(r.player_id);
  }
  return [...new Set(rows.map((r) => r.player_id as string))].filter((id) => !waits.has(id));
}

/** Someone who shows scores but is watching a game of the week being played behind live: the mark their game at its own pace is read
 *  at (the week before), null when nothing waits. Their seat may have counted the week before they fell behind. */
export async function heldWeek(userId: string, seasonId: string, state: LeagueState): Promise<number | null> {
  if (!StateLogic.GhostLogic.ownPace(state) || !StateLogic.GhostLogic.kicksOff(state)) return null;
  const { rows } = await pool.query(
    "SELECT max(episode)::int AS n FROM season_events WHERE season_id = $1 AND starts_at <= now() AND episode >= $2 AND ($3::int IS NULL OR episode <= $3)",
    [seasonId, StateLogic.startEpisode(state) ?? 1, StateLogic.lastEpisode(state)]
  );
  const n = rows[0]?.n as number | null;
  return n !== null && (await waitsOn(pool, userId, (await begunIn(pool, seasonId, n)).map((g) => g.event))) ? n - 1 : null;
}

/** A sport's week revealed in a game at its own pace: its begun games' scores are shown too (sports/held.ts), so the page, the cards and
 *  the bell say one thing. Nothing on a show's season (it links no games). */
export async function weekShown(userId: string, seasonId: string, episode: number): Promise<void> {
  await pool.query(
    `INSERT INTO sports_shown (user_id, league, event_id)
     SELECT DISTINCT $1::text, e.league, e.event_id FROM season_events e WHERE e.season_id = $2 AND e.episode = $3 AND e.starts_at <= now()
     ON CONFLICT (user_id, league, event_id) DO NOTHING`,
    [userId, seasonId, episode]
  );
}

/** Inside withLeagueLock: the seats that show scores moved to the week being played (seatsShowing), and the games' marks with them.
 *  Computer players play each week with results that a person's seat has passed, as at anyone's reveal (they waited for the floor). */
async function keepShown(client: PoolClient, leagueId: string, state: LeagueState): Promise<number> {
  const G = StateLogic.GhostLogic;
  const n = G.shownTarget(state);
  if (n === null) return 0;
  const moved = G.showLive(state, await seatsShowing(client, leagueId, state));
  const there = Math.min(n, StateLogic.SpoilerLogic.latestWithResults(state));
  const at = (p: LeagueState["players"][number]) => p.lateJoin?.seenThrough ?? -1;
  const playing = state.players.filter((p) => !p.disabled && !!p.lateJoin);
  if (playing.some((p) => p.automated && p.lateJoin!.catchingUp && at(p) < there) && playing.some((p) => !p.automated && !p.lateJoin!.catchingUp && at(p) >= there))
    await catchUpBots(client, leagueId, state, there);
  if (moved.length)
    await client.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND player_id = ANY($2::text[]) AND COALESCE(results_seen_through, -1) < $3", [leagueId, moved, n]);
  return moved.length;
}

/**
 * Inside withLeagueLock (before its mutation and after it): every seat behind the floor moved to it, and its people's marks never
 * behind the floor nor the game's start (it starts with the game to come or the one just played: what came before counts as watched,
 * as it was shown them live). Answers how many seats moved. Nothing is asked of the database for any other game.
 */
export async function keepSportPace(client: PoolClient, leagueId: string, state: LeagueState): Promise<number> {
  const G = StateLogic.GhostLogic;
  const shown = await keepShown(client, leagueId, state);
  const target = G.paceTarget(state);
  if (target === null) return shown;
  let moved = shown;
  if (G.paceDue(state)) {
    // Computer players play each week up to it on their own copies first, as a person's reveal has them (they'd skip it otherwise).
    await catchUpBots(client, leagueId, state, target);
    moved += G.keepPace(state).length;
  }
  // The people's seats with a mark of their own (settlePace gives one at the game's first results; before that they play live).
  const seats = state.players.filter((p) => !p.automated && !p.disabled && p.lateJoin && Number.isInteger(p.lateJoin.startEpisode)).map((p) => p.id);
  if (!seats.length) return moved;
  const mark = Math.max(target, (StateLogic.startEpisode(state) ?? 1) - 1);
  const { rowCount } = await client.query(
    `UPDATE league_memberships SET results_seen_through = $3
      WHERE league_id = $1 AND player_id = ANY($2::text[]) AND COALESCE(results_seen_through, -1) < $3`,
    [leagueId, seats, mark]
  );
  if (!rowCount) return moved;
  // The show's mark, forward only (follows.ts followLeagueProgress's rule, in this transaction): best effort, so a savepoint keeps a
  // failure from undoing the move. Each person's rows in one order (by person), whatever order the game's seats are in: two games on a
  // season with the same people, moved at once, would otherwise each hold one person's row the other waits for (a deadlock).
  await client.query("SAVEPOINT keep_pace_follows");
  try {
    await client.query(
      `INSERT INTO show_follows (user_id, season_id, seen_through, finished_at)
       SELECT m.user_id, ss.id, m.results_seen_through,
              CASE WHEN ss.episode_count > 0 AND m.results_seen_through >= ss.episode_count THEN now() END
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
        WHERE m.league_id = $1 AND m.player_id = ANY($2::text[]) AND m.results_seen_through IS NOT NULL
        ORDER BY m.user_id
       ON CONFLICT (user_id, season_id) DO UPDATE
          SET seen_through = EXCLUDED.seen_through, updated_at = now(), finished_at = COALESCE(show_follows.finished_at, EXCLUDED.finished_at)
        WHERE EXCLUDED.seen_through > show_follows.seen_through`,
      [leagueId, seats]
    );
    // Round e3x: the weeks the game now counts as watched are their games' scores shown too (the spoiler shield: sports/held.ts), so
    // the league's Games tab never holds a score as "Hidden" beside the game's own points for it (a seat moved on by the honour window).
    // Not one they've put their clock behind on: it waits for them till they get there (sports/places.ts setPlace).
    await client.query(
      `INSERT INTO sports_shown (user_id, league, event_id)
       SELECT DISTINCT m.user_id, e.league, e.event_id
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
         JOIN season_events e ON e.season_id = ss.id AND e.episode <= m.results_seen_through
        WHERE m.league_id = $1 AND m.player_id = ANY($2::text[]) AND m.results_seen_through IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM sports_places p WHERE p.user_id = m.user_id AND p.game_id = e.event_id AND p.place->>'mode' = 'synced' AND p.updated_at > now() - interval '3 days')
        ORDER BY 1, 2, 3
       ON CONFLICT (user_id, league, event_id) DO NOTHING`,
      [leagueId, seats]
    );
    await client.query("RELEASE SAVEPOINT keep_pace_follows");
  } catch (e) {
    await client.query("ROLLBACK TO SAVEPOINT keep_pace_follows");
    console.error(`[sport-pace] follows for league ${leagueId}:`, e);
  }
  return moved;
}
