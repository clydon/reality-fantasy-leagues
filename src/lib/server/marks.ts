import { pool } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { DEFAULT_RUNTIME_MIN, type SeasonSchedule } from "./schedule";

// Your mark, kept (docs/PLAN-settle-once.md step 3b): how far someone is on a season (guard.ts seenThrough) reads every game of theirs on
// it to say (their own-pace games' marks, a late joiner's seat), so finding a card would cost what the card saves. It's kept as a row per
// person and season (migration 0480's season_marks), served while what it was worked out from still holds:
//   - their own version (user_versions: their follows, spoiler settings, the games they've shown, their seats),
//   - the season's (season_versions: its episodes and times, its events and their games),
//   - their games on the season and each one's version (league_versions), hashed (`games`),
//   - and its next moment: the season's next episode starting or ending, or its next sports game starting (a mark that keeps up by
//     itself moves then, and a game begun can be one you've shown), never more than six hours off (a game shown counts for 60 days).
// A miss works it out as seenThrough always has, and keeps it.

const SIX_HOURS = 6 * 3600_000;
/** A mark of everything as it comes, as kept (an INT). */
const ALL = 9999;

/** How far this person is on each of these seasons (seenThrough's answer), from kept marks where they hold, else worked out and kept. */
export async function seasonMarks(userId: string, seasonIds: string[], schedules: Map<string, SeasonSchedule | undefined>): Promise<Map<string, number>> {
  const ids = [...new Set(seasonIds)];
  const out = new Map<string, number>();
  if (!ids.length) return out;
  const { rows } = await pool.query(
    `WITH games AS (
       SELECT ss.id AS season_id, md5(string_agg(l.id::text || ':' || COALESCE(lv.v, 0), ',' ORDER BY l.id)) AS games
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
         LEFT JOIN league_versions lv ON lv.league_id = l.id
        WHERE m.user_id = $1 AND ss.id = ANY($2::uuid[]) GROUP BY ss.id
     )
     SELECT x.id AS season_id, COALESCE(g.games, '') AS games, COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0)::text AS user_v,
            COALESCE(sv.v, 0)::text AS season_v, k.mark, k.next_at,
            (k.user_id IS NOT NULL AND k.user_v = COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0) AND k.season_v = COALESCE(sv.v, 0)
              AND k.games = COALESCE(g.games, '')) AS current
       FROM unnest($2::uuid[]) AS x(id)
       LEFT JOIN games g ON g.season_id = x.id
       LEFT JOIN season_versions sv ON sv.season_id = x.id
       LEFT JOIN season_marks k ON k.user_id = $1 AND k.season_id = x.id`,
    [userId, ids]
  );
  const now = Date.now();
  const missed: (typeof rows)[number][] = [];
  for (const r of rows) {
    if (r.current && (r.next_at === null || new Date(r.next_at).getTime() > now)) out.set(r.season_id, r.mark === ALL ? EVERYTHING : r.mark);
    else missed.push(r);
  }
  if (!missed.length) return out;
  // Worked out as always (each a few reads), then kept with the versions read above: a write since then leaves the row behind, so it's
  // worked out again next time, never served stale.
  const made = await Promise.all(missed.map(async (r) => [r, await seenThrough(userId, r.season_id)] as const));
  const starts = await nextStarts(missed.map((r) => r.season_id as string));
  const keep = made.map(([r, mark]) => {
    out.set(r.season_id, mark);
    const times = (schedules.get(r.season_id)?.episodes ?? []).flatMap((e) => {
      const at = e.airAt ? Date.parse(e.airAt) : NaN;
      return [at, at + (e.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000];
    });
    const nextAt = Math.min(...times.filter((t) => t > now), starts.get(r.season_id) ?? Infinity, now + SIX_HOURS);
    return { user_id: userId, season_id: r.season_id, mark: Number.isFinite(mark) ? mark : ALL, user_v: r.user_v, season_v: r.season_v, games: r.games, next_at: Number.isFinite(nextAt) ? new Date(nextAt).toISOString() : null };
  });
  await pool.query(
    `INSERT INTO season_marks (user_id, season_id, mark, user_v, season_v, games, next_at, made_at)
     SELECT x.user_id, x.season_id, x.mark, x.user_v, x.season_v, x.games, x.next_at, now()
       FROM json_to_recordset($1::json) AS x(user_id TEXT, season_id UUID, mark INT, user_v BIGINT, season_v BIGINT, games TEXT, next_at TIMESTAMPTZ)
     ON CONFLICT (user_id, season_id) DO UPDATE SET mark = EXCLUDED.mark, user_v = EXCLUDED.user_v, season_v = EXCLUDED.season_v, games = EXCLUDED.games,
       next_at = EXCLUDED.next_at, made_at = EXCLUDED.made_at`,
    [JSON.stringify(keep)]
  );
  return out;
}

/** Each season's next sports game to start (a game begun can be one you've shown: guard.ts shownBegun), by season. */
async function nextStarts(seasonIds: string[]): Promise<Map<string, number>> {
  const { rows } = await pool.query("SELECT season_id, min(starts_at) AS at FROM season_events WHERE season_id = ANY($1::uuid[]) AND starts_at > now() GROUP BY season_id", [seasonIds]);
  return new Map(rows.map((r) => [r.season_id as string, new Date(r.at).getTime()]));
}
