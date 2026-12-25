import type { PoolClient } from "pg";
import { isUuid, type SessionUser } from "./auth-helpers";
import { makeCode, normalizeCode } from "./codes";
import { requireCouch } from "./couches";
import { pool, HttpError } from "./db";

// A game's own link (docs/PLAN-ways-in.md, slice 1b; game_invites, migration 0517): /join/T4KW9P, to one game and to nothing else of its couch's. Whoever
// comes in by it has a seat in the game and no place on the couch (couches.ts): a guest. The page it opens says the game, who sent it and who's in it, and
// never whose couch it's on, how many are on it or what else it plays; what coming in does is couch-joins.ts's, as it is for somebody on the couch.
//
// Anybody on the couch has one a game, made the first time they'd send it. It's as good as their place on the couch: somebody who's come off it, or was only
// ever in the game, brings nobody in. Its letters lead nowhere else (codes.ts), so whatever knows only of couches' codes says there's no such code.

/** Which game a code's for, and whose it is. */
export interface GameCode {
  code: string;
  leagueId: string;
  couchId: string;
  /** Whoever sent it, and the first name they go by. */
  by: string;
  from: string | null;
}

/** The game a code leads to; null for none: never one, stopped, the game or its couch deleted, or whoever made it off the couch. */
export async function gameOfCode(raw: unknown): Promise<GameCode | null> {
  const code = normalizeCode(raw);
  if (!code) return null;
  const { rows } = await pool.query(
    `SELECT i.league_id, l.couch_id, i.created_by, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS from_name
       FROM game_invites i JOIN leagues l ON l.id = i.league_id AND l.deleted_at IS NULL AND l.solo IS NULL
       JOIN couches c ON c.id = l.couch_id AND c.deleted_at IS NULL
       JOIN couch_members cm ON cm.couch_id = c.id AND cm.user_id = i.created_by
       JOIN "user" u ON u.id = i.created_by
      WHERE i.code = $1 AND (i.expires_at IS NULL OR i.expires_at > now())`,
    [code]
  );
  const r = rows[0];
  return r ? { code, leagueId: r.league_id, couchId: r.couch_id, by: r.created_by, from: r.from_name ?? null } : null;
}

/** The game a code leads to, or the 404 it is. */
export async function gameAt(raw: unknown): Promise<GameCode> {
  const found = await gameOfCode(raw);
  if (!found) throw new HttpError(404, "No game with that code. Check it with whoever sent it.");
  return found;
}

/** Whether a code is a game's own, as its link's page asks before it draws anything (app/(new)/join/[code]). One that's stopped working is still a game's. */
export async function isGameCode(raw: unknown, db: Pick<PoolClient, "query"> = pool): Promise<boolean> {
  const code = normalizeCode(raw);
  return !!code && (await db.query("SELECT 1 FROM game_invites WHERE code = $1", [code])).rows.length > 0;
}

/** Your link for a game on a couch you're on: yours if there's one, else a new one. */
export async function gameCode(user: SessionUser, couchId: string, leagueId: string): Promise<{ code: string }> {
  if ((await requireCouch(user, couchId)) === "viewer") throw new HttpError(403, "Only people on the couch invite to its games");
  const { rows } = isUuid(leagueId)
    ? await pool.query(
        `SELECT (SELECT i.code FROM game_invites i WHERE i.league_id = l.id AND i.created_by = $3 AND (i.expires_at IS NULL OR i.expires_at > now()) ORDER BY i.created_at LIMIT 1) AS code
           FROM leagues l WHERE l.id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL AND l.solo IS NULL`,
        [leagueId, couchId, user.id]
      )
    : { rows: [] };
  if (!rows.length) throw new HttpError(404, "That game isn't on this couch");
  if (rows[0].code) return { code: rows[0].code as string };
  return {
    code: await makeCode(pool, async (code) => {
      const made = await pool.query("INSERT INTO game_invites (code, league_id, created_by) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING RETURNING code", [code, leagueId, user.id]);
      return made.rows.length > 0;
    }),
  };
}
