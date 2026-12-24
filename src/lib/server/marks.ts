import { CARDS_FORMAT, ENGINE, heldFor } from "./cards";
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
//   - what worked it out: the engine (the build's hash of the code a card reaches, guard.ts's seenThrough and own-pace-seats.ts among
//     it) and CARDS_FORMAT, as a card's (cards.ts), so a release that changes how a mark is worked out makes every mark again,
//   - and its next moment: the season's next episode starting or ending, or its next sports game starting (a mark that keeps up by
//     itself moves then, and a game begun can be one you've shown), never more than six hours off, or a week on a season at rest (cards.ts
//     heldFor; a game shown counts for 60 days).
// A miss works it out as seenThrough always has, and keeps it (a failure to keep it is logged: the marks worked out are served, and
// the next read works them out again, as cards.ts keepCards does).

/** A mark of everything as it comes, as kept (an INT). */
const ALL = 9999;

type Queryable = { query: typeof pool.query };

/** A season's kept mark as seasonMarks weighs it, with the versions it would be kept against now. */
interface Kept {
  season_id: string;
  games: string;
  user_v: string;
  season_v: string;
  /** Null when none is kept. */
  mark: number | null;
  next_at: Date | null;
  /** Kept, its versions still match, and this engine and format worked it out (the clock aside: `next_at`). */
  current: boolean;
}

/** This person's kept marks on these seasons (one row a season, kept or not), each with whether it still holds. */
export async function keptMarks(userId: string, seasonIds: string[], db: Queryable = pool): Promise<Kept[]> {
  const { rows } = await db.query(
    `WITH games AS (
       SELECT ss.id AS season_id, md5(string_agg(l.id::text || ':' || COALESCE(lv.v, 0), ',' ORDER BY l.id)) AS games
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
         LEFT JOIN league_versions lv ON lv.league_id = l.id
        WHERE m.user_id = $1 AND ss.id = ANY($2::uuid[]) GROUP BY ss.id
     )
     SELECT x.id AS season_id, COALESCE(g.games, '') AS games, COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0)::text AS user_v,
            COALESCE(sv.v, 0)::text AS season_v, k.mark, k.next_at,
            (k.user_id IS NOT NULL AND k.user_v = COALESCE((SELECT v FROM user_versions WHERE user_id = $1), 0) AND k.season_v = COALESCE(sv.v, 0)
              AND k.games = COALESCE(g.games, '') AND k.engine = $3 AND k.format = $4) AS current
       FROM unnest($2::uuid[]) AS x(id)
       LEFT JOIN games g ON g.season_id = x.id
       LEFT JOIN season_versions sv ON sv.season_id = x.id
       LEFT JOIN season_marks k ON k.user_id = $1 AND k.season_id = x.id`,
    [userId, seasonIds, ENGINE, CARDS_FORMAT]
  );
  return rows as Kept[];
}

/** How far this person is on each of these seasons (seenThrough's answer), from kept marks where they hold, else worked out and kept
 *  (`readOnly`, an admin looking as them: worked out, never kept; seenThrough still moves a follow that keeps up by itself, advanceAuto,
 *  as today's read does: BACKLOG 505). */
export async function seasonMarks(
  userId: string,
  seasonIds: string[],
  /** Only a mark worked out again reads them: a promise is waited for then alone. */
  schedules: Map<string, SeasonSchedule | undefined> | Promise<Map<string, SeasonSchedule | undefined>>,
  o: { readOnly?: boolean } = {}
): Promise<Map<string, number>> {
  const ids = [...new Set(seasonIds)];
  const out = new Map<string, number>();
  if (!ids.length) return out;
  void Promise.resolve(schedules).catch(() => {}); // awaited below, where a mark is worked out again
  const rows = await keptMarks(userId, ids);
  const now = Date.now();
  const missed: Kept[] = [];
  for (const r of rows) {
    if (r.current && r.mark !== null && (r.next_at === null || new Date(r.next_at).getTime() > now)) out.set(r.season_id, r.mark === ALL ? EVERYTHING : r.mark);
    else missed.push(r);
  }
  if (!missed.length) return out;
  // Worked out as always (each a few reads), then kept with the versions read above: a write since then leaves the row behind, so it's
  // worked out again next time, never served stale.
  const made = await Promise.all(missed.map(async (r) => [r, await seenThrough(userId, r.season_id)] as const));
  if (o.readOnly) {
    for (const [r, mark] of made) out.set(r.season_id, mark);
    return out;
  }
  const [starts, airings] = await Promise.all([nextStarts(missed.map((r) => r.season_id as string)), schedules]);
  const keep = made.map(([r, mark]): KeepMark => {
    out.set(r.season_id, mark);
    const times = (airings.get(r.season_id)?.episodes ?? []).flatMap((e) => {
      const at = e.airAt ? Date.parse(e.airAt) : NaN;
      return [at, at + (e.runtimeMin ?? DEFAULT_RUNTIME_MIN) * 60_000];
    });
    const games = starts.get(r.season_id);
    const past = [...times.filter((t) => t <= now), ...(games?.last ? [games.last] : [])];
    const next = Math.min(...times.filter((t) => t > now), games?.next ?? Infinity);
    const nextAt = Math.min(next, now + heldFor(past.length && !Number.isFinite(next) ? Math.max(...past) : null, now));
    return { user_id: userId, season_id: r.season_id, mark: Number.isFinite(mark) ? mark : ALL, user_v: r.user_v, season_v: r.season_v, games: r.games, next_at: Number.isFinite(nextAt) ? new Date(nextAt).toISOString() : null };
  });
  await keepMarks(keep);
  return out;
}

/** A mark to keep, as the insert reads it. */
export type KeepMark = { user_id: string; season_id: string; mark: number; user_v: string; season_v: string; games: string; next_at: string | null };

/** Marks worked out, kept (a failure logged: they're served, and worked out again next time). In one order, by season, as cards.ts
 *  keepCards keeps cards: two loads of one person's Home that miss the same seasons would otherwise take their rows in whatever order
 *  the misses came, and could deadlock. `db`: the checks' (card-deadlocks.js). */
export async function keepMarks(keep: KeepMark[], db: Queryable = pool) {
  try {
    await db.query(
      `INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games, next_at, made_at)
       SELECT x.user_id, x.season_id, x.mark, $2, $3, x.user_v, x.season_v, x.games, x.next_at, now()
         FROM json_to_recordset($1::json) AS x(user_id TEXT, season_id UUID, mark INT, user_v BIGINT, season_v BIGINT, games TEXT, next_at TIMESTAMPTZ)
        ORDER BY x.user_id COLLATE "C", x.season_id
       ON CONFLICT (user_id, season_id) DO UPDATE SET mark = EXCLUDED.mark, engine = EXCLUDED.engine, format = EXCLUDED.format, user_v = EXCLUDED.user_v,
         season_v = EXCLUDED.season_v, games = EXCLUDED.games, next_at = EXCLUDED.next_at, made_at = EXCLUDED.made_at`,
      [JSON.stringify(keep), ENGINE, CARDS_FORMAT]
    );
  } catch (e) {
    console.error("[cards] keeping marks:", e);
  }
}

/** Each season's next sports game to start (a game begun can be one you've shown: guard.ts shownBegun) and the last that has, by season. */
async function nextStarts(seasonIds: string[]): Promise<Map<string, { next: number | null; last: number | null }>> {
  const { rows } = await pool.query(
    "SELECT season_id, min(starts_at) FILTER (WHERE starts_at > now()) AS next, max(starts_at) FILTER (WHERE starts_at <= now()) AS last FROM season_events WHERE season_id = ANY($1::uuid[]) GROUP BY season_id",
    [seasonIds]
  );
  const ms = (x: Date | null) => (x ? new Date(x).getTime() : null);
  return new Map(rows.map((r) => [r.season_id as string, { next: ms(r.next), last: ms(r.last) }]));
}
