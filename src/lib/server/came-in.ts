import type { Pool, PoolClient } from "pg";
import StateLogic from "@/lib/game/state-logic.js";
import { pool } from "./db";

// Somebody who only comes in partway through a season (BACKLOG 1095; docs/PLAN-story-games.md, "Somebody who only comes in later"). A season's list has them from the start, so anything that lists its
// people could name them to somebody who hasn't got there: the plainest spoiler there is. `season_cast.shown_from` is the episode they come in at, null where they were there from the start or nobody's
// said; a sport's is its own (sports/cast.ts), and nothing here touches one.
//
// THE RULE, wherever it's read: they're there from when somebody's seen the episode they come in at. Here (SHOWN, for a read of season_cast), for who's in at an episode (db/who-is-in.js toCome), and in a
// game (state-logic.js ComeInLogic, from `castaway.inFrom`, which each game is given with their name and picture).
//
// WHAT WE KNOW IT FROM: our research, which is asked each episode who's new (formatState.newcomers). The latest episode any answer still standing says it of, unless a result has them in it before that:
// somebody who left and came back isn't new, and nor is somebody a reader only noticed late. A season nobody has said anything about stays as it is.

type Db = Pool | PoolClient;

/** SQL: whether a season_cast row (`c`) is there for somebody who's seen through `$n` (a parameter, or any SQL number). */
export const SHOWN = (c: string, through: string) => `(${c}.shown_from IS NULL OR ${c}.shown_from <= greatest(${through}, 1))`;

/** A mark as SQL takes it: everything seen is a number no season gets to. */
export const upTo = (mark: number) => (Number.isFinite(mark) ? mark : 100_000);

/** `$1`: a season, or null for every one there is. */
const FILL = `WITH said AS (
    SELECT c.id, x.n
      FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id
      CROSS JOIN LATERAL (
        SELECT DISTINCT r.episode_number AS n FROM episode_research r,
               jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'formatState'->'newcomers') = 'array' THEN r.payload->'formatState'->'newcomers' ELSE '[]'::jsonb END) w
         WHERE r.show_id = ss.show_id AND r.season_number = ss.season_number AND r.withdrawn_at IS NULL AND r.episode_number > 1 AND lower(btrim(w->>'name')) = lower(btrim(c.name))) x
     WHERE c.provider_ids IS NULL AND ($1::uuid IS NULL OR c.season_id = $1)
       AND NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = c.season_id AND d.status = 'accepted' AND d.episode_number < x.n
                          AND lower(btrim(COALESCE(d.applied->>'castawayName', d.castaway_name))) = lower(btrim(c.name)))
  ), at AS (
    SELECT c.id, (SELECT max(n) FROM said WHERE said.id = c.id) AS n FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id
     WHERE c.provider_ids IS NULL AND ($1::uuid IS NULL OR c.season_id = $1)
       AND EXISTS (SELECT 1 FROM episode_research r WHERE r.show_id = ss.show_id AND r.season_number = ss.season_number)
  )
  UPDATE season_cast c SET shown_from = at.n FROM at WHERE at.id = c.id AND c.shown_from IS DISTINCT FROM at.n RETURNING c.season_id AS season`;

/**
 * When each of a season's people comes in, by what our research says now, then every game on it told (its copy of them is where its own screens read it). Run whenever results come in or its people do,
 * and over every season once a day (fillAllDaily), for one that got here some other way. Answers how many seasons changed.
 */
export async function fillShownFrom(seasonId: string | null, db: Db = pool): Promise<number> {
  const { rows } = await db.query<{ season: string }>(FILL, [seasonId]);
  const seasons = [...new Set(rows.map((r) => r.season))];
  if (db !== pool) return seasons.length; // (a write's own transaction: its caller tells the games once it's in)
  for (const id of seasons) await tellGames(id).catch((e) => console.error(`[came-in] couldn't tell ${id}'s games who comes in later:`, e));
  return seasons.length;
}

/** When every season was last gone over, here. It takes a few seconds over all there is, so once as the server's first asked and once a day after. */
let gone = 0;
/** Every season gone over, when it's a day since it was (the bot clock's calls: api/cron/bot-research). Never throws. */
export async function fillAllDaily(now = Date.now()): Promise<void> {
  if (now - gone < 86_400_000) return;
  gone = now;
  await fillShownFrom(null).catch((e) => console.error("[came-in] every season:", e));
}

/** Whoever of these hasn't come in for somebody who's seen through `mark` (`from`: shown_from, null where they were there from the start). */
export const toCome = <T extends { from?: number | null }>(people: readonly T[], mark: number): T[] => people.filter((c) => (c.from ?? 1) > Math.max(1, mark));
/** A season's starting team as far as it can be there: none while it's named after somebody who hasn't come in ("Bananas & Tony", listed from the start with a Tony of Episode 2). */
export const teamThere = (team: string | null, later: readonly { name: string; goesBy?: string | null }[]): string | null => (team && later.some((c) => StateLogic.ComeInLogic.nameHas(team, c)) ? null : team);

/** A season's games given its people again, as any change to them is (season-cast.ts). */
async function tellGames(seasonId: string): Promise<void> {
  const { applyApprovedCastToLeagues, seasonCastRows } = await import("./season-cast");
  const { rows } = await pool.query<{ slug: string; number: number; held: number | null }>(
    "SELECT s.slug, ss.season_number AS number, ss.tribes_from_episode AS held FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND ss.cast_approved_at IS NOT NULL",
    [seasonId]
  );
  if (rows[0]) await applyApprovedCastToLeagues(rows[0].slug, rows[0].number, await seasonCastRows(seasonId), rows[0].held);
}

/** Whoever comes into a season after its start, with when. */
export async function comersOf(seasonId: string): Promise<{ id: string; name: string; goesBy: string | null; from: number }[]> {
  const { rows } = await pool.query('SELECT id, name, goes_by AS "goesBy", shown_from AS "from" FROM season_cast WHERE season_id = $1 AND shown_from > 1 AND provider_ids IS NULL', [seasonId]);
  return rows;
}
