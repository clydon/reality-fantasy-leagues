// Dev-only: Tonight's three Survivor stages for its design lab (the Impeccable-only Tonight pass, 2026-12-21; src/new/dev/tonight-lab/),
// each game-types-world.js's zt_nd couch (ZT Survivor 51's real cast, photos and show art) at a point in the season, its schedule set so
// the night reads as the stage says:
//   pre       results through Ep 5, everyone but sam caught up, Ep 6 on TONIGHT at 8 PM Eastern (moves due: the pre-watch evening)
//   after     results through Ep 8, Ep 8 aired last night and alex has seen it, Ep 9 six days out (the middle, after an episode)
//   complete  results through Ep 13, the finale aired four days ago, the winner crowned and alex has seen it (the show complete)
// (pre-watch is tonight only while it's before 8 PM Eastern; run it the same day you shoot.)
//
//   node scripts/dev-test/tonight-lab-world.js up --stage=pre|after|complete   (writes .ui-atlas/ti/world.json)
//   node scripts/dev-test/tonight-lab-world.js down
//
// Then BASE=http://localhost:3032 node scripts/dev-test/tonight-lab-shots.js --stage=<stage>. Local database and zt rows only; one
// world at a time on the zt_nd couch (each up takes the last down).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const world = require("./game-types-world");

const STAGES = {
  // new-fixture puts the episode after the results three days out; `shift` days moves the whole schedule back (earlier) by that many.
  pre: { opts: { state: "mid" }, shift: 3 },
  after: { opts: { state: "mid", through: 8 }, shift: -3 },
  complete: { opts: { state: "end" }, shift: 0 },
};

(async () => {
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    if (args[0] === "down") return void (await world.down(pool), console.log("[ti-world] down"));
    const stage = arg("stage", "pre");
    const s = STAGES[stage];
    if (!s) throw new Error(`--stage is one of ${Object.keys(STAGES).join(", ")}`);
    const w = await world.up(pool, { ...s.opts, art: true });
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date - $2::int WHERE id = $1", [w.seasonId, s.shift]);
    const out = arg("out", path.join(".ui-atlas", "ti", "world.json"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ ...w, stage }, null, 2));
    console.log(`[ti-world] ${stage} up: results through Ep ${w.through}, schedule moved ${s.shift} days earlier; sign in as zt_nd_alex; ${out}`);
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
