import type { OwnSwitches, ScoreSwitch } from "@/lib/sports/hide";
import { pool } from "../db";

// When a sport's scores show for somebody, answered here for everything the server says or sends (the phone asks hide.ts scoreWaits of the same
// answer, which comes with the profile). Settings' Hide sports scores is the account's; a season's options have one of its own (Scores: "After I
// watch" or "Straight away", show_follows.results), and that goes first: on "NFL 2026" it's the whole league's, on a team's season its games', on a
// season of one game that game's. Where two say different things about a game, the smaller decides; level, it waits.
//
// Whether a score that waits is held right now is the shield's: not once they've shown it (sports_shown), nor once it's been seen by its age
// (held.ts), and either way not before their own clock has reached it (places.ts).
//
// tests/score-switch.test.js names everything that asks, and asks the phone's rule and this one the same things.

type Queryable = { query: typeof pool.query };

/** SQL: somebody's own switches on sports, a row each: the season it's on and its league, what it says ('wait' or 'now'), and how big it is: the whole
 *  league's (sports_slates; only while that season's on), else how many games. */
const OWN = (user: string) => `(
  SELECT of_.season_id, split_part(os_.sports_league, ':', 2) AS league, of_.results, ox_.season_id IS NOT NULL AS whole,
         CASE WHEN ox_.season_id IS NULL THEN (SELECT count(*) FROM season_events on_ WHERE on_.season_id = of_.season_id) ELSE 0 END AS size
    FROM show_follows of_
    JOIN show_seasons oss_ ON oss_.id = of_.season_id
    JOIN shows os_ ON os_.id = oss_.show_id AND os_.kind = 'sport' AND os_.sports_league IS NOT NULL
    LEFT JOIN sports_slates ox_ ON ox_.season_id = of_.season_id
   WHERE of_.user_id = ${user} AND of_.results IS NOT NULL
     AND (ox_.season_id IS NULL OR (COALESCE(oss_.premiere_date <= current_date + 1, true) AND COALESCE(oss_.finale_date >= current_date - 8, true))))`;
/** Which of them decides: the smallest that has the game in it, and of two the same size the one that waits. */
const SMALLEST = "whole, size, results DESC";

/** SQL: whether a game's score waits for somebody, by their switches (`event` NULL: the league's games in general). Each an expression of the query's. */
export const scoresWait = (user: string, league: string, event: string) => `COALESCE(
  (SELECT o_.results = 'wait' FROM ${OWN(user)} o_
    WHERE o_.league = ${league} AND (o_.whole OR EXISTS (SELECT 1 FROM season_events oe_ WHERE oe_.season_id = o_.season_id AND oe_.event_id = ${event}))
    ORDER BY ${SMALLEST} LIMIT 1),
  (SELECT ou_.hide_sports_scores FROM user_settings ou_ WHERE ou_.user_id = ${user}), true)`;

/** SQL: whether a game's score is theirs to see: they've had it shown, or it doesn't wait for them. */
export const scoreOpen = (user: string, league: string, event: string) => `(EXISTS (SELECT 1 FROM sports_shown os_ WHERE os_.user_id = ${user} AND os_.event_id = ${event})
  OR NOT ${scoresWait(user, league, event)})`;

/** SQL: whether somebody has a switch of its own on some of a league's games (a team's season, or one game), so that its games may differ. */
export const someDiffer = (user: string, league: string) => `EXISTS (SELECT 1 FROM ${OWN(user)} o_ WHERE NOT o_.whole AND o_.league = ${league})`;

/** SQL: somebody's own switches as the phone has them (switchOf below), already settled where two say different things: a season's games from ten days
 *  back, since any before that have been seen by their age. */
export const ownSwitches = (user: string) => `(SELECT json_build_object(
  'seasons', (SELECT json_object_agg(o_.season_id, o_.results = 'wait') FROM ${OWN(user)} o_),
  'games', (SELECT json_agg(json_build_array(g_.league, g_.event_id, g_.results = 'wait', g_.starts_at)) FROM (
     SELECT DISTINCT ON (o_.league, oe_.event_id) o_.league, oe_.event_id, o_.results, oe_.starts_at
       FROM ${OWN(user)} o_
       LEFT JOIN season_events oe_ ON NOT o_.whole AND oe_.season_id = o_.season_id AND COALESCE(oe_.starts_at > now() - interval '10 days', true)
      WHERE o_.whole OR oe_.event_id IS NOT NULL
      ORDER BY o_.league, oe_.event_id, ${SMALLEST}) g_)))`;

/** ownSwitches' answer, put together. */
export function ownOf(x: unknown): OwnSwitches {
  const { seasons, games } = (x ?? {}) as { seasons?: Record<string, boolean> | null; games?: [string, string | null, boolean, string | null][] | null };
  const leagues: OwnSwitches["leagues"] = {};
  for (const [league, event, waits, at] of games ?? []) {
    const l = (leagues[league] ??= { waits: null, games: {} });
    if (event === null) l.waits = waits;
    else l.games[event] = { waits, at: at ? new Date(at).toISOString() : null };
  }
  return { seasons: seasons ?? {}, leagues };
}

/** Somebody's switches. */
export async function scoreSwitch(userId: string, db: Queryable = pool): Promise<ScoreSwitch> {
  const { rows } = await db.query(`SELECT COALESCE((SELECT hide_sports_scores FROM user_settings WHERE user_id = $1), true) AS hides, ${ownSwitches("$1")} AS own`, [userId]);
  return { hides: rows[0].hides !== false, own: ownOf(rows[0].own) };
}

/** Each of these games for somebody, by its id: whether its score waits by their switches, and whether they've had it shown. */
export async function scoresFor(userId: string, games: { league: string | null; event: string }[], db: Queryable = pool): Promise<Map<string, { waits: boolean; shown: boolean }>> {
  if (!games.length) return new Map();
  const { rows } = await db.query(
    `SELECT g.event, ${scoresWait("$1", "g.league", "g.event")} AS waits, EXISTS (SELECT 1 FROM sports_shown s WHERE s.user_id = $1 AND s.event_id = g.event) AS shown
       FROM unnest($2::text[], $3::text[]) AS g(league, event)`,
    [userId, games.map((g) => g.league), games.map((g) => g.event)]
  );
  return new Map(rows.map((r: { event: string; waits: boolean; shown: boolean }) => [r.event, { waits: r.waits, shown: r.shown }]));
}

/** Whether every one of these games' scores is theirs to see: it doesn't wait for them, or they've had it shown. None named: no. */
export async function seesScores(userId: string, league: string | null, events: string[], db: Queryable = pool): Promise<boolean> {
  const all = await scoresFor(userId, events.map((event) => ({ league, event })), db);
  return events.length > 0 && events.every((e) => ((x) => !!x && (!x.waits || x.shown))(all.get(e)));
}
