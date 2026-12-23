// Dev-only check for an episode's lock (state-logic.js closedForPlay; Manage this game's Auto / Override, Start a game's
// Include it; 2026-10-27), against the dev server, on new-fixture.js's couch (alex, riley, jordan, sam on ZT Survivor 51),
// with Episode 6 moved to have started an hour ago.
//   API:
//   - Start a game knows Episode 6 is on (onAir) and starts at 7; asked with late, from 6;
//   - jordan starts Survival Pool including Episode 6: it starts there, open past its start, and jordan's pick for 6 goes in;
//   - the backstage settings route: Episode 6's picks open on Override; jordan locks them (Auto again: closed at its start) and a pick is
//     refused; unlocks them again (Override); riley, who doesn't run it, is refused;
//   - a game without Include it starts at 7: Auto, open until its start; Override locks it early, Auto again opens it.
//   In a real browser at --width (390 by default), as jordan: Start a game's Include it switch (the sheet from Episode 6), and
//   the lock row on the game's Manage this game (Backstage › Settings until settings Round 3a), opened by the gear on the game's
//   bar (icon, label, the Auto / Override switch, tapped). Nothing wider than the screen; no page errors. Screenshots in <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-episode-lock.js <outDir> [--width=390] [--keep] [--api]
//
// Brings new-fixture.js up and takes it down (--keep leaves it; its down removes the games zt_nd people started, and the
// season with its episode times); touches zt rows only; refuses a non-local database. Shares the zt_nd_ fixture: never run it
// alongside another check that uses it. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-episode-lock runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-episode-lock.js <outDir> [--width=390] [--keep] [--api]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const apiOnly = args.includes("--api");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    for (const u of Object.values(fx.users)) await pool.query(`INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [u]);
    const sid = fx.seasonId;
    const q = `?couch=${fx.couchId}`;
    // Episode 6 started an hour ago; 7 is in six days.
    const at = (n, ms) =>
      pool.query(
        `INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3) ON CONFLICT (season_id, number) DO UPDATE SET air_at = EXCLUDED.air_at`,
        [sid, n, new Date(Date.now() + ms)]
      );
    await at(6, -3600_000);
    await at(7, 6 * 24 * 3600_000);
    const as = {};
    for (const who of ["riley", "jordan"]) as[who] = await api({ user: `zt_nd_${who}`, pass: fixture.PASSWORD });
    const state = async (id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
    const settingsOf = async (who, id) => (await as[who].call("GET", `/api/seasons/${sid}/backstage/settings${q}`)).body.games?.find((g) => g.leagueId === id);
    const lock = (who, id, closed) => as[who].call("PATCH", `/api/seasons/${sid}/backstage/settings${q}`, { leagueId: id, lock: closed });

    // ---------- Start a game ----------
    let o = (await as.jordan.call("GET", `/api/seasons/${sid}/start${q}`)).body;
    check(o.onAir?.number === 6 && o.from === 7 && o.late === false, "Start a game knows Episode 6 is on, and starts at 7", JSON.stringify({ onAir: o.onAir, from: o.from }));
    o = (await as.jordan.call("GET", `/api/seasons/${sid}/start${q}&late=1`)).body;
    check(o.from === 6 && o.late === true, "Include it: from Episode 6", JSON.stringify({ from: o.from, late: o.late }));
    let r = await as.jordan.call("POST", `/api/seasons/${sid}/start${q}`, { game: "survivalPool", tell: false, late: true });
    check(r.status === 200 && r.body.from === 6, "jordan starts Survival Pool including Episode 6", JSON.stringify(r.body));
    const game = r.body.leagueId;
    let s = await state(game);
    const ep6 = s.episodes.find((e) => e.number === 6);
    check(s.settings.startEpisode === 6 && ep6?.openPastAir === true, "it starts at 6, open past its start", JSON.stringify({ start: s.settings.startEpisode, ep6 }));
    const me = (await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game, fx.users.jordan])).rows[0].player_id;
    const still = s.castaways.filter((c) => c.status === "active").map((c) => c.id);
    const pick = (castawayId) => as.jordan.call("PUT", `/api/leagues/${game}/episodes/${ep6.id}/picks`, { playerId: me, castawayId });
    const picked = async () => (await state(game)).episodes.find((e) => e.number === 6).picks?.find((p) => p.playerId === me)?.castawayId ?? null;
    await pick(still[0]);
    check((await picked()) === still[0], "jordan's pick for Episode 6 goes in, after its start");

    // ---------- Backstage › Settings ----------
    let g = await settingsOf("jordan", game);
    check(g?.lock?.episode === 6 && g.lock.what === "picks" && g.lock.closed === false && g.lock.overridden === true, "Settings: Episode 6's picks open, on Override", JSON.stringify(g?.lock));
    // Settings Round 3b (BACKLOG 157): after its start, locked means locked for everyone, watched or not.
    r = await lock("jordan", game, "locked");
    g = await settingsOf("jordan", game);
    check(r.status === 200 && g.lock.closed && g.lock.state === "locked" && g.lock.why === "hand", "locked for everyone, after its start", JSON.stringify(g.lock));
    await pick(still[1]);
    check((await picked()) === still[0], "and a new pick doesn't go in");
    r = await lock("jordan", game, "open");
    g = await settingsOf("jordan", game);
    check(r.status === 200 && !g.lock.closed && g.lock.state === "open", "open to everyone again", JSON.stringify(g.lock));
    await pick(still[1]);
    check((await picked()) === still[1], "and the pick changes");
    r = await lock("riley", game, "locked");
    check(r.status === 404 || r.status === 403, "riley, who doesn't run it, can't touch it", `${r.status}`);
    const line = (await as.jordan.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines.find((l) => /Opened Episode 6's picks to everyone past its start/.test(l.text));
    check(!!line, "Recent changes says so");

    // ---------- a game without Include it ----------
    r = await as.jordan.call("POST", `/api/seasons/${sid}/start${q}`, { game: "survivalPool", tell: false });
    const plain = r.body.leagueId;
    g = await settingsOf("jordan", plain);
    check(r.body.from === 7 && g?.lock?.episode === 7 && !g.lock.closed && !g.lock.overridden, "without it: from 7, Auto, open until its start", JSON.stringify(g?.lock));
    await lock("jordan", plain, "locked");
    g = await settingsOf("jordan", plain);
    check(g.lock.closed && g.lock.state === "locked" && g.lock.why === "hand", "Locked early", JSON.stringify(g.lock));
    await lock("jordan", plain, "auto");
    g = await settingsOf("jordan", plain);
    check(!g.lock.closed && g.lock.state === "auto", "the game's rule again opens it", JSON.stringify(g.lock));

    // ---------- the browser ----------
    if (!apiOnly) {
      const b = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width, height: 844 });
      closers.push(b.close);
      const { page, errors } = b;
      page.setDefaultTimeout(15000);
      let n = 0;
      const shot = async (name) => page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}.png`) });
      const wide = async (what) => {
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(over <= 1, `${what}: nothing wider than the screen`, `${over}px`);
      };

      await page.goto(`${BASE}/show/${sid}/games`, { waitUntil: "load" });
      // Start a game (docs/PLAN-start-a-game-redo.md B1): Include it is a card under a game's How long?.
      await page.locator('[data-start-row="start"]').click();
      await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
      await page.locator("[data-gallery-lead]").first().click();
      await page.locator("[data-gallery-option=late]").waitFor({ timeout: 10000 }).catch(() => {});
      check((await page.locator("[data-gallery-option=late]:not([data-chosen])").count()) === 1, "Start a game: Include Episode 6 · on now, not chosen");
      await page.locator("[data-gallery-option=late]").click();
      await page.locator("[data-gallery-option=late][data-chosen]").waitFor({ timeout: 15000 }).catch(() => {});
      const readout = await page.locator("[data-gallery-length]").innerText().catch(() => "");
      check((await page.locator("[data-gallery-option=late][data-chosen]").count()) === 1 && /Episode 6/i.test(readout), `chosen: the game starts from Episode 6 (${readout.split(/\s*\n\s*/).slice(0, 3).join(" · ")})`);
      await page.locator("[data-gallery-option=late]").scrollIntoViewIfNeeded();
      await page.waitForTimeout(400); // not b.settle(): its evaluate crashed the tab here (2026-10-27), the page itself fine
      await shot("start-include");
      await wide("Start a game");
      await page.keyboard.press("Escape");

      // Round 4 (B4): each game's settings are its own page, Manage this game since settings Round 3a: the gear on the game's
      // bar opens the Override game's (its lock row first).
      await page.goto(`${BASE}/show/${sid}/game/${game}`, { waitUntil: "load" });
      await page.locator("[data-game-title] [data-game-menu-open]").click({ timeout: 30000 });
      await page.locator('[data-game-menu] [data-row="manage"]').click({ timeout: 10000 });
      await page.locator(`[data-game-settings="${game}"]`).waitFor({ timeout: 20000 });
      check(true, "the gear on the game's bar opens its Manage this game");
      await page.locator("[data-settings-lock]").first().waitFor({ timeout: 15000 }).catch(() => {});
      const row = page.locator(`[data-settings-game] [data-settings-lock]`).first();
      // Settings Round 3b (BACKLOG 157): the lock row's value is its state by effect; it opens in place to the states it can take.
      check((await page.locator('[data-lock-state="open"]').count()) >= 1 && /Open to everyone/.test(await row.innerText()), "Manage: Episode 6's picks, open to everyone");
      await row.scrollIntoViewIfNeeded();
      await shot("settings-lock");
      await wide("Settings");
      await row.locator("button[aria-expanded]").first().click();
      await page.locator("[data-lock-choices]").waitFor({ timeout: 8000 });
      const states = await page.locator("[data-lock-choices] [data-settings-choice]").evaluateAll((els) => els.map((e) => e.getAttribute("data-settings-choice")));
      check(states.join() === "lock-auto,lock-open,lock-locked", "opened: the game's rule, open to everyone, locked for everyone", states.join());
      await shot("settings-lock-open");
      await page.locator('[data-settings-choice="lock-locked"]').click();
      await page.locator('[data-lock-state="locked"]').first().waitFor({ timeout: 8000 }).catch(() => {});
      check((await page.locator('[data-lock-state="locked"]').count()) >= 1, "tapped: locked for everyone");
      await page.waitForTimeout(400); // not b.settle(): its evaluate crashed the tab here (2026-10-27), the page itself fine
      await shot("settings-locked");
      check(errors.length === 0, "no page errors", errors.join(" | "));
    }
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
