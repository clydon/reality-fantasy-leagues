import type { SessionUser } from "../auth-helpers";
import { HttpError, pool } from "../db";
import { requireCouch } from "../couches";
import { switchOn } from "../guard";

// I'm watching, for sports (docs/PLAN-sports-couch.md C2; migration 0451): who on a couch says they're watching a game right now.
// Presence, as a show's watch along is: only that couch sees it, and only from someone sharing When I'm watching (Settings, What your
// couch sees: share_where); you always see your own. The last day's marks only (a game's are shown while it's on: the page decides),
// and anyone with the game's live view open (sports_places, the last 20 minutes).
//
// I'm in, for a game that hasn't started (db/migrations/0515; the night's card on a league's Games tab): the same mark, made with when it starts. It says
// they'll be there and nothing more, so it's never "watching" till they open the game once it's on; and everybody on the couch sees it, since saying so to
// them is all it does.
//
// Just me (src/new/just-me.ts): somebody with the couch's switch off on a game isn't told of on it, here or on Home (watching-now.ts), not even to
// themselves, so their own pages say what everybody's do. Turned off, their marks on it are taken back, on every couch of theirs (`everywhere`).
//
// Closed by their own hand (the user, 2026-12-27: "if your in a lobby you should be able to quit"), they aren't on it: the mark's taken back (`left`), and their place there says
// so (OUT). I'm in stands: it's about tonight, not about being on it now.
//
//   GET  /api/sports/watching?couch=&league=   { watching: [{ game, userId, name }], in: [the same: who said so before it started] }
// And with nobody else from the couch on it, its letters let nobody else in (letters.ts shutBehind).
//   POST /api/sports/watching?couch=           { league, game, on, at?: when it starts, everywhere?, left? }

export interface Watching {
  game: string;
  userId: string;
  name: string;
}

const LEAGUE = /^[a-z0-9-]+\/[a-z0-9.-]+$/;
const ID = /^[\w.-]{1,40}$/;

/** Whether a mark (`w`) is only I'm in: made before the game started, and it not opened since. */
export const ONLY_IN = "COALESCE(w.created_at < w.starts_at, false)";

/** Whether a place (`p`) is one they've closed. */
export const OUT = "COALESCE(p.place->>'out' = 'true', false)";

/** SQL: `who` has the couch's switch off on `game`: the last word on it, kept with their place there (places.ts). */
export const JUST_ME = (who: string, game: string) =>
  `EXISTS (SELECT 1 FROM sports_places jm_ WHERE jm_.user_id = ${who} AND jm_.game_id = ${game} AND (jm_.place->>'just')::numeric > 0 AND jm_.updated_at > now() - interval '1 day')`;

export async function couchWatching(viewer: SessionUser, couchId: string, league: string): Promise<{ watching: Watching[]; in: Watching[] }> {
  if (!LEAGUE.test(league)) throw new HttpError(400, "Say which league");
  await requireCouch(viewer, couchId);
  // An I'm watching mark, or the live view open on the game (its place saved in the last 20 minutes): the same two the hub's Watching
  // now reads (watching-now.ts), so a league's page and the hub agree on who's watching (BACKLOG 424 j).
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT x.game_id, x.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who,
              bool_or(x.here AND (x.user_id = $3 OR ${switchOn("now", "x.user_id")})) AS here, bool_or(x.said) AS said
         FROM (
           SELECT w.game_id, w.user_id, NOT ${ONLY_IN} AS here, w.starts_at IS NOT NULL AS said FROM sports_watching w
            WHERE w.couch_id = $1 AND w.league = $2 AND w.created_at > now() - interval '1 day'
           UNION ALL
           SELECT p.game_id, p.user_id, true, false FROM sports_places p
            WHERE p.league = $2 AND p.updated_at > now() - interval '20 minutes' AND NOT ${OUT}
         ) x
         JOIN "user" u ON u.id = x.user_id
         JOIN couch_members m ON m.couch_id = $1 AND m.user_id = x.user_id
        WHERE NOT ${JUST_ME("x.user_id", "x.game_id")}
        GROUP BY x.game_id, x.user_id, who
     ) y WHERE y.here OR y.said ORDER BY y.game_id, y.user_id`,
    [couchId, league, viewer.id]
  );
  const of = (k: "here" | "said") => rows.filter((r) => r[k]).map((r) => ({ game: r.game_id as string, userId: r.user_id as string, name: r.who as string }));
  return { watching: of("here"), in: of("said") };
}

export async function setWatching(user: SessionUser, couchId: string, body: Record<string, unknown>, now = Date.now()): Promise<Awaited<ReturnType<typeof couchWatching>>> {
  const league = typeof body.league === "string" ? body.league.toLowerCase() : "";
  const game = typeof body.game === "string" ? body.game : "";
  if (!LEAGUE.test(league) || !ID.test(game)) throw new HttpError(400, "Which game? { league, game, on }");
  await requireCouch(user, couchId);
  // (A start that's been and gone, or more than two days off, isn't a game tonight: the mark's the plain one.)
  const at = typeof body.at === "string" ? Date.parse(body.at) : NaN;
  const starts = at > now && at < now + 2 * 86_400_000 ? new Date(at) : null;
  if (body.on === false) await pool.query(`DELETE FROM sports_watching w WHERE (couch_id = $1 OR $4) AND game_id = $2 AND user_id = $3 AND NOT ($5 AND ${ONLY_IN})`, [couchId, game, user.id, body.everywhere === true, body.left === true]);
  else
    await pool.query(
      `INSERT INTO sports_watching AS w (couch_id, game_id, user_id, league, created_at, starts_at) VALUES ($1, $2, $3, $4, $6, $5)
       ON CONFLICT (couch_id, game_id, user_id) DO UPDATE SET created_at = EXCLUDED.created_at, starts_at = COALESCE(EXCLUDED.starts_at, w.starts_at)`,
      [couchId, game, user.id, league, starts, new Date(now)]
    );
  return couchWatching(user, couchId, league);
}
