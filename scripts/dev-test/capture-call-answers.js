// Dev-only: a show call's answers as groups, rendered, for names of any length (BACKLOG none; the user, 2026-12-03: "the team names
// are getting cut off" and "the colors should automatically be set if the team name has a color within its name"). new-fixture's
// couch ("ZT Survivor 51", alex): its three starting tribes renamed for the run (season_cast, the group moves' decisions and the
// leagues' tribes, each colour the one its new name says, as a group made now gets: group-colour.js), Episode 6 put on air 30
// minutes ago, alex into the live view, Make a game, the first square's setup, a shot. Everything put back after (names, colours,
// air time, alex's calls and watch rows); the fixture's own rows are zt only.
//
//   node scripts/dev-test/capture-call-answers.js [--names="Blue Team,Gray Team,Orange Team"] [--width=390] [--out=<dir>]
//
// Needs the dev server (BASE, default http://localhost:3000) on this checkout and the local database. Prints the shot's path.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { colourInName } = require("../../src/lib/game/group-colour.js");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const NAMES = arg("names", "Blue Team,Gray Team,Orange Team").split(",").map((s) => s.trim());
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "call-answers"));
const FROM = ["Toka", "Savu", "Dina"];

/** Renames the season's groups (`map`: old name to new) and sets each league tribe's colour (`colour(newName, was)`). */
async function rename(pool, sid, map, colour) {
  for (const [a, b] of Object.entries(map)) {
    await pool.query("UPDATE season_cast SET tribe_name = $3 WHERE season_id = $1 AND tribe_name = $2", [sid, a, b]);
    await pool.query("UPDATE season_decisions SET method = $3 WHERE season_id = $1 AND kind = 'group' AND method = $2", [sid, a, b]);
  }
  const { rows } = await pool.query(
    `SELECT l.id, l.state->'tribes' AS tribes FROM leagues l WHERE l.state->'settings'->>'showId' = (SELECT sh.slug FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1)
       AND jsonb_typeof(l.state->'tribes') = 'array'`,
    [sid]
  );
  for (const r of rows) {
    const tribes = r.tribes.map((t) => (map[t.name] ? { ...t, name: map[t.name], color: colour(map[t.name], t.color) } : t));
    await pool.query("UPDATE leagues SET state = jsonb_set(state, '{tribes}', $2::jsonb) WHERE id = $1", [r.id, JSON.stringify(tribes)]);
  }
  return rows;
}

(async () => {
  if (!/localhost|127\.0\.0\.1/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("local database only");
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const before = await rename(pool, sid, {}, () => null);
  const colours = new Map(before.map((r) => [r.id, r.tribes]));
  const map = Object.fromEntries(FROM.map((a, i) => [a, NAMES[i] ?? a]));
  const back = Object.fromEntries(Object.entries(map).map(([a, b]) => [b, a]));
  const alexId = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [fixture.username("alex")])).rows[0].id;
  const tidy = async () => {
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]).catch(() => {});
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1 AND user_id = $2", [sid, alexId]).catch(() => {});
  };
  let shot = null;
  try {
    await tidy();
    await rename(pool, sid, map, (name, c) => colourInName(name) ?? c);
    await ensureSeasonRulebook(pool, sid);
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::time WHERE id = $1`,
      [sid]
    );
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
    try {
      const p = b.page;
      await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
      await p.waitForTimeout(2500);
      const start = p.locator("[data-watch-start] [data-start]").first();
      if (await start.isVisible().catch(() => false)) {
        await start.click();
        await p.waitForTimeout(11000);
      }
      await p.locator("[data-call-game]").click({ timeout: 10000 });
      await p.waitForTimeout(2000);
      await p.screenshot({ path: path.join(OUT, `squares-${W}.png`) });
      await p.locator("[data-call-square] button").first().click({ timeout: 8000 });
      await p.waitForTimeout(1000);
      shot = path.join(OUT, `setup-${W}.png`);
      await p.screenshot({ path: shot });
      const labels = await p.locator("[data-call-setup] [data-call-answer]").allTextContents();
      console.log("answers:", labels.join(" | "));
    } finally {
      await b.close();
    }
  } finally {
    await tidy();
    await rename(pool, sid, back, () => null);
    for (const [id, tribes] of colours) await pool.query("UPDATE leagues SET state = jsonb_set(state, '{tribes}', $2::jsonb) WHERE id = $1", [id, JSON.stringify(tribes)]);
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.end();
  }
  console.log(shot ?? "no shot");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
