import type { SessionUser } from "./auth-helpers";
import { isUuid } from "./auth-helpers";
import { pool, HttpError } from "./db";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { latestAired, latestBegun, outFor, seasonSchedules, type SeasonSchedule } from "./schedule";

// "It's out": somebody's own word on an episode nobody has said the hour of (docs/BACKLOG.md 1097; season_outs, 0538; src/lib/game/day-only.js). From the start of its day till the evening we'd
// call it out by, whoever's found it there can say so, and for them it's out from then on, as any other is: theirs to watch, to say they've seen, and behind on nothing. Nobody else is told, our bot
// isn't sent looking for its results, and no lock moves (a game's moves on it shut at midnight as its day began). In a game of what happens next, which waits for nothing but the episode having been,
// it's been once anybody in it says so (story-been.ts).
//
// On a show somebody only watches, saying they've seen it says this as well (their mark's past it): outFor takes whichever is further.

/** These seasons as they stand for somebody, `seen` how far they've watched each. Asked of the database only on a day it could matter. */
export async function seasonsFor(userId: string, schedules: ReadonlyMap<string, SeasonSchedule>, seen: (seasonId: string) => number, now = new Date()): Promise<Map<string, SeasonSchedule>> {
  const early = [...schedules].filter(([, s]) => latestBegun(s, now) > latestAired(s, now)).map(([id]) => id);
  if (!early.length) return new Map(schedules);
  const { rows } = await pool.query<{ id: string; n: number }>("SELECT season_id AS id, max(episode)::int AS n FROM season_outs WHERE user_id = $1 AND season_id = ANY($2::uuid[]) GROUP BY season_id", [userId, early]);
  const said = new Map(rows.map((r) => [r.id, r.n]));
  const mark = (id: string) => ((n) => (Number.isFinite(n) ? n : 0))(seen(id));
  return new Map([...schedules].map(([id, s]) => [id, early.includes(id) ? outFor(s, Math.max(mark(id), said.get(id) ?? 0), now)! : s]));
}

/** One of them. */
export async function seasonFor(userId: string, seasonId: string, schedule: SeasonSchedule | undefined, seen: number, now = new Date()): Promise<SeasonSchedule | undefined> {
  return schedule && (await seasonsFor(userId, new Map([[seasonId, schedule]]), () => seen, now)).get(seasonId);
}

/** It's out, says somebody who follows the show or plays on it; `out` false takes it back. Only an episode whose day has begun and that nobody has said the hour of. */
export async function sayOut(user: SessionUser, seasonId: string, body: { episode?: unknown; out?: unknown }, now = new Date()): Promise<{ episode: number; out: boolean }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const n = body.episode;
  if (!Number.isInteger(n) || (n as number) < 1) throw new HttpError(400, "Which episode?");
  if (typeof body.out !== "boolean") throw new HttpError(400, "out must be true or false");
  if (!body.out) {
    await pool.query("DELETE FROM season_outs WHERE user_id = $1 AND season_id = $2 AND episode = $3", [user.id, seasonId, n]);
    return { episode: n as number, out: false };
  }
  const [schedules, { rows }] = await Promise.all([
    seasonSchedules([seasonId], now),
    pool.query(
      `SELECT EXISTS (SELECT 1 FROM show_follows WHERE user_id = $1 AND season_id = $2 AND following)
           OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN} WHERE m.user_id = $1 AND ss.id = $2) AS theirs`,
      [user.id, seasonId]
    ),
  ]);
  const schedule = schedules.get(seasonId);
  if (!schedule) throw new HttpError(404, "Season not found");
  if (!rows[0].theirs) throw new HttpError(403, "You don't watch that show");
  // (Out already, by the clock: there's nothing to say, and nothing to refuse.)
  if ((n as number) > latestAired(schedule, now)) {
    if ((n as number) > latestBegun(schedule, now)) throw new HttpError(409, `Episode ${n} isn't out yet`);
    await pool.query("INSERT INTO season_outs (season_id, episode, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [seasonId, n, user.id]);
  }
  return { episode: n as number, out: true };
}
