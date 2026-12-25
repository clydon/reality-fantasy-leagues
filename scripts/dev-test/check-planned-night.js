// Dev-only check that a planned watch along has its row on a show's Tonight whatever else is on (src/new/show/tonight.tsx NextEpisode): on
// new-fixture.js's couch, sam (on Episode 3) plans Episode 4 together, five minutes from now.
//   between   Episode 6 three days off: sam's row says Open, riley's (asked) I'm in
//   onair     Episode 6 ten minutes in: the same
//   watching  jordan only watches and is behind: the row's there too
//
//   BASE=http://localhost:3048 node scripts/dev-test/check-planned-night.js [--out=<dir>] [--only=between,onair,watching]
//
// Needs the dev server (BASE), or serve-routes.js with --pages. Local database only; zt rows only, taken out after.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", path.join(os.tmpdir(), "check-planned-night"));
const ONLY = arg("only", "between,onair,watching").split(",");
fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  try {
    const fx = await fixture.up(pool);
    const [sid, U] = [fx.seasonId, fx.users];
    const sam = await api({ user: fixture.username("sam"), pass: fixture.PASSWORD });
    const plan = async () => {
      await pool.query("DELETE FROM watch_plans WHERE couch_id = $1", [fx.couchId]);
      const r = await sam.call("POST", `/api/seasons/${sid}/plans?couch=${fx.couchId}`, { episode: 4, how: "start", startsAt: new Date(Date.now() + 5 * 60_000).toISOString(), invite: [U.riley, U.jordan] });
      check(r.status === 200 && !!r.body.plan?.id, "sam plans Episode 4 together, five minutes from now", JSON.stringify(r.body).slice(0, 200));
      return r.body.plan?.id;
    };
    const row = async (who, id, button, name) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 390, height: 844 });
      const p = b.page;
      const homes = [];
      p.on("response", async (r) => new URL(r.url()).pathname === "/api/me/home" && homes.push((await r.json().catch(() => null))?.plans?.length ?? "none"));
      await p.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load", timeout: 60000 });
      const plate = p.locator(`[data-plan="${id}"]`);
      const there = await plate.waitFor({ timeout: 20000 }).then(() => true, () => false);
      if (there) await plate.scrollIntoViewIfNeeded();
      await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(OUT, `${name}-${who}.png`) });
      check(there && (await plate.locator(button).count()) === 1, `${name}: ${who}'s Tonight has the night, with its button`, `there: ${there}; the page's Homes had ${homes.join(", ")} plans; ${p.url()}`);
      check((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name}: ${who}: nothing wider than the screen`);
      check(!b.errors.length, `${name}: ${who}: no page errors`, b.errors.slice(0, 2).join(" | "));
      await b.close();
    };
    const phases = {
      between: async () => {},
      onair: () => pool.query("UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '10 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '10 minutes')::time WHERE id = $1", [sid]),
      watching: async () => {
        await pool.query("DELETE FROM league_memberships WHERE user_id = $1", [U.jordan]);
        await pool.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 3) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = 3", [U.jordan, sid]);
      },
    };
    for (const name of ONLY) {
      await phases[name]();
      const id = await plan();
      if (name === "watching") await row("jordan", id, "[data-plan-in]", name);
      else {
        await row("sam", id, "[data-plan-together]", name);
        await row("riley", id, "[data-plan-in]", name);
      }
    }
  } catch (e) {
    check(false, `threw: ${e.stack}`);
  } finally {
    await fixture.down(pool);
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL PASS", `· pictures in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})();
