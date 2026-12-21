// Dev-only: trivia played on the Tonight lab's world (Tonight A 2.0, 2026-12-21: docs/design-round/tonight-a2/), so its trivia plate has
// a couch's scores, last week's answers and who got each. Played through the app's own route (POST /api/seasons/<id>/trivia?couch=),
// as the zt_nd couch, at the world's own clock: last week's round first (the clock a week back and everyone's mark one episode back,
// as they were), then this week's (marks and clock restored). Who plays this week: riley and jordan, and alex too with --alex (the
// "You got 2 of 3" plate); sam never (two behind), casey always (the watcher plays trivia too). Each person answers by their own
// pattern of option positions, so the scores differ and nobody's are made up: the server grades them.
//
//   node scripts/dev-test/tonight-lab-world.js up --stage=after       (a world first, and the app at BASE with its fake clock)
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-trivia.js [--alex] [--world=.ui-atlas/ti/world.json]
//
// zt people and the local database only; the world's `down` takes the plays with the zt users (trivia_plays cascades on the user).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const CLOCK = path.join(".ui-atlas", "ti", "clock.json");
const PATTERN = { alex: [0, 1, 0], riley: [1, 0, 2, 1], jordan: [2, 2, 1, 0], casey: [0, 0, 1, 2] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function play(who, seasonId, couchId) {
  const me = await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345" });
  const url = `/api/seasons/${seasonId}/trivia?couch=${couchId}`;
  const r = await me.call("GET", url);
  if (r.status !== 200) throw new Error(`${who}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  if (r.body.played || !r.body.questions?.length) return `${who}: ${r.body.played ? "already played" : "nothing to ask"}`;
  const answers = Object.fromEntries(r.body.questions.map((q, i) => [q.id, q.options[Math.min(PATTERN[who][i % PATTERN[who].length], q.options.length - 1)].key]));
  const p = await me.call("POST", url, { answers });
  if (p.status !== 200) throw new Error(`${who}: ${p.status} ${JSON.stringify(p.body).slice(0, 200)}`);
  return `${who}: ${p.body.played?.score} of ${p.body.played?.of}`;
}

(async () => {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  const clock = JSON.parse(fs.readFileSync(CLOCK, "utf8"));
  const seasonId = WORLD.seasonId;
  const users = Object.fromEntries((await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`)).rows.map((u) => [u.username.slice(6), u.id]));
  const marks = Object.fromEntries((await pool.query("SELECT user_id, seen_through FROM show_follows WHERE season_id = $1", [seasonId])).rows.map((r) => [r.user_id, r.seen_through]));
  const setClock = async (at) => {
    fs.writeFileSync(CLOCK, JSON.stringify({ at: new Date(at).toISOString(), set: Date.now() }));
    await wait(1600); // the server re-reads the file every second
  };
  const out = [];
  try {
    // Last week: a week back, everyone a mark back (never below 0).
    await setClock(Date.parse(clock.at) + (Date.now() - clock.set) - 7 * 86_400_000);
    for (const [id, n] of Object.entries(marks)) await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [id, seasonId, Math.max(0, (n ?? 0) - 1)]);
    for (const who of ["alex", "riley", "jordan", "casey"]) out.push(`last week ${await play(who, seasonId, WORLD.couchId)}`);
  } finally {
    for (const [id, n] of Object.entries(marks)) await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [id, seasonId, n]);
    fs.writeFileSync(CLOCK, JSON.stringify(clock));
    await wait(1600);
  }
  for (const who of ["riley", "jordan", "casey", ...(args.includes("--alex") ? ["alex"] : [])]) out.push(`this week ${await play(who, seasonId, WORLD.couchId)}`);
  await pool.end();
  console.log(`[a2-trivia] ${Object.keys(users).length} zt people; ${out.join("; ")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
