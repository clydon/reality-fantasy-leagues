// Dev-only check, in a real phone-sized browser: one person's own clock on a game that's on now, walked as they'd walk it, on a recorded
// game replayed as if live (sport-live-fixture.js: the ZT 49ers and Cardinals). Every screen that lists the game is read at each step: Home's
// strip and its row, the Games sheet, the league's schedule card, the matchup's own page and a Squares game's. The live test of 2026-12-22
// (docs/design-round/live-test-2026-12-22.md on redesign-sports) found each of these on real games. Its parts:
//   behind    alex (shows scores) watches live, then puts his clock back to the 1st quarter: nothing past it on any screen, on a second
//             phone of his that had it up live either; live again, it's all back
//   welcome   alex walks off mid-game with his clock running; the game ends. Opening the watch along again, nothing's told while Welcome
//             back asks: his place stays where he left it, the game isn't counted as shown; Back where you left off goes on from there. By the
//             three ways back: opened again, the app brought back up with it still there, and another phone of his opened straight to it
//
//   BASE=http://localhost:3041 node scripts/dev-test/check-gone-behind.js [--part=behind,welcome] [--sport=nfl|nba|nhl] [--into=95]
//        [--out=<dir>] [--keep]
//
// Needs the app at BASE running this checkout under `next dev` (the stand-in ESPN is read through a header) and a local database. Rows: the
// fixture's (zt_nd people, the zt-live leagues), taken away after unless --keep. Never beside another check on the zt_nd couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = arg("part", "behind,welcome").split(",");
const SPORT = arg("sport", "nfl");
const INTO = Number(arg("into", "95"));
const OUT = arg("out", path.join(os.tmpdir(), "check-gone-behind"));
const MIN = 60_000;
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
};
const until = async (f, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) if (await f()) return true;
  return false;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let world = null;
  const phones = [];
  try {
    world = await live.up(pool, { into: INTO, sport: SPORT, also: ["squares"] });
    const E = world.event;
    const L = world.league;
    const as = async (who) => api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers });
    const alex = await as("alex");
    const sam = await as("sam");
    await alex.call("PUT", "/api/me/profile", { hideSportsScores: false, hubCouch: world.couchId });
    await sam.call("PUT", "/api/me/profile", { hideSportsScores: true, hubCouch: world.couchId });
    const idOf = async (who) => (await pool.query('SELECT id FROM "user" WHERE username = $1', [fixture.username(who)])).rows[0].id;
    const alexId = await idOf("alex");
    const placeOf = async (id) => (await pool.query("SELECT place, clock FROM sports_places WHERE user_id = $1 AND game_id = $2", [id, E])).rows[0] ?? null;
    const shownBy = async (id) => (await pool.query("SELECT 1 FROM sports_shown WHERE user_id = $1 AND event_id = $2", [id, E])).rows.length > 0;
    const fresh = async (id) => {
      await pool.query("DELETE FROM sports_places WHERE user_id = $1", [id]);
      await pool.query("DELETE FROM sports_shown WHERE user_id = $1", [id]);
    };
    const squares = (await alex.call("GET", `/api/seasons/${world.seasonId}/games`)).body.games?.find((g) => g.squares)?.leagueId ?? null;
    const phone = async (who, base = BASE) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers, motion: "off" });
      phones.push(b);
      b.base = base;
      return b;
    };
    const watch = (b) => `${b.base ?? BASE}/home?page=live&league=${encodeURIComponent(L)}&event=${E}`;
    const scoreAt = (at) => ((s) => [world.away.id, world.home.id].map((id) => Number(s.score[id] ?? 0)))(world.stateAt(at));
    /** What each screen that lists the game says of it now. */
    const screens = async (b, name) => {
      const p = b.page;
      const out = {};
      const settle = async () => {
        await b.quiet(900, 20_000);
        await p.waitForTimeout(400);
      };
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      const tile = p.locator(`[data-bug="${E}"]`).first();
      await tile.waitFor({ timeout: 40_000 }).catch(() => {});
      await settle();
      out.strip = (await tile.getAttribute("aria-label").catch(() => null)) ?? "not on it";
      await p.screenshot({ path: path.join(OUT, `${name}-home.png`) });
      out.home = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ");
      await p.getByRole("button", { name: /^Games/ }).first().click();
      await p.locator("[role=dialog]").last().waitFor({ timeout: 10_000 }).catch(() => {});
      await settle();
      out.games = (await p.locator("[role=dialog]").last().innerText().catch(() => "")).replace(/\s*\n+\s*/g, " · ");
      await p.screenshot({ path: path.join(OUT, `${name}-games.png`) });
      await p.goto(`${BASE}/league/${L}/schedule`, { waitUntil: "load" });
      const card = p.locator(`[data-game-card="${E}"]`).first();
      await card.waitFor({ timeout: 40_000 }).catch(() => {});
      await settle();
      out.card = ((await card.innerText().catch(() => "")) || "not there").replace(/\s*\n+\s*/g, " · ");
      await p.goto(`${BASE}/league/${L}/game/${E}`, { waitUntil: "load" });
      await p.waitForTimeout(1500);
      await settle();
      out.matchup = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 700);
      await p.screenshot({ path: path.join(OUT, `${name}-matchup.png`) });
      if (squares) {
        await p.goto(`${BASE}/show/${world.seasonId}/game/${squares}`, { waitUntil: "load" });
        await p.waitForTimeout(1500);
        await settle();
        out.squares = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 900);
        await p.screenshot({ path: path.join(OUT, `${name}-squares.png`) });
      }
      return out;
    };
    /** Whether a screen's words give this score (both numbers, as the strip's spoken words or a card's two columns say them; the 49ers' own
     *  number isn't one). */
    const says = (text, [a, h]) => new RegExp(`(^|[^\\d:.])${a}( to |[^\\d]{1,60}?)${h}([^\\d:.]|$)`).test(text.replace(/49ers/gi, "Niners"));

    if (PARTS.includes("behind")) {
      await fresh(alexId);
      const b = await phone("alex");
      const p = b.page;
      // Live: scores shown, so the first time in goes straight there. Home first, as anybody would: its live tile is seen.
      const before = await screens(b, "1-live");
      await p.goto(watch(b), { waitUntil: "load" });
      await p.locator('[data-watch-other="live"]').click({ timeout: 40_000 });
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 20_000 });
      await p.waitForTimeout(3000);
      const now = scoreAt(world.replay.at());
      check(now[0] + now[1] > 0 && says(before.strip, now), `live: the strip says ${now.join(" to ")}`, before.strip);
      check(says(before.card, now), "live: the schedule's card too", before.card);
      await p.screenshot({ path: path.join(OUT, "1-live-watch.png") });
      const other = await phone("alex");
      await other.page.goto(`${BASE}/home`, { waitUntil: "load" });
      await other.page.locator(`[data-bug="${E}"]`).first().waitFor({ timeout: 40_000 }).catch(() => {});
      await other.quiet(900, 20_000);
      // Behind: the clock on his screen is the 1st quarter's 9:00.
      await p.locator("[data-sport-sync]").click();
      await p.locator('[data-sport-period="1"]').click();
      await p.locator("[data-sport-clock-input]").pressSequentially("900");
      await p.locator("[data-sport-clock-set]").click();
      await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 10_000 });
      check(await until(async () => (await placeOf(alexId))?.place?.mode === "synced"), "behind: his account has the place", await placeOf(alexId));
      const there = scoreAt(Number(await p.locator("[data-sport-live-top]").getAttribute("data-sport-moment")));
      check(there.join() !== now.join(), `behind: at ${there.join(" to ")} on his clock, ${now.join(" to ")} live`);
      const behind = await screens(b, "2-behind");
      for (const [k, t] of Object.entries(behind)) check(!says(t, now), `behind: ${k} says nothing of the live score`, t.slice(0, 260));
      check(/You're at Q1|hidden/i.test(behind.strip) || /You're at Q1/.test(behind.card), "behind: it says where he is", [behind.strip, behind.card.slice(0, 120)]);
      // On a phone opened again (a new visit), the same.
      await p.reload({ waitUntil: "load" });
      await b.quiet(900, 20_000);
      check(!says((await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 700), now), "behind: opened again, still nothing");
      // Another phone of his that had it up live: opened again, it holds too.
      if (other) {
        await other.page.reload({ waitUntil: "load" });
        const t = other.page.locator(`[data-bug="${E}"]`).first();
        await t.waitFor({ timeout: 40_000 }).catch(() => {});
        await other.quiet(900, 20_000);
        const said = (await t.getAttribute("aria-label").catch(() => null)) ?? "not on it";
        check(!says(said, now) && said !== "not on it", "behind: his other phone, live till then and opened again, holds it too", said);
        await other.close();
      }
      // Live again: everything's back.
      await p.goto(watch(b), { waitUntil: "load" });
      await p.locator("[data-sport-sync]").click({ timeout: 40_000 });
      // The sheet's own rise first: a tap on it as it comes up does nothing, by design.
      await p.waitForTimeout(1200);
      await p.locator("[data-sport-live]").click();
      await p.waitForTimeout(800);
      if (await p.locator("[data-sport-live-go]").waitFor({ timeout: 2000 }).then(() => true, () => false)) await p.locator("[data-sport-live-go]").click();
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 10_000 });
      await p.waitForTimeout(2500);
      const back = await screens(b, "3-live-again");
      const now2 = scoreAt(world.replay.at());
      check(says(back.strip, now2) && says(back.card, now2), `live again: back at once (${now2.join(" to ")})`, [back.strip, back.card.slice(0, 120)]);
      check(b.errors.length === 0, "behind: no page errors", b.errors.slice(0, 3));
      await b.close();
    }

    if (PARTS.includes("welcome")) {
      // Left at the 2nd quarter a while ago, his clock running; the game's long over by now. Three ways back: the watch along opened again, the
      // app brought back up with it still there, and another phone of his opened straight to it.
      const at = world.first + 60 * MIN;
      world.replay.set(world.last + 40 * MIN);
      const kept = (x, wall) => x?.place?.wall === wall && x?.place?.moment === at;
      const leave = async (wall) => {
        await fresh(alexId);
        await alex.call("POST", "/api/sports/places", { game: E, league: L, place: { wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, clock: { mode: "synced", at, wall, running: true } });
      };
      const asking = async (p, how, wall) => {
        const asked = await p.locator("[data-welcome-back]").waitFor({ timeout: 40_000 }).then(() => true, () => false);
        check(asked, `welcome, ${how}: Welcome back asks where he is`);
        await p.waitForTimeout(3500);
        await p.screenshot({ path: path.join(OUT, `4-welcome-${how.replace(/\W+/g, "-")}.png`) });
        const x = await placeOf(alexId);
        check(kept(x, wall), `welcome, ${how}: while it asks, his place stays where he left it`, x?.place ?? "forgotten");
        check(!(await shownBy(alexId)), `welcome, ${how}: and the game isn't counted as shown`);
      };
      const wall = Date.now() - 150 * MIN;
      await leave(wall);
      const b = await phone("alex");
      const p = b.page;
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      await until(() => p.evaluate((e) => !!localStorage.getItem(`gys-sport-left:${e}`), E));
      await p.goto(watch(b), { waitUntil: "load" });
      await asking(p, "opened again", wall);
      // Left with it still asking: the same.
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      await b.quiet(900, 20_000);
      check(kept(await placeOf(alexId), wall) && !(await shownBy(alexId)), "welcome, opened again: left without an answer, the same", (await placeOf(alexId))?.place ?? "forgotten");
      await p.goto(watch(b), { waitUntil: "load" });
      await p.locator('[data-play="welcome-back"]').click({ timeout: 40_000 });
      const goesOn = await until(async () => ((x) => !!x && x.place.wall > wall + MIN && Math.abs(x.place.moment - at) < 2 * MIN)(await placeOf(alexId)), 15_000);
      check(goesOn, "welcome: Back where you left off goes on from there", (await placeOf(alexId))?.place ?? "forgotten");
      check(!(await shownBy(alexId)), "welcome: still nothing shown");
      check(b.errors.length === 0, "welcome: no page errors", b.errors.slice(0, 3));
      await b.close();

      // Another phone of his, opened straight to the watch along: his account's place comes in after the page is up.
      await leave(wall);
      const n = await phone("alex");
      await n.page.goto(watch(n), { waitUntil: "load" });
      await asking(n.page, "another phone", wall);
      await n.close();

      // The app put down with the watch along up (the page hidden, its timers stopped), and brought back 40 minutes on. The phone's time is the
      // page's own here: it starts 40 minutes back, and jumps on while it's hidden.
      await fresh(alexId);
      const c = await phone("alex");
      const q = c.page;
      const start = Date.now() - 40 * MIN;
      await q.clock.install({ time: start });
      await q.goto(`${BASE}/offline.html`);
      await q.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [`gys-sport-clock:${L}:${E}`, { mode: "synced", at, wall: start, running: true }]);
      await q.goto(watch(c), { waitUntil: "load" });
      const run = async (ms) => {
        await q.clock.runFor(ms);
        await q.waitForTimeout(450);
      };
      for (const end = Date.now() + 60_000; Date.now() < end && !(await placeOf(alexId))?.place; ) await run(1000);
      const hide = (on) =>
        q.evaluate((h) => {
          Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
          Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
          document.dispatchEvent(new Event("visibilitychange"));
        }, on);
      await hide(true);
      await q.waitForTimeout(1500);
      const put = (await placeOf(alexId))?.place;
      check(!!put && put.mode === "synced" && Math.abs(put.moment - at) < 3 * MIN, "welcome, brought back up: put down at the 2nd quarter", put ?? "no place");
      await q.clock.setSystemTime(Date.now());
      await hide(false);
      for (let i = 0; i < 8; i++) await run(1000);
      const up = await q.locator("[data-welcome-back]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
      check(up, "welcome, brought back up: Welcome back asks where he is");
      await q.screenshot({ path: path.join(OUT, "4-welcome-brought-back-up.png") });
      const after = (await placeOf(alexId))?.place;
      check(!!after && !!put && after.wall === put.wall && after.moment === put.moment, "welcome, brought back up: while it asks, his place stays where he left it", after ?? "forgotten");
      check(!(await shownBy(alexId)), "welcome, brought back up: and the game isn't counted as shown");
      await c.close();
    }
  } catch (e) {
    for (const [i, b] of phones.entries()) await b.page.screenshot({ path: path.join(OUT, `stopped-${i}.png`) }).catch(() => {});
    throw e;
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (!args.includes("--keep")) await live.down(pool, world);
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
