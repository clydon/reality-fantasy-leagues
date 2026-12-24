import type { PointsBase, SavedPoints } from "@/lib/game/scoring-worth";
import { pool, HttpError } from "./db";
import { PERSON_NAME_SQL } from "./person-name";

// Points saved with a name (migration 0509; docs/design-round/scoring-spec.md, "Saved ones"): their maker's to change, anybody on the couch's
// to use. A game keeps the numbers it was given (scoring-sets.ts), never a pointer, so changing or deleting one here moves nobody's score.

export interface SavedSet extends SavedPoints {
  /** Who saved it, and whether that's you: only its maker changes it. */
  by: string;
  mine: boolean;
}
/** Where a game's saved points belong: its show, and its couch (null: a game of somebody's own). */
export interface SetPlace {
  showId: string | null;
  couchId: string | null;
}
export async function leagueShow(leagueId: string): Promise<SetPlace> {
  const { rows } = await pool.query("SELECT l.couch_id, s.id AS show_id FROM leagues l LEFT JOIN shows s ON s.slug = l.settings->>'showId' WHERE l.id = $1", [leagueId]);
  return { showId: rows[0]?.show_id ?? null, couchId: rows[0]?.couch_id ?? null };
}

const MOST_SAVED = 12;
/** The ones somebody can pick for a game here: the couch's, and their own from anywhere, the newest first. */
export async function savedSets(place: SetPlace, userId: string): Promise<SavedSet[]> {
  if (!place.showId) return [];
  const { rows } = await pool.query(
    `SELECT p.id, p.name, p.base, p.points, p.user_id, ${PERSON_NAME_SQL("u")} AS by FROM point_sets p JOIN "user" u ON u.id = p.user_id
      WHERE p.show_id = $1 AND (p.user_id = $2 OR p.couch_id = $3) ORDER BY p.updated_at DESC LIMIT $4`,
    [place.showId, userId, place.couchId, MOST_SAVED]
  );
  return rows.map((r) => ({ id: r.id, name: r.name, base: r.base, points: r.points, by: r.by, mine: r.user_id === userId }));
}

function nameOf(v: unknown): string {
  const name = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 24) throw new HttpError(400, "Give them a name, 2 to 24 letters");
  return name;
}
/** A name somebody has already, said as itself. */
const taken = (name: string) => (e: unknown): never => {
  if ((e as { code?: string }).code === "23505") throw new HttpError(409, `You’ve got “${name}” already. Pick another name`);
  throw e;
};

/** Saves a set: a new name, or into one of your own (`into`), which keeps its name. */
export async function saveSet(place: SetPlace, userId: string, o: { name?: unknown; into?: unknown; base: PointsBase; points: Record<string, number> }): Promise<SavedPoints> {
  if (!place.showId) throw new HttpError(400, "These points can’t be saved with a name");
  if (typeof o.into === "string") {
    const { rows } = await pool.query("UPDATE point_sets SET base = $3, points = $4::jsonb, updated_at = now() WHERE id::text = $1 AND user_id = $2 RETURNING id, name, base, points", [o.into, userId, o.base, JSON.stringify(o.points)]);
    if (!rows[0]) throw new HttpError(404, "Those saved points aren’t yours to change");
    return rows[0];
  }
  const name = nameOf(o.name);
  const { rows } = await pool.query("INSERT INTO point_sets (user_id, couch_id, show_id, name, base, points) VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING id, name, base, points", [userId, place.couchId, place.showId, name, o.base, JSON.stringify(o.points)]).catch(taken(name));
  return rows[0];
}
/** Renames one of yours. */
export async function renameSet(userId: string, id: string, v: unknown): Promise<void> {
  const name = nameOf(v);
  const { rowCount } = await pool.query("UPDATE point_sets SET name = $3, updated_at = now() WHERE id::text = $1 AND user_id = $2", [id, userId, name]).catch(taken(name));
  if (!rowCount) throw new HttpError(404, "Those saved points aren’t yours to change");
}
/** Deletes one of yours: the games on it keep their points, and its name on their page. */
export async function deleteSet(userId: string, id: string): Promise<void> {
  const { rowCount } = await pool.query("DELETE FROM point_sets WHERE id::text = $1 AND user_id = $2", [id, userId]);
  if (!rowCount) throw new HttpError(404, "Those saved points aren’t yours to change");
}
