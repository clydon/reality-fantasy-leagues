// Story stills of Tonight for someone who only watches (no game on the show): riley on new-fixture.js's ZT Traitors, a show the
// couch watches without a league. Puts that season's episode --ep on air (--ago minutes since it started; negative = before it airs),
// sets riley's mark to --seen, and shoots Tonight whole-page (or the first view with --first) as <outDir>/<name>.png.
// Puts back the air time and riley's mark after.
// --show=survivor --unseat: someone who watches while the couch plays (docs/PLAN-tonight-e.md): riley on the fixture's ZT Survivor 51,
// out of the couch's zt games there for the shot (their seats kept and put back after), so the couch's three games are others'.
//
//   node scripts/dev-test/story-watcher-tonight.js <outDir> [--name=watcher-on] [--ep=4] [--seen=3] [--ago=30] [--width=390] [--first]
//        [--show=traitors|survivor] [--unseat]
//
// Needs the local database and the dev server (BASE, http://localhost:3000 by default) running this checkout. Touches only zt rows.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!out) throw new Error("usage: story-watcher-tonight.js <outDir> [--name=] [--ep=4] [--seen=3] [--ago=30] [--first]");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-watcher-tonight runs against a local database only");
const EP = Number(arg("ep", "4")), SEEN = Number(arg("seen", "3")), AGO = Number(arg("ago", "30")), W = Number(arg("width", "390"));
const NAME = arg("name", "watcher-on");

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = arg("show", "traitors") === "survivor" ? fx.seasonId : fx.traitorsSeasonId;
  const riley = fx.users.riley;
  // --unseat: riley's seats in the couch's zt games on this season, kept to put back.
  const seats = args.includes("--unseat")
    ? (await pool.query("SELECT m.* FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.slug LIKE 'zt-nd-%' AND l.couch_id = $2", [riley, fx.couchId])).rows
    : [];
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const { rows: mark } = await pool.query("SELECT seen_through, not_yet FROM show_follows WHERE user_id = $1 AND season_id = $2", [riley, sid]);
  let close = null;
  try {
    // Weekly: episode EP airs (EP - 1) weeks after the premiere, at the air time, AGO minutes ago.
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - 7 * ($3 - 1),
         air_time = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`,
      [sid, AGO, EP]
    );
    await pool.query("UPDATE show_follows SET seen_through = $3, not_yet = NULL WHERE user_id = $1 AND season_id = $2", [riley, sid, SEEN]);
    for (const m of seats) await pool.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [m.league_id, riley]);
    const b = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, height: 844, motion: "off" });
    close = b.close;
    await b.page.emulateMedia({ reducedMotion: "reduce" });
    await b.page.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    }));
    await b.page.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
    await b.page.waitForTimeout(3500);
    await b.page.screenshot({ path: path.join(out, `${NAME}.png`), fullPage: !args.includes("--first") });
    console.log(`shot ${NAME}`);
  } finally {
    if (close) await close();
    for (const m of seats) {
      const cols = Object.keys(m);
      await pool.query(`INSERT INTO league_memberships (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT DO NOTHING`, cols.map((c) => m[c]));
    }
    await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    if (mark[0]) await pool.query("UPDATE show_follows SET seen_through = $3, not_yet = $4 WHERE user_id = $1 AND season_id = $2", [riley, sid, mark[0].seen_through, mark[0].not_yet]);
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
