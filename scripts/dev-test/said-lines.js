/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only test bank: a line said in a show's watch along, put straight in the database as the app keeps it (src/lib/server/said-write.ts,
// migration 0510), for a fixture that wants a night already talked over or a line at a time of its own. For one said now, ask the route.
//
//   const { sayOnNight, NIGHT } = require("./said-lines");
//   await sayOnNight(pool, { seasonId, episode: 5, ms: 600000, userId, couchId, text: "zt: hello", ago: "2 hours" });
//   await pool.query(`DELETE FROM chat_messages WHERE season_id = $1 AND ${NIGHT}`, [seasonId]);

/** SQL: a line said in a watch along (or its "Note it"), never one typed in Chat. */
const NIGHT = "said_in IN ('watch', 'note')";

/** Says it, and gives back its id. `couchId`: null, watching alone. `kind`: text, note or gif (`gif`, its picture). `ago`: how long since. */
async function sayOnNight(db, { seasonId, episode, ms, userId, couchId, kind = "text", text = null, gif = null, ago = "0 seconds" }) {
  const { rows } = await db.query(
    `INSERT INTO chat_messages (season_id, episode, at_ms, user_id, author_name, couch_id, type, said_in, author_seen, text, gif, created_at)
     SELECT $1, $2, $3, u.id, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username, 'zt'), ' ', 1), 15), $5, 'message', $6, $2, $7, $8, now() - $9::interval
       FROM "user" u WHERE u.id = $4 RETURNING id`,
    [seasonId, episode, ms, userId, couchId ?? null, kind === "note" ? "note" : "watch", kind === "gif" ? "GIF" : text, gif ? JSON.stringify(gif) : null, ago]
  );
  return rows[0].id;
}

module.exports = { sayOnNight, NIGHT };
