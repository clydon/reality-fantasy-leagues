import { pool } from "./db";

// Your own face, read by the signed-in layout with your session (release 1.3; the user, 2026-12-21: "on first load my face flashes as
// one of those generated faces, but I set mine to a picture"), so the header's avatar is drawn right in the page's first paint, before
// the home read that carries everyone's. The same three things the home read keeps for you (api/me/home): your colour, your face
// choice (src/lib/faces.ts) and your picture's version. Null where it couldn't be read: the screens then draw a quiet tile, never a
// face that guesses.

export interface OwnFace {
  colour: string | null;
  face: string | null;
  picture: number | null;
}

export async function readOwnFace(userId: string): Promise<OwnFace | null> {
  try {
    const { rows } = await pool.query(
      `SELECT s.colour, s.face, (EXTRACT(EPOCH FROM p.updated_at) * 1000)::bigint AS picture
         FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id LEFT JOIN user_pictures p ON p.user_id = u.id WHERE u.id = $1`,
      [userId]
    );
    const r = rows[0];
    if (!r) return null;
    return { colour: (r.colour as string | null) ?? null, face: (r.face as string | null) ?? null, picture: r.picture != null ? Number(r.picture) : null };
  } catch {
    return null;
  }
}
