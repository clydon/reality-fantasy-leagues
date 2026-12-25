import { resolveNear } from "@/lib/faces";
import { pool } from "./db";

// Your own face, read by the signed-in layout with your session (release 1.3; the user, 2026-12-21: "on first load my face flashes as
// one of those generated faces, but I set mine to a picture"), so the header's avatar is drawn right in the page's first paint, before
// the home read that carries everyone's. The same three things the home read keeps for you (api/me/home): your colour, your face
// (as drawn: lib/faces.ts resolveFaces over everyone near you, as the home read resolves them) and your picture's version. Null
// where it couldn't be read: the screens then draw a quiet tile, never a face that guesses.

export interface OwnFace {
  colour: string | null;
  /** As drawn: "animal:<name>" or "initial". */
  face: string | null;
  picture: number | null;
}
/** With it, how many times something you'd been shown was hidden from you again (0493): the phone shows the pages it kept only while it's
 *  the same (src/new/kept-reads.tsx). And which Home they've asked for (lib/hub/whose.ts reads it), so the first paint is of the right one. `couch`: they're
 *  on one, for what Home says while it loads. */
export type OwnFaceRead = OwnFace & { hidden: number; hub: string | null; couch: boolean };

/** Somebody you share no couch with, and see: the others in a game you're a guest in, a guest in one of your couch's (docs/PLAN-ways-in.md), or somebody who came
 *  to a watch along of its by the letters (letters.ts), whose lines are in its Chat. Their name and the face they chose, never their photo: that's for people on
 *  a couch with them (profile.ts pictureOf). */
export interface GameMate {
  userId: string;
  name: string;
  colour: string | null;
  face: string | null;
}
/** Them all: whoever has a seat in a game of yours, or of one of your couches', or has come by its letters, and is on none of your couches. A public pool's strangers
 *  aren't. (To whoever came by them, the couch isn't: what they may know of it is the watch along's to say, while they're in it.) */
export async function gameMates(userId: string): Promise<GameMate[]> {
  const { rows } = await pool.query(
    `SELECT DISTINCT m.user_id, s.colour, s.face, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
       FROM league_memberships m JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL AND l.solo IS NULL
       JOIN "user" u ON u.id = m.user_id LEFT JOIN user_settings s ON s.user_id = m.user_id
      WHERE m.user_id <> $1
        AND (EXISTS (SELECT 1 FROM league_memberships me WHERE me.league_id = l.id AND me.user_id = $1) OR EXISTS (SELECT 1 FROM couch_members mine WHERE mine.couch_id = l.couch_id AND mine.user_id = $1))
        AND NOT EXISTS (SELECT 1 FROM couch_members a JOIN couches c ON c.id = a.couch_id AND c.deleted_at IS NULL JOIN couch_members b ON b.couch_id = a.couch_id WHERE a.user_id = $1 AND b.user_id = m.user_id)
     UNION
     SELECT g.user_id, s.colour, s.face, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15)
       FROM couch_members mine JOIN watch_guests g ON g.couch_id = mine.couch_id AND g.out_why IS DISTINCT FROM 'taken' JOIN "user" u ON u.id = g.user_id LEFT JOIN user_settings s ON s.user_id = g.user_id
      WHERE mine.user_id = $1
        AND NOT EXISTS (SELECT 1 FROM couch_members a JOIN couches c ON c.id = a.couch_id AND c.deleted_at IS NULL JOIN couch_members b ON b.couch_id = a.couch_id WHERE a.user_id = $1 AND b.user_id = g.user_id)
      ORDER BY 1`,
    [userId]
  );
  return rows.map((r) => ({ userId: r.user_id, name: r.name, colour: r.colour ?? null, face: r.face ?? null }));
}

/**
 * Everyone near you (on your couches, or in your games: gameMates) and you, each one's face as drawn, and their first names: one animal each, as
 * the home read draws them (src/new/data.ts facesOf: the same people, the same rule).
 */
export async function facesNear(userId: string): Promise<{ drawn: Map<string, string>; names: Map<string, string>; raw: Map<string, string | null>; /** On none of their couches. */ passing: Set<string> }> {
  const mates = gameMates(userId);
  mates.catch(() => {}); // awaited below
  const { rows } = await pool.query(
    `SELECT DISTINCT b.user_id, s.face, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS name
       FROM couch_members a JOIN couches c ON c.id = a.couch_id AND c.deleted_at IS NULL
       JOIN couch_members b ON b.couch_id = a.couch_id JOIN "user" u ON u.id = b.user_id
       LEFT JOIN user_settings s ON s.user_id = b.user_id
      WHERE a.user_id = $1
     UNION
     SELECT u.id, s.face, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15)
       FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`,
    [userId]
  );
  const near = await mates;
  const raw = new Map([...rows.map((r) => [r.user_id as string, (r.face as string | null) ?? null] as const), ...near.map((m) => [m.userId, m.face] as const)]);
  return {
    drawn: resolveNear(rows.map((r) => ({ id: r.user_id as string, face: r.face })), near.map((m) => ({ id: m.userId, face: m.face }))),
    passing: new Set(near.map((m) => m.userId)),
    names: new Map([...rows.map((r) => [r.user_id as string, r.name as string] as const), ...near.map((m) => [m.userId, m.name] as const)]),
    raw,
  };
}

export async function readOwnFace(userId: string): Promise<OwnFaceRead | null> {
  try {
    const [{ rows }, near] = await Promise.all([
      pool.query(
        `SELECT s.colour, s.hub, (EXTRACT(EPOCH FROM p.updated_at) * 1000)::bigint AS picture, (SELECT count(*) FROM user_hidden_again h WHERE h.user_id = u.id)::int AS hidden,
                EXISTS (SELECT 1 FROM couch_members cm JOIN couches c ON c.id = cm.couch_id AND c.deleted_at IS NULL WHERE cm.user_id = u.id) AS couch
           FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id LEFT JOIN user_pictures p ON p.user_id = u.id WHERE u.id = $1`,
        [userId]
      ),
      facesNear(userId),
    ]);
    const r = rows[0];
    if (!r) return null;
    return { colour: (r.colour as string | null) ?? null, face: near.drawn.get(userId) ?? null, picture: r.picture != null ? Number(r.picture) : null, hidden: Number(r.hidden), hub: (r.hub as string | null) ?? null, couch: !!r.couch };
  } catch {
    return null;
  }
}
