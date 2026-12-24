// Before going back to a release from before what's said in a watch along was kept with everything else (migration 0510): that code would list every
// such line in the couch's Chat, by its date. This puts them where it looks for them, in watch_reactions, and out of Chat (type 'system', which no
// release shows). Going up again undoes it: the deploy runs 0510's two files again, since their rows are taken out here.
//
//   node db/talk-back.js          safe to run twice, and it is: before the switch back, and after it, for anything said between
//
// scripts/server/talk-back.sh runs it on the server with the switch. Nothing anybody said is printed.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");

const LINES = "said_in IN ('watch', 'note') AND type IN ('message', 'system')";
const BACK = [
  // (The old table's own rules: a comment or a note has words, a GIF has its picture and none.)
  `INSERT INTO watch_reactions (id, season_id, episode, runtime_ms, user_id, couch_id, kind, text, gif, created_at)
   SELECT id, season_id, episode, at_ms, user_id, couch_id, CASE WHEN gif IS NOT NULL THEN 'gif' WHEN said_in = 'note' THEN 'note' ELSE 'text' END, CASE WHEN gif IS NULL THEN text END, gif, created_at
     FROM chat_messages WHERE ${LINES} AND type = 'message' AND user_id IS NOT NULL
   ON CONFLICT (id) DO NOTHING`,
  // Kept to its writer here (said watching privately, whatever they do now), it's on no couch there either: the old row still says one.
  `UPDATE watch_reactions r SET couch_id = NULL FROM chat_messages c WHERE c.id = r.id AND c.couch_id IS NULL AND r.couch_id IS NOT NULL AND c.said_in IN ('watch', 'note')`,
  `UPDATE chat_messages SET type = 'system' WHERE ${LINES} AND type = 'message'`,
  // Both, so what's typed in Chat meanwhile is given its episode going up, as every older line was.
  "DELETE FROM schema_migrations WHERE version IN ('0510_lines_know_their_place.sql', '0510_watch_lines.after.sql')",
];

async function back(pool) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const [copied, , away] = [await db.query(BACK[0]), await db.query(BACK[1]), await db.query(BACK[2])];
    await db.query(BACK[3]);
    await db.query("COMMIT");
    return { copied: copied.rowCount, away: away.rowCount };
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}

module.exports = { back };

if (require.main === module) {
  if (!process.env.AUTH_DATABASE_URL) throw new Error("AUTH_DATABASE_URL isn't set");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  back(pool)
    .then((n) => console.log(`[talk-back] ${n.away} watch along lines out of Chat, ${n.copied} of them new to the old table`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
