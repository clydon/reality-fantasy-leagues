import { whoIsTold, type OnTheCouch, type Told } from "@/lib/who-hears";
import { pool } from "./db";
import { seenThrough, sharesSql } from "./guard";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { PERSON_NAME_SQL } from "./person-name";

/**
 * Who on a couch hears of something somebody did on a show (lib/who-hears.ts has the rule), and who of them can be named to whoever did it. `seen`: how far they
 * have to be, for something about an episode. Everything that tells the couch about a show goes by this: nothing asks the couch's members by itself.
 */
export async function whoHears(o: { couchId: string; seasonId: string; by: string; seen?: number | null }): Promise<Told> {
  const { rows } = await pool.query<Omit<OnTheCouch, "seen">>(
    `SELECT m.user_id AS "userId", ${PERSON_NAME_SQL("u")} AS name,
            EXISTS (SELECT 1 FROM show_follows f WHERE f.user_id = m.user_id AND f.season_id = $2 AND f.following) AS follows,
            EXISTS (SELECT 1 FROM league_memberships lm JOIN leagues l ON l.id = lm.league_id ${LEAGUE_SEASON_JOIN}
                     WHERE lm.user_id = m.user_id AND lm.player_id IS NOT NULL AND l.couch_id = m.couch_id AND ss.id = $2 AND l.deleted_at IS NULL AND l.solo IS NULL) AS plays,
            ${sharesSql("where", "m.user_id", "$2")} AS shown
       FROM couch_members m JOIN "user" u ON u.id = m.user_id
      WHERE m.couch_id = $1 AND m.user_id <> $3
      ORDER BY m.joined_at, m.user_id`,
    [o.couchId, o.seasonId, o.by]
  );
  const seen = o.seen ?? null;
  const near = rows.filter((r) => r.follows || r.plays);
  return whoIsTold(await Promise.all(near.map(async (r) => ({ ...r, seen: seen === null ? 0 : await seenThrough(r.userId, o.seasonId) }))), seen);
}
