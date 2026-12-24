import type { LeagueState } from "@/lib/game/types";
import { pool } from "./db";
import { readyLeague } from "./league-read";
import { LEAGUE_SEASON_JOIN } from "./league-season";

// Step 2.6 (docs/PLAN-sports-ready.md; BACKLOG 218), the clock's half of sport-pace.ts: every sports game at its own pace readied,
// so a seat the next game's start has passed moves on within the hour even when nobody reads it (the hub and Tonight read a
// person's mark from the game's state: guard.ts paceMark). Run by the hourly sports job (db/sports-refresh.js) after its refresh,
// so a game's start it has just learned of (a makeup, a moved game) counts. A read with nothing due writes nothing.

/** Readies every sports game at its own pace (`only`: these leagues alone, a check's). Answers how many were read. */
export async function keepAllSportPace(only?: string[]): Promise<number> {
  const { rows } = await pool.query(
    `SELECT l.id, l.state FROM leagues l
       JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'sport'
      WHERE l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''
        AND l.settings->>'ownPace' = 'true' AND ($1::uuid[] IS NULL OR l.id = ANY($1::uuid[]))`,
    [only ?? null]
  );
  let read = 0;
  for (const r of rows) {
    try {
      await readyLeague(r.id as string, r.state as LeagueState);
      read++;
    } catch (e) {
      // One game's bad state mustn't hold up the rest.
      console.error(`[sport-pace] league ${r.id}:`, e);
    }
  }
  return read;
}

/**
 * The next week of every sports game whose last one is over, made within the hour. A week is made by whoever looks at the game first
 * (league-read.ts dueStamped `nextDue`), and Home and the lineup's reminder read the game as it's stored: somebody who didn't open a season
 * league between Monday's last game and Thursday's first was told nothing of a starter on a bye, by Home or by a push
 * (scripts/dev-test/due-check-sports.js, 2026-12-23). `only`: these seasons alone, a check's. Answers how many were read.
 */
export async function openNextWeeks(only?: string[]): Promise<number> {
  const { rows } = await pool.query(
    `SELECT l.id, l.state FROM leagues l ${LEAGUE_SEASON_JOIN}
       CROSS JOIN LATERAL (SELECT max((e->>'number')::int) AS n FROM jsonb_array_elements(CASE WHEN jsonb_typeof(l.state->'episodes') = 'array' THEN l.state->'episodes' ELSE '[]'::jsonb END) e) last
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = '' AND ($1::uuid[] IS NULL OR ss.id = ANY($1::uuid[]))
        AND last.n < COALESCE((l.settings->>'endEpisode')::int, last.n + 1)
        AND EXISTS (SELECT 1 FROM season_events x WHERE x.season_id = ss.id AND x.episode = last.n)
        AND EXISTS (SELECT 1 FROM season_events x WHERE x.season_id = ss.id AND x.episode > last.n)
        AND NOT EXISTS (SELECT 1 FROM season_events x LEFT JOIN sports_events f ON f.provider = x.provider AND f.league = x.league AND f.event_id = x.event_id
                         WHERE x.season_id = ss.id AND x.episode = last.n AND NOT COALESCE(f.final OR f.called IS NOT NULL, false))`,
    [only ?? null]
  );
  for (const r of rows) await readyLeague(r.id as string, r.state as LeagueState).catch((e) => console.error(`[next-week] league ${r.id}:`, e));
  return rows.length;
}
