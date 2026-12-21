// Dev-only read: what each seat of a zt world is asked, and whether it can still score (the one done rule: src/lib/game/seat-done.js;
// lane 7 part 12). A line a seat that's out: its game, how it's out, and every move actionItems still lists for it (there should be none).
//
//   node scripts/dev-test/seat-asks.js [--world=.ui-atlas/game-types/world.json] [--all]
//
// Needs game-types-world.js up; reads only, zt games only. `--all`: every seat, not just those out.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const { actionItems } = require("../../src/lib/game/action-items.js");
const { seatDone } = require("../../src/lib/game/seat-done.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

(async () => {
  const world = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/game-types/world.json"), "utf8"));
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  for (const [w, id] of Object.entries(world.leagues)) {
    const { rows } = await pool.query("SELECT name, state FROM leagues WHERE id = $1", [id]);
    if (!rows.length) continue;
    const s = S.migrateLeagueState(rows[0].state);
    for (const p of s.players) {
      const done = seatDone(s, p.id);
      if (!done && !args.includes("--all")) continue;
      const items = actionItems(s, p.id, world.through);
      console.log(`${w} ${rows[0].name}: ${p.name} ${done ?? "in"} · asked ${items.length ? items.map((i) => i.text).join(", ") : "nothing"}`);
    }
  }
  await pool.end();
})();
