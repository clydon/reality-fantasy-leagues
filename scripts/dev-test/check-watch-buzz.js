// Dev-only check for the watch along's buzz (src/new/show/buzz.ts; the user, 2026-12-02: "when calls are opened, new chats, or new
// scoring events are added in the watch along can we send a vibration?"). On new-fixture.js's couch ("ZT Survivor 51"), Episode 6
// put on air 45 minutes ago: alex watches at --width (390) in a browser whose navigator.vibrate is recorded, his clock running from
// 20:00. Through the real routes, riley then says something at alex's point (a tick, [15]), makes a call there (two pulses,
// [80,60,80]) and scores a result (one, [45]); alex scoring one of his own buzzes nothing; opening the watch along buzzed nothing
// for what was already there. Then Settings › Notifications shows "Vibrate during a watch along", and turning it off stops the buzz.
//
//   node scripts/dev-test/check-watch-buzz.js [--width=390]
//
// Needs the dev server (BASE, http://localhost:3000 by default) running this checkout and the local database (refuses another).
// Puts back what it changed: the results, calls and comments made here, and Episode 6's air time. Exit code: the failures.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const width = Number(arg("width", "390"));
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-watch-buzz runs against a local database only");
const MIN = 60_000;
let failures = 0;
const check = (ok, what, extra) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra !== undefined && !ok ? `  ${JSON.stringify(extra)}` : ""}`);
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const closers = [];
  const clean = async () => {
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM watch_reactions WHERE season_id = $1 AND text LIKE 'zt:%'", [sid]).catch(() => {});
  };
  try {
    await ensureSeasonRulebook(pool, sid);
    await clean();
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1`,
      [sid]
    );
    const riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD });
    const alexApi = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    // Something already there before alex opens it: never a buzz.
    await riley.call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at: 10 * MIN, kind: "text", text: "zt: before alex" });

    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844, motion: "off" });
    closers.push(b.close);
    const pg = b.page;
    await pg.context().addInitScript(() => {
      window.__buzz = [];
      Object.defineProperty(navigator, "vibrate", { configurable: true, value: (p) => (window.__buzz.push(Array.isArray(p) ? p : [p]), true) });
    });
    await pg.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await pg.locator("[data-watch-along] [data-watch-start]").waitFor({ timeout: 30_000 });
    await pg.locator('[data-start="set"]').click();
    const sheet = () => pg.locator("[role=dialog][data-open]").last();
    await sheet().locator("[data-watch-time]").fill("20:00");
    await sheet().getByRole("button", { name: "Set" }).click();
    await pg.waitForTimeout(800);
    await pg.keyboard.press("Escape");
    await pg.waitForTimeout(6000);
    const buzzes = () => pg.evaluate(() => window.__buzz.map((p) => p.join(",")));
    // The sheet's drag tick (8 ms) is the sheets', not the watch along's.
    const ours = async () => (await buzzes()).filter((p) => p !== "8");
    check((await ours()).length === 0, "opening it (riley's line already there): no buzz", await ours());
    const clockMs = async () => Number(await pg.locator("[data-watch-clock]").first().getAttribute("data-watch-clock")) * 1000;
    const waitFor = async (pattern, ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if ((await ours()).includes(pattern)) return true;
        await pg.waitForTimeout(1000);
      }
      return false;
    };

    // riley's line at alex's point: it reaches him about 30 s later (LATE_MS), with a tick.
    await riley.call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at: (await clockMs()) + 2000, kind: "text", text: "zt: did you see that" });
    check(await waitFor("15", 60_000), "riley's chat line reaches him: a tick [15]", await ours());

    // riley's call at alex's point, past its 10 s Undo: two pulses as it opens for him.
    const made = await riley.call("POST", `/api/seasons/${sid}/watch/6/calls?couch=${couch}`, { offer: "own", question: "zt: does anyone cry", at: (await clockMs()) - 3000, span: 5 });
    await pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [made.body?.id]);
    check(await waitFor("80,60,80", 25_000), "riley's call opens for him: two pulses [80,60,80]", { made: made.status, buzz: await ours() });

    // riley's result before alex's point: one pulse as it reaches him.
    const r = await riley.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", entry: "rewardChallenge", group: "Savu", at: (await clockMs()) - 60_000 });
    check(r.status === 200, "riley scores Savu's reward", r.body);
    check(await waitFor("45", 25_000), "riley's result reaches him: one pulse [45]", await ours());

    // alex's own: nothing.
    const before = (await ours()).length;
    await alexApi.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", entry: "immunityChallengeGroup", group: "Toka", at: (await clockMs()) - 30_000 });
    await pg.waitForTimeout(12_000);
    check((await ours()).length === before, "his own result: no buzz", await ours());

    // Settings › Notifications: the switch, then off stops it.
    await pg.goto(`${BASE}/settings`, { waitUntil: "load" });
    await pg.locator('[data-group="notifications"]').click({ timeout: 20_000 });
    const row = pg.locator('[data-setting="watch-buzz"]');
    check(await row.waitFor({ timeout: 10_000 }).then(() => true, () => false), "Settings › Notifications: Vibrate during a watch along");
    check((await row.getAttribute("data-on")) === "on", "on by default");
    await pg.screenshot({ path: require("path").join(require("os").tmpdir(), "check-watch-buzz-settings.png") });
    await row.click();
    check((await row.getAttribute("data-on")) === "off" && (await pg.evaluate(() => localStorage.getItem("gys-watch-buzz"))) === "0", "turned off: kept on this phone");
    const offAt = (await ours()).length;
    await pg.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await pg.waitForTimeout(5000);
    await riley.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", entry: "rewardChallenge", group: "Dina", at: 15 * MIN });
    await pg.waitForTimeout(15_000);
    check((await ours()).length === offAt, "off: riley's next result doesn't buzz", await ours());
    await pg.evaluate(() => localStorage.removeItem("gys-watch-buzz"));
    if (b.errors.length) console.log("page errors:", b.errors.slice(0, 5));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    await clean();
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})();
