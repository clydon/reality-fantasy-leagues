/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts here */
// What a correction to a season's results does to its games: every game's table at one episode, before and after the games follow it. Written for a
// migration that corrects results (0556) or prices (0557), good for the next: run the migration on a local copy first, then this.
//
//   node scripts/dev-test/season-standings.js --db=<restore_ or zt_ copy> --season=<season id> --through=<episode> [--follow] [--seat=<name>]
//
// --follow counts every game on the season again (server/season-decisions.ts followCorrections; server/follow-prices.ts) between the two tables; it writes to the copy. Without it,
// one table. A local copy only. Prints what the copy has, people's names included: for this machine, never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^(restore|zt)_\w+$/.test(arg("db"))) throw new Error("a local restore_ or zt_ copy only");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.href;
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { pool } = jiti("../../src/lib/server/db.ts");
const { standingAt } = jiti("../../src/lib/server/hub-standing.ts");
const { followCorrections } = jiti("../../src/lib/server/season-decisions.ts");
const { followPrices } = jiti("../../src/lib/server/follow-prices.ts");
const { seasonSchedules } = jiti("../../src/lib/server/schedule.ts");

async function tables() {
  const season = arg("season");
  const schedule = (await seasonSchedules([season])).get(season);
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.state, l.couch_id FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE ss.id = $1 AND l.deleted_at IS NULL ORDER BY l.name`,
    [season]
  );
  const { rows: m } = await pool.query("SELECT league_id, player_id, user_id FROM league_memberships");
  const seats = new Map(m.map((x) => [`${x.league_id}:${x.player_id}`, x.user_id]));
  const out = new Map();
  for (const l of rows) {
    const me = l.state.players.find((p) => p.name === arg("seat"))?.id ?? l.state.players[0]?.id ?? null;
    const s = await standingAt(l.id, l.state, me, Number(arg("through")), { schedule, seasonId: season, couchId: l.couch_id, who: (p) => seats.get(`${l.id}:${p}`) ?? null, onSeat: () => [] }).catch((e) => ({ error: e.message }));
    out.set(l.name, s);
  }
  return out;
}
const say = (s) => (s.error ? `couldn't: ${s.error}` : (s.rows ?? s.table ?? []).map((r) => `${r.place ?? r.rank}. ${r.name} ${r.total ?? r.points ?? ""}`).join("  ") || JSON.stringify(s).slice(0, 300));
(async () => {
  const before = await tables();
  if (args.includes("--follow")) {
    await followCorrections();
    console.log("prices:", JSON.stringify(await followPrices(600_000)));
  }
  const after = args.includes("--follow") ? await tables() : null;
  for (const [name, s] of before) {
    console.log(`${name}\n  ${after ? "before " : ""}${say(s)}`);
    if (after) console.log(`  after  ${say(after.get(name))}`);
  }
  await pool.end();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
