// Dev-only: a pick tapped with no signal, on a phone (the user, 2026-12-25; src/lib/server/late-pick.ts, src/new/outbox.ts keepPick): on
// redesign-map-world.js's football week (--few), alex picks three on Cowboys at Giants with the signal really cut, the game starts fifteen
// seconds later by its own stored start, and the signal comes back half a minute on: the picks count. Then the same with the start moved to six minutes
// ago: it's told it came too late.
//
//   node scripts/dev-test/late-picks-look.js [--width=412] [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/late-picks]
//
// Needs the app at BASE and that world. zt rows only (the stand-in league's own event moved, and put back). Frames are private.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WIDTH = Number(arg("width", 412));
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const OUT = path.join(arg("out", ".ui-atlas/stories/late-picks"), String(WIDTH));
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
/** Somebody to pick: in the leaders' list, or by face where the stand-in has no leaders. */
const PLATE = "[data-ring], [data-answer-face]";
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${String(detail).slice(0, 300)})` : ""}`);
  if (!ok) failed++;
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const g = W.games.fewCG;
  const { rows: was } = await pool.query("SELECT starts_at FROM season_events WHERE event_id = $1 AND season_id = $2", [g.event, g.seasonId]);
  const starts = async (at) => {
    await pool.query("UPDATE season_events SET starts_at = $2 WHERE event_id = $1", [g.event, at]);
    await pool.query("UPDATE sports_events SET starts_at = $2 WHERE event_id = $1", [g.event, at]);
    await pool.query("UPDATE season_episodes se SET air_at = $2 FROM season_events ev WHERE ev.event_id = $1 AND se.season_id = ev.season_id AND se.number = ev.episode", [g.event, at]);
  };
  const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = 'zt_nd_alex'`, [g.leagueId])).rows[0].player_id;
  const row = async () => (await pool.query("SELECT answer, late_at IS NOT NULL AS late FROM game_answers WHERE league_id = $1 AND player_id = $2", [g.leagueId, seat])).rows[0] ?? null;
  const { page, close } = await open({ user: "zt_nd_alex", pass: W.password, width: WIDTH, height: WIDTH < 360 ? 640 : 760, headers: W.headers });
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
  const go = async () => {
    await page.goto(`${BASE}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.locator(PLATE).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
  };
  const online = async (on) => page.context().setOffline(!on);
  const tapThree = async (from) => {
    for (let i = from; i < from + 3; i++) {
      await page.locator(PLATE).nth(i).click({ timeout: 8000 });
      await page.waitForTimeout(900);
    }
  };
  try {
    await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2", [g.leagueId, seat]);
    // Twice: `next dev` builds the page's routes on the first, so its requests come many seconds after they say, as no real one does, and a clock that
    // seems to have moved since is refused (late-clock.ts).
    await go();
    await go();
    await online(false);
    await tapThree(0);
    await page.locator("[data-picks-sending]").waitFor({ timeout: 30000 });
    await shot("1-no-signal");
    check((await row()) === null, "with no signal nothing's in, and the page says Sending your pick");
    check((await page.locator("[data-one-mine]").getAttribute("data-one-mine")) === "3", "the three are on the page as picked");
    // Past the ten seconds a tap's time is given either way (late-clock.ts), then the game's on for half a minute with nothing heard.
    await starts(new Date(Date.now() + 15_000));
    await page.waitForTimeout(46_000);
    await online(true);
    for (let i = 0; i < 30 && !(await row()); i++) await page.waitForTimeout(1000);
    const in1 = await row();
    check(in1?.late === true && in1.answer.length === 3, "back half a minute after kickoff: the three are in, and marked late", JSON.stringify(in1));
    await page.waitForTimeout(3000);
    check((await page.locator("[data-picks-sending]").count()) === 0, "and it no longer says Sending");
    await shot("2-back-in-time");
    // Too late.
    await starts(was[0].starts_at);
    await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2", [g.leagueId, seat]);
    await go();
    await online(false);
    await tapThree(0);
    await page.locator("[data-picks-sending]").waitFor({ timeout: 30000 });
    await starts(new Date(Date.now() - 6 * 60_000));
    await page.waitForTimeout(31_000);
    await online(true);
    const said = await page.getByText(/too late to count/i).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
    await shot("3-too-late");
    check(said && (await row()) === null, "the start six minutes gone: told it came too late, and nothing's in");
  } catch (e) {
    check(false, "it ran", e.message);
    await shot("failed").catch(() => {});
  } finally {
    await starts(was[0].starts_at);
    await close();
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "all passed");
  process.exit(failed ? 1 : 0);
})();
