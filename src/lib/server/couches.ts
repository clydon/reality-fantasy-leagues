import type { PoolClient } from "pg";
import { once } from "./request-once";
import { pool, HttpError } from "./db";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { groupDisplayName } from "./league-groups";
import { ask } from "./ask";
import { personName } from "./person-name";

// Couches (db/migrations/0100): the lasting group of people a league is a game in, across seasons and shows.
//
// Being in a game never puts anybody on its couch (docs/PLAN-ways-in.md, slice 1). Only the couch's own code does, or somebody on it asking and
// them saying yes; and the desk, which says so as it signs somebody in to a seat. Somebody with a seat in a couch's game and no row here is a
// guest in that game: they have the game, and nothing else of the couch's. There's no mark of it anywhere to disagree with these rows. It was
// the other way round till December 2026 (0101 filled couches in from who played, and every look at Home put anybody with a seat back on), so
// code from before then puts every guest on the couch again as soon as they look: this only ever goes forward.
//
// Somebody's on a couch because they played one of its games when that put them there (couch_members.via 'game'), or in their own right
// ('couch': they started it, joined with its code, or were taken out of its games and stayed). Either way only leaving the couch, or whoever
// started it leaving them with just their games (just-this-game.ts), takes them off.

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function inStep(what: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (e) {
    console.error(`[couches] ${what}:`, e);
  }
}

/** A couch with members but no owner gets one: its maker if they're on it, else its earliest commissioner, else its earliest member (0101's rule). */
export async function ensureOwner(c: PoolClient, couchId: string) {
  await c.query(
    `UPDATE couch_members cm SET role = 'owner'
       FROM (SELECT m.user_id FROM couch_members m JOIN couches co ON co.id = m.couch_id
              WHERE m.couch_id = $1 AND NOT EXISTS (SELECT 1 FROM couch_members o WHERE o.couch_id = $1 AND o.role = 'owner')
              ORDER BY COALESCE(m.user_id = co.created_by, false) DESC,
                       EXISTS (SELECT 1 FROM league_memberships lm JOIN leagues l ON l.id = lm.league_id
                                WHERE l.couch_id = $1 AND lm.user_id = m.user_id AND lm.role = 'commissioner') DESC,
                       m.joined_at, m.user_id
              LIMIT 1) pick
      WHERE cm.couch_id = $1 AND cm.user_id = pick.user_id`,
    [couchId]
  );
}

/** Everyone in this league onto this couch. */
async function addLeagueMembers(c: PoolClient, couchId: string, leagueId: string) {
  await c.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at)
     SELECT $1, user_id, 'member', created_at FROM league_memberships WHERE league_id = $2
     ON CONFLICT (couch_id, user_id) DO NOTHING`,
    [couchId, leagueId]
  );
}

export async function newCouch(c: PoolClient, name: string, createdBy: string | null): Promise<string> {
  // Who can fill in its results starts as the desk's default for new couches (app_settings 'new_couch_fill', step 6b).
  const { rows } = await c.query(
    `INSERT INTO couches (name, created_by, results_by_anyone)
     VALUES ($1, $2, COALESCE((SELECT value <> 'false'::jsonb FROM app_settings WHERE key = 'new_couch_fill'), true)) RETURNING id`,
    [name.slice(0, 80), createdBy]
  );
  return rows[0].id as string;
}

/**
 * The couch somebody on none plays a show's games on: their own, made without asking as they start their first ("Riley's couch"; anybody they send its link to is on it later). The one
 * they've just themselves on, where they have it: a page read before it was made still says they're on none.
 */
export async function ownCouch(user: SessionUser): Promise<string> {
  return tx(async (c) => {
    // One each, however many starts come at once.
    await c.query("SELECT pg_advisory_xact_lock(hashtext('own-couch:' || $1))", [user.id]);
    const { rows } = await c.query(
      `SELECT m.couch_id AS id FROM couch_members m JOIN couches co ON co.id = m.couch_id AND co.deleted_at IS NULL
        WHERE m.user_id = $1 AND m.role = 'owner' AND NOT EXISTS (SELECT 1 FROM couch_members o WHERE o.couch_id = m.couch_id AND o.user_id <> $1) ORDER BY m.joined_at LIMIT 1`,
      [user.id]
    );
    if (rows.length) return rows[0].id as string;
    const id = await newCouch(c, `${personName(user)}’s couch`, user.id);
    await c.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'owner', 'couch')", [id, user.id]);
    return id;
  });
}

/** The desk signed somebody in to a seat, which says as it does that they join the couch too (desk/seats.tsx LinkSheet): they're on it (never a
 *  deleted one: it comes back with its own people). The only way a seat puts anybody on a couch: joining a game doesn't. */
export function joinedLeague(leagueId: string, userId: string): Promise<void> {
  return inStep(`join ${leagueId}`, () =>
    tx(async (c) => {
      const { rows } = await c.query(
        `INSERT INTO couch_members (couch_id, user_id) SELECT l.couch_id, $2 FROM leagues l JOIN couches co ON co.id = l.couch_id AND co.deleted_at IS NULL WHERE l.id = $1
         ON CONFLICT (couch_id, user_id) DO NOTHING RETURNING couch_id`,
        [leagueId, userId]
      );
      if (!rows.length) return;
      await ensureOwner(c, rows[0].couch_id);
      await askedBack(c, rows[0].couch_id, userId);
    })
  );
}

/** Somebody left with just their games is on the couch again because somebody meant it (a new link of the couch's, or the desk): that's over. One who's on it
 *  with this not said got there some other way, and there isn't one (scripts/dev-test/just-games-back.sql finds them). */
export const askedBack = (db: Pick<PoolClient, "query">, couchId: string, userId: string) =>
  db.query("UPDATE admin_changes SET undone_at = now(), undone_by = $2 WHERE entity = 'couch' AND entity_id = $1::text AND action = 'just-games' AND after->>'userId' = $2 AND undone_at IS NULL", [couchId, userId]);

/**
 * The new design took someone out of a game, or they left it there (backstage-members.ts): they stay on the couch, as
 * the mock has it. Once they're in none of its games they're on it in its own right, so classic's rule never prunes them.
 */
export function stayedOnCouch(leagueId: string, userId: string): Promise<void> {
  return inStep(`stay on ${leagueId}'s couch`, async () => {
    await pool.query(
      `UPDATE couch_members cm SET via = 'couch' FROM leagues l
        WHERE l.id = $1 AND cm.couch_id = l.couch_id AND cm.user_id = $2 AND cm.via = 'game'
          AND NOT EXISTS (SELECT 1 FROM league_memberships m JOIN leagues o ON o.id = m.league_id WHERE o.couch_id = l.couch_id AND m.user_id = $2)`,
      [leagueId, userId]
    );
  });
}

/**
 * Puts right a league of this person's that's on no couch (one made outside the app) before Home or a show reads it: it goes on its linked
 * group's, or on a new one of its own people. Never anybody onto a couch that's there already: a seat in its game doesn't make them its
 * people (a guest's look at Home would). A read with nothing to fix costs one query. A solo game (a public pool, a practice couch:
 * leagues.solo, step 9 part 3) is on no couch on purpose and is left alone. Answers whether anything was put right.
 */
export async function healCouches(userId: string): Promise<boolean> {
  const { rows } = await pool.query(
    "SELECT l.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.solo IS NULL AND l.couch_id IS NULL",
    [userId]
  );
  for (const r of rows) {
    await tx(async (c) => {
      const { rows: lr } = await c.query(
        `SELECT l.id, l.name, l.couch_id, l.group_id, l.created_by, g.name AS group_name, s.name AS show_name,
                l.settings->>'wikiSeason' AS season
           FROM leagues l LEFT JOIN league_groups g ON g.id = l.group_id
           LEFT JOIN shows s ON s.slug = l.settings->>'showId'
          WHERE l.id = $1 FOR UPDATE OF l`,
        [r.id]
      );
      const league = lr[0];
      // (Put on one meanwhile, by somebody else in it looking.)
      if (!league || league.couch_id) return;
      let couchId: string | null = null;
      if (league.group_id) {
        const { rows: sib } = await c.query(
          "SELECT couch_id FROM leagues WHERE group_id = $1 AND couch_id IS NOT NULL ORDER BY group_position NULLS LAST, name, id LIMIT 1",
          [league.group_id]
        );
        couchId = (sib[0]?.couch_id as string | undefined) ?? null;
      }
      const made = !couchId;
      if (!couchId) {
        const season = league.season == null ? null : Number(league.season);
        const name = league.group_id ? groupDisplayName(league.group_name, league.show_name, season) : league.name;
        couchId = await newCouch(c, name, league.created_by);
      }
      // The whole group comes along, so it stays one couch.
      const { rows: moved } = await c.query(
        "UPDATE leagues SET couch_id = $1 WHERE couch_id IS NULL AND (id = $2 OR (group_id IS NOT NULL AND group_id = $3)) RETURNING id",
        [couchId, league.id, league.group_id]
      );
      // A couch made for it is made of the people in it; one that was there has its own.
      if (made) for (const m of moved) await addLeagueMembers(c, couchId, m.id);
      await ensureOwner(c, couchId);
    });
  }
  return rows.length > 0;
}

/** When whoever started a couch left this person with just their games of it (just-this-game.ts), or null: never, or it was undone, or they've come
 *  back since by a yes. A link to the couch from before then is still in their messages, and doesn't put them back on it (couch-joins.ts). */
export async function leftWithGames(db: Pick<PoolClient, "query">, couchId: string, userId: string): Promise<Date | null> {
  const { rows } = await db.query(
    "SELECT max(created_at) AS at FROM admin_changes WHERE entity = 'couch' AND entity_id = $1::text AND action = 'just-games' AND after->>'userId' = $2 AND undone_at IS NULL",
    [couchId, userId]
  );
  return (rows[0]?.at as Date | null) ?? null;
}

/** 403 for a guest in this game: who else comes into it is its couch's to say. */
export async function notAGuest(user: SessionUser, leagueId: string): Promise<void> {
  if (isSuperAdminUser(user)) return;
  const { rows } = await pool.query(
    "SELECT 1 FROM leagues l WHERE l.id = $1 AND l.couch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = $2)",
    [leagueId, user.id]
  );
  if (rows.length) throw new HttpError(403, "Only whoever's hosting it can bring people in");
}

export type CouchRole = "owner" | "member";

/** This person's role on a couch: owner or member, "viewer" for a site admin who isn't on it. 404 otherwise, and for
 *  everyone once it's deleted (the desk's Delete: docs/PLAN-desk-parity.md part 6d; its page on the desk reads it). */
export function requireCouch(user: SessionUser, couchId: string): Promise<CouchRole | "viewer"> {
  // Once a request (request-once.ts): every part of a screen asks it.
  return once(`couch:${user.id}:${user.role ?? ""}:${couchId}`, () => readCouchRole(user, couchId));
}

/**
 * The door of a show's reads: 404 when the season isn't there, and requireCouch when a couch is asked for. Side by side, and the season
 * asked once a request (docs/PLAN-speed.md step 3): every read of a show began with the two in a row.
 */
export async function requireSeason(user: SessionUser, seasonId: string, couchId: string | null): Promise<void> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const couch = couchId ? requireCouch(user, couchId) : null;
  couch?.catch(() => {}); // awaited below, after the season's own answer
  const { rows } = await ask(pool, "SELECT 1 FROM show_seasons WHERE id = $1", [seasonId]);
  if (!rows.length) throw new HttpError(404, "Season not found");
  await couch;
}

async function readCouchRole(user: SessionUser, couchId: string): Promise<CouchRole | "viewer"> {
  if (!isUuid(couchId)) throw new HttpError(404, "Couch not found");
  const { rows } = await pool.query(
    "SELECT c.id, cm.role FROM couches c LEFT JOIN couch_members cm ON cm.couch_id = c.id AND cm.user_id = $2 WHERE c.id = $1 AND c.deleted_at IS NULL",
    [couchId, user.id]
  );
  if (!rows.length) throw new HttpError(404, "Couch not found");
  if (rows[0].role) return rows[0].role as CouchRole;
  if (isSuperAdminUser(user)) return "viewer";
  throw new HttpError(404, "Couch not found");
}

export interface CouchMember {
  userId: string;
  name: string;
  role: CouchRole;
  joinedAt: string;
  /** Their face (step 15 part 1): the colour they chose (null: from their id) and their picture's version (null: none). */
  colour: string | null;
  picture: number | null;
  /** The face they chose (src/lib/faces.ts; 0485): null for the one their id makes. */
  face: string | null;
}

/** Everyone on these couches, by couch, owners first then by when they joined (nobody, for a deleted couch). */
export async function couchMembers(couchIds: string[]): Promise<Map<string, CouchMember[]>> {
  const out = new Map<string, CouchMember[]>(couchIds.map((id) => [id, []]));
  if (!couchIds.length) return out;
  const { rows } = await pool.query(
    `SELECT cm.couch_id, cm.user_id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name, cm.role, cm.joined_at, s.colour, s.face,
            (EXTRACT(EPOCH FROM p.updated_at) * 1000)::bigint AS picture
       FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL JOIN "user" u ON u.id = cm.user_id
       LEFT JOIN user_settings s ON s.user_id = cm.user_id LEFT JOIN user_pictures p ON p.user_id = cm.user_id
      WHERE cm.couch_id = ANY($1::uuid[])
      ORDER BY (cm.role = 'owner') DESC, cm.joined_at, cm.user_id`,
    [couchIds]
  );
  for (const r of rows) {
    out.get(r.couch_id)?.push({
      userId: r.user_id,
      name: r.name,
      role: r.role,
      joinedAt: new Date(r.joined_at).toISOString(),
      colour: (r.colour as string | null) ?? null,
      picture: r.picture == null ? null : Number(r.picture),
      face: (r.face as string | null) ?? null,
    });
  }
  return out;
}
