import { pool } from "./db";

// "Let my picks fill seats in public games" (Settings; user_settings.fills_seats, 0551; docs/PLAN-lobbies.md, "Later: seats with real picks in them"): whether how somebody played may be played again by a
// seat with nobody in it, under a made-up name. Nothing fills a seat yet. A football room's told by the phone of whoever has it off (src/lib/apart.ts), and keeps nothing of theirs (rooms/src/night.ts).

/** It in a query, where `s` is their user_settings: somebody who's never touched it has it on. */
export const FILLS = "COALESCE(s.fills_seats, true)";

/** Whoever's gone since fills none. */
export async function fillsSeats(userId: string): Promise<boolean> {
  const { rows } = await pool.query(`SELECT ${FILLS} AS fills FROM "user" u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = $1`, [userId]);
  return !!rows[0]?.fills;
}
