import type { PoolClient } from "pg";
import * as Air from "@/lib/game/air-schedule.js";
import type { ListedEpisode } from "@/lib/game/listing";
import { placeListed, type KeptEpisode } from "@/lib/game/listed-days";
import { pool, tx } from "./db";

// The episodes a listing gives a day and no hour (most streaming services': docs/BACKLOG.md 1097; migration 0538; src/lib/game/day-only.js says what such an episode goes by till its hour's known).
//
//   writeListed     a listing's episodes, as they're read (add-show.ts: adding a show, the daily job, the desk's listing, the library's importer): one with no hour is kept as that, one whose
//                   day hasn't moved stays as it is, and the hour we've found goes on any that has none
//   keepHours       the daily job's: anything here that's a bare noon marked for what it is, and the hour put wherever it's known. Only ever on an episode whose day hasn't begun: nothing
//                   that's been moves, and no lock that's passed opens again
//
// The hour itself is our bot's to find, once: air-hour-ask.ts. (Apart from this, so adding a show doesn't load the desk and the bot with it.) An hour the listing gives, and one somebody set on the desk, is never touched: the first
// leaves nothing to find, the second leaves the listing's own times out altogether (show_seasons.times_held_at). A whole season out at once is out in the morning, as it says.

type Db = Pick<PoolClient, "query">;
const NY = "America/New_York";

/** The first moment a day of its listing's is on, in New York (`e`: its season_episodes row). Before it, an episode's still to come, whatever its hour. */
export const BEGINS = "(e.listed_day::timestamp AT TIME ZONE 'America/New_York')";

/** A start off its own row, marked as season_air_dates marks it (day-only.js): for the few that don't read it there. */
export const MARKED = "air_at + CASE WHEN no_hour THEN interval '1 millisecond' ELSE interval '0' END";

interface Hour {
  episode: number;
  at: string | null;
  shift: number;
  every: boolean;
}
const hourOf = async (db: Db, seasonId: string): Promise<Hour | null> => {
  const { rows } = await db.query(`SELECT episode, to_char(at, 'HH24:MI') AS at, day_shift AS shift, every FROM season_hours WHERE season_id = $1 AND done_at IS NOT NULL`, [seasonId]);
  return (rows[0] as Hour | undefined) ?? null;
};

/** The hour a season's known to have, put on each of its episodes to come that has none; how many. */
export async function place(db: Db, seasonId: string, now: Date): Promise<number> {
  const hour = await hourOf(db, seasonId);
  if (!hour?.at) return 0;
  const { rows } = await db.query<{ number: number; day: string }>(
    `SELECT e.number, to_char(e.listed_day, 'YYYY-MM-DD') AS day FROM season_episodes e JOIN show_seasons ss ON ss.id = e.season_id
      WHERE e.season_id = $1 AND e.no_hour AND e.source <> 'admin' AND ss.release <> 'binge' AND ${BEGINS} > $2 AND ($3 OR e.number = $4) ORDER BY e.number`,
    [seasonId, now, hour.every, hour.episode]
  );
  let n = 0;
  for (const e of rows) {
    const at = Air.zonedToUtc(Air.addDays(e.day, hour.shift), hour.at, NY);
    if (at.getTime() <= now.getTime()) continue;
    await db.query("UPDATE season_episodes SET air_at = $3, no_hour = false, updated_at = now() WHERE season_id = $1 AND number = $2 AND no_hour", [seasonId, e.number, at]);
    n++;
  }
  // The season's own, for one its listing hasn't dated yet: only where nobody's set one, and only as it's kept (its own zone's clock).
  if (hour.every && hour.shift === 0) {
    const { rowCount } = await db.query("UPDATE show_seasons SET air_time = $2, updated_at = now() WHERE id = $1 AND air_time IS NULL AND times_held_at IS NULL AND air_tz = $3", [seasonId, hour.at, NY]);
    if (rowCount) await db.query("UPDATE season_hours SET on_season = true WHERE season_id = $1", [seasonId]);
  }
  return n;
}

/** Its listing has moved the days about, or it's another listing now: what we'd found is for days that aren't there any more, so it's asked again from the beginning. */
export async function askAgain(db: Db, seasonId: string): Promise<void> {
  const { rows } = await db.query<{ ours: string | null }>("SELECT CASE WHEN on_season THEN to_char(at, 'HH24:MI') END AS ours FROM season_hours WHERE season_id = $1", [seasonId]);
  if (!rows[0]) return;
  if (rows[0].ours) await db.query("UPDATE show_seasons SET air_time = NULL, updated_at = now() WHERE id = $1 AND times_held_at IS NULL AND air_time = $2::time", [seasonId, rows[0].ours]);
  await db.query("DELETE FROM season_hours WHERE season_id = $1", [seasonId]);
}

/** Write a listing season's episodes (only its own rows research hasn't reported on: research and an admin win). */
export async function writeListed(db: Db, seasonId: string, episodes: ListedEpisode[], now: Date): Promise<void> {
  const { rows } = await db.query<{ number: number; at: Date | null; no_hour: boolean; day: string | null }>(
    "SELECT number, air_at AS at, no_hour, to_char(listed_day, 'YYYY-MM-DD') AS day FROM season_episodes WHERE season_id = $1 AND source = 'listing' AND reported_in IS NULL",
    [seasonId]
  );
  const had = new Map<number, KeptEpisode>(rows.map((r) => [r.number, { at: r.at ? r.at.getTime() : null, noHour: r.no_hour, day: r.day }]));
  let moved = false;
  for (const e of episodes) {
    const p = placeListed(had.get(e.number) ?? null, e, now.getTime());
    moved ||= p.moved;
    await db.query(
      `INSERT INTO season_episodes (season_id, number, air_at, runtime_min, title, no_hour, listed_day, source, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'listing', now())
       ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at, no_hour = EXCLUDED.no_hour, listed_day = EXCLUDED.listed_day, runtime_min = EXCLUDED.runtime_min, title = EXCLUDED.title, updated_at = now()
       WHERE season_episodes.source = 'listing' AND season_episodes.reported_in IS NULL`,
      [seasonId, e.number, p.at === null ? null : new Date(p.at), e.runtimeMin, e.title, p.noHour, p.day]
    );
  }
  if (moved) {
    await askAgain(db, seasonId);
    // (Those that didn't move had the hour we've just let go of: they're a day again till it's found.)
    await db.query(
      `UPDATE season_episodes e SET no_hour = true, air_at = (e.listed_day + time '21:00') AT TIME ZONE 'America/New_York', updated_at = now()
        WHERE e.season_id = $1 AND e.listed_day IS NOT NULL AND NOT e.no_hour AND e.source <> 'admin' AND ${BEGINS} > $2`,
      [seasonId, now]
    );
  } else await place(db, seasonId, now);
  await startEarlier(db, seasonId, now);
}

/**
 * An award show's ballot locks when it starts, so one that starts late by our clock is open while winners are read out: where whoever was asked (award_reads.starts_at, the latest asked of them) has it
 * earlier than its listing, the night starts then, and ends when it did. Never more than three hours, never once it's begun, and never over a time somebody set. Whether it moved.
 */
export async function startEarlier(db: Db, seasonId: string, now = new Date()): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE season_episodes e SET air_at = r.at, no_hour = false, runtime_min = CASE WHEN e.no_hour THEN e.runtime_min ELSE e.runtime_min + round(extract(epoch FROM e.air_at - r.at) / 60)::int END, updated_at = now()
       FROM (SELECT starts_at AS at FROM award_reads WHERE season_id = $1 AND starts_at IS NOT NULL ORDER BY source = 'starts' DESC, tried_at DESC LIMIT 1) r, show_seasons ss
      WHERE e.season_id = $1 AND ss.id = e.season_id AND ss.times_held_at IS NULL AND e.source <> 'admin' AND e.number = (SELECT min(number) FROM season_episodes WHERE season_id = $1)
        AND r.at > $2 AND e.air_at > $2 AND ((e.air_at > r.at AND e.air_at <= r.at + interval '3 hours') OR (e.no_hour AND abs(extract(epoch FROM e.air_at - r.at)) < 43200))`,
    [seasonId, now]
  );
  return !!rowCount;
}

/**
 * The daily job's turn: a noon that stands for no hour, wherever one's still kept as a time, is marked and moved to its evening (migration 0538's own rule, which saw to what was here already), and
 * an hour we know goes on whatever has none. Episodes whose day hasn't begun, and no others. How many it put right.
 */
export async function keepHours(now = new Date()): Promise<number> {
  const { rowCount: marked } = await pool.query(
    `UPDATE season_episodes se SET no_hour = true, listed_day = (se.air_at AT TIME ZONE 'UTC')::date,
            air_at = CASE WHEN ss.release = 'binge' THEN se.air_at ELSE ((se.air_at AT TIME ZONE 'UTC')::date + time '21:00') AT TIME ZONE 'America/New_York' END, updated_at = now()
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE se.season_id = ss.id AND s.kind IS DISTINCT FROM 'sport' AND ss.air_time IS NULL AND se.source = 'listing' AND NOT se.no_hour AND se.listed_day IS NULL
        AND (se.air_at AT TIME ZONE 'UTC')::time = '12:00' AND ((se.air_at AT TIME ZONE 'UTC')::date::timestamp AT TIME ZONE 'America/New_York') > $1
        AND NOT EXISTS (SELECT 1 FROM season_episodes o WHERE o.season_id = ss.id AND o.air_at IS NOT NULL AND NOT o.no_hour AND (o.air_at AT TIME ZONE 'UTC')::time <> '12:00')`,
    [now]
  );
  const { rows } = await pool.query<{ id: string }>(
    `SELECT DISTINCT e.season_id AS id FROM season_episodes e JOIN season_hours h ON h.season_id = e.season_id WHERE e.no_hour AND h.done_at IS NOT NULL AND ${BEGINS} > $1`,
    [now]
  );
  let placed = 0;
  for (const s of rows) placed += await tx((c) => place(c, s.id, now));
  return (marked ?? 0) + placed;
}
