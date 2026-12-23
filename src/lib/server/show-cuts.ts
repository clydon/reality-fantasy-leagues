import { pool } from "./db";

// The person in front of a show's name on Channels (docs/PLAN-hub.md, slice 6; db/migrations/0499): cut out of its header picture on our own
// machine by scripts/show-cuts.js, kept here, and handed out with the show while its header is still the picture they were cut from.

/** As shows.cut keeps it. */
export interface StoredCut {
  of: string;
  v: string;
  x: number;
  top: number;
  crowd: boolean;
  cover: number;
  off?: boolean;
}

/** What a phone is told: where the head is (shares of the picture), how much of the name they'd hide, and their pictures' version; no `v`, nobody
 *  to stand forward (a crowd), only where the faces are. */
export interface ShowCut {
  x: number;
  top: number;
  cover: number;
  v?: string;
}

/** The cut-out to use with this header picture, if any: another picture since, or the desk's switch, and there's none. */
export function cutFor(cut: StoredCut | null | undefined, backdrop: string | null | undefined): ShowCut | null {
  if (!cut || cut.off || !backdrop || cut.of !== backdrop) return null;
  return { x: cut.x, top: cut.top, cover: cut.cover, ...(cut.crowd ? {} : { v: cut.v }) };
}

/** One of a show's two pictures, at the version asked for (another's address is never answered with this one's: it's kept for good). */
export async function cutPicture(showId: string, side: "near" | "far", v: string): Promise<Buffer | null> {
  const { rows } = await pool.query(`SELECT ${side} AS picture FROM show_cuts WHERE show_id = $1 AND v = $2`, [showId, v]);
  return (rows[0]?.picture as Buffer | undefined) ?? null;
}
