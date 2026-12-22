// Dev-only: each of your games as the watch along reads it (GET /api/seasons/<id>/watch/<n>?rv=none: the live games; an rv the server
// already holds returns none), for one zt person on game-types-world.js's couch, so a step on the watch along's chip, row or door (lane
// 7 part 4) reads every game's words without a browser: the chip's form, the row's fact (life's line over the lead's), the module that
// leads, the picture's kind, and with --rows the door's table (place, name, total, record). The episode airs for the read as
// game-types-shots.js's watch along has it (the season moved so Ep N began an hour ago, your clock at 15:00), then the season's dates
// are put back. Local database only; reads the app at BASE.
//   BASE=http://localhost:3027 node scripts/dev-test/wa-glance.js [--who=alex] [--ep=6] [--rows] [--world=.ui-atlas/game-types/world.json]
// --ep defaults to the episode after the world's results (the finale at the final state).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "game-types", "world.json")), "utf8"));
const WHO = arg("who", "alex");
const EP = Number(arg("ep", String(Math.min(13, (WORLD.through ?? 5) + 1))));
const ROWS = args.includes("--rows");
const DB = process.env.AUTH_DATABASE_URL || "";

async function read() {
  const me = await api({ user: "zt_nd_" + WHO, pass: "zt-pass-12345" });
  const { status, body } = await me.call("GET", `/api/seasons/${WORLD.seasonId}/watch/${EP}?couch=${WORLD.couchId}&rv=none&at=${15 * 60_000}`);
  if (status !== 200) throw new Error(`watch ${status} ${JSON.stringify(body).slice(0, 200)}`);
  if (!body.games) console.log(`no games (status ${body.status})`);
  for (const g of body.games?.games ?? []) {
    const chip = g.life && g.life.state !== "final" ? g.life.chip : g.lead.chip;
    console.log([g.name, g.life?.state ?? "mid", `chip ${chip}`, `row ${g.life?.line ?? g.lead.fact}`, `line ${g.lead.line}`, g.lead.module, g.picture?.kind ?? "-"].join(" | "));
    if (ROWS) for (const r of g.season?.length ? g.season : g.rows) console.log(`    ${r.rank} ${r.you ? "*" : " "}${r.name} ${r.total}${r.record ? ` (${r.record.wins}-${r.record.losses}-${r.record.ties})` : ""}`);
  }
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  const was = (await pool.query("SELECT premiere_date::text AS d, air_time::text AS t FROM show_seasons WHERE id = $1", [WORLD.seasonId])).rows[0];
  await pool.query(
    "UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '60 minutes')::date - $2::int, air_time = ((now() AT TIME ZONE air_tz) - interval '60 minutes')::time WHERE id = $1",
    [WORLD.seasonId, 7 * (EP - 1)]
  );
  try {
    await read();
  } finally {
    await pool.query("UPDATE show_seasons SET premiere_date = $2::date, air_time = $3::time WHERE id = $1", [WORLD.seasonId, was.d, was.t]);
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
