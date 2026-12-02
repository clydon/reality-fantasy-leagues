// Dev-only test bank: takes back a glance world's nudges (show games slice 3, BACKLOG 321), so the walk's nudge path can run again.
// A nudge is a reminder_log row (kind "nudge", move-nudge.ts); this deletes those on the world's own games only, and only a zt-gb-
// world's (its leagues' slugs start zt-gb-), so no real game is ever touched. Needs the world in the LOCAL database:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   node scripts/dev-test/nudge-reset.js --world=.ui-atlas/glance/world.json
// Taking the world down (glance-world.js down <key>) removes them anyway: its games' rows go with the games.
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local"), quiet: true });
const fs = require("fs");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const w = JSON.parse(fs.readFileSync(opt("world", ".ui-atlas/glance/world.json"), "utf8"));
if (!w.live) throw new Error("this world isn't in the database: run glance-world.js with --live first");

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  try {
    const ids = Object.values(w.live.leagues);
    const { rowCount } = await pool.query(
      "DELETE FROM reminder_log r USING leagues l WHERE r.league_id = l.id AND l.id = ANY($1::uuid[]) AND l.slug LIKE 'zt-gb-%' AND r.kind = 'nudge'",
      [ids]
    );
    console.log(`took back ${rowCount} nudge${rowCount === 1 ? "" : "s"} on zt-gb-${w.live.key}`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
