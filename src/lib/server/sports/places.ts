// Where you left a game's watch along, with your account (BACKLOG 306 slice 2; migration 0465): the live view's place (src/new/sports/
// place.ts) and your clock on the game, so every device you sign in on says "You're at the half" and asks Welcome back. A row a game,
// kept 3 days (nobody comes back to a game much past that); now and then the older rows go.
import { HttpError, pool } from "@/lib/server/db";

export interface PlaceRow {
  game: string;
  league: string;
  place: { wall: number; moment: number | null; words: string | null; mode: "live" | "synced"; running: boolean };
  clock: Record<string, unknown> | null;
}

const KEEP = "3 days";

export async function placesOf(userId: string): Promise<PlaceRow[]> {
  const { rows } = await pool.query(
    `SELECT game_id, league, place, clock FROM sports_places WHERE user_id = $1 AND updated_at > now() - interval '${KEEP}' ORDER BY updated_at DESC LIMIT 100`,
    [userId]
  );
  return rows.map((r) => ({ game: r.game_id, league: r.league, place: r.place, clock: r.clock }));
}

const num = (x: unknown) => typeof x === "number" && Number.isFinite(x);

/** A place as the phone keeps it, or null when it isn't one. */
function placeOf(x: unknown): PlaceRow["place"] | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  if (!num(p.wall) || (p.moment !== null && !num(p.moment)) || (p.mode !== "live" && p.mode !== "synced") || typeof p.running !== "boolean") return null;
  const words = typeof p.words === "string" ? p.words.slice(0, 40) : null;
  return { wall: p.wall as number, moment: (p.moment as number | null) ?? null, words, mode: p.mode, running: p.running };
}

/** A game clock (clock.ts GameClock), or null. */
function clockOf(x: unknown): PlaceRow["clock"] {
  if (!x || typeof x !== "object") return null;
  const c = x as Record<string, unknown>;
  if (c.mode === "live") return { mode: "live" };
  if (c.mode === "synced" && num(c.at) && num(c.wall) && typeof c.running === "boolean") return { mode: "synced", at: c.at, wall: c.wall, running: c.running };
  return null;
}

/** Keep (or with `place: null`, forget) where you left a game. */
export async function setPlace(userId: string, body: { game?: unknown; league?: unknown; place?: unknown; clock?: unknown }): Promise<void> {
  const game = typeof body.game === "string" ? body.game.trim() : "";
  const league = typeof body.league === "string" ? body.league.trim() : "";
  if (!/^[A-Za-z0-9-]{1,40}$/.test(game) || !league || league.length > 64) throw new HttpError(400, "Which game?");
  if (body.place === null) {
    await pool.query("DELETE FROM sports_places WHERE user_id = $1 AND game_id = $2", [userId, game]);
    return;
  }
  const place = placeOf(body.place);
  if (!place) throw new HttpError(400, "That isn't a place in a game");
  await pool.query(
    `INSERT INTO sports_places (user_id, game_id, league, place, clock, updated_at) VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (user_id, game_id) DO UPDATE SET league = EXCLUDED.league, place = EXCLUDED.place, clock = EXCLUDED.clock, updated_at = now()`,
    [userId, game, league, JSON.stringify(place), JSON.stringify(clockOf(body.clock))]
  );
  if (Math.random() < 0.02) await pool.query(`DELETE FROM sports_places WHERE updated_at < now() - interval '${KEEP}'`).catch(() => {});
}
