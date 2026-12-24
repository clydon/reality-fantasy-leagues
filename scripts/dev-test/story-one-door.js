/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the after frames and the two films of the one-door round (docs/design-round/settings-one-door.md): your page behind your
// picture, and the ⋯ on a show, a game, a couch and a league, on hub-i-world.js's couch.
//
//   node scripts/dev-test/hub-i-world.js up --stage=A3     then the dev server on its clock (that script's header), and
//   node scripts/dev-test/story-one-door.js [--out=.ui-atlas/one-door/after] [--only=<regex>] [--films] [--width=390 --height=844]
//   node scripts/dev-test/hub-i-world.js up --stage=D3     (its games over: a win on the record)  and  --only=record
//
// Each frame lands as <out>/<name>.png at 390 by 844; --films adds grow.webm (your picture from the corner into the page, and back) and
// marks.webm (a score covered, a bell's line), each with its first frame. zt_hi_ people only; a phone that gets notifications is lent to
// alex (a zt row) for `notify-on` and taken out after. Needs a local database.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { thumb, film } = require("./film");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-one-door runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg("out", ".ui-atlas/one-door/after"));
const ONLY = new RegExp(arg("only", "."));
const FILMS = process.argv.includes("--films");
const world = JSON.parse(fs.readFileSync(".ui-atlas/hub-i/world.json", "utf8"));
const clock = JSON.parse(fs.readFileSync(".ui-atlas/hub-i/clock.json", "utf8"));
const S = world.seasons.survivor?.seasonId;
const T = world.seasons["the-traitors"]?.seasonId;
const PHONE = "http://127.0.0.1:9/zt-one-door";

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const { page, close, quiet } = await open({ user: "zt_hi_alex", pass: "zt-pass-12345", width: Number(arg("width", "390")), height: Number(arg("height", "844")), keep: true });
  await page.clock.setFixedTime(Date.parse(clock.at) + (Date.now() - clock.set));
  const go = async (p) => {
    await page.goto(BASE + p, { waitUntil: "load", timeout: 240000 });
    await quiet(700, 25000);
    await page.waitForTimeout(900);
  };
  const tap = async (sel) => {
    await page.locator(sel).first().tap({ timeout: 20000 });
    await quiet(300, 9000);
    await page.waitForTimeout(700);
  };
  const FRAMES = {
    home: async () => (await go("/home"), await page.locator("[data-edit-shows]").waitFor({ timeout: 30000 }), await page.waitForTimeout(1500)),
    you: () => go("/settings"),
    "you-end": async () => (await go("/settings"), await page.evaluate(() => scrollTo(0, 9999)), await page.waitForTimeout(400)),
    record: () => go("/settings?page=record"),
    notify: () => go("/settings?page=notifications"),
    sees: () => go("/settings?page=privacy"),
    shows: () => go("/settings?page=yours"),
    account: () => go("/settings?page=account"),
    edit: async () => (await go("/settings"), await tap("[data-me-card]")),
    ask: async () => (await go("/settings"), await tap('[data-row="hide-scores"]')),
    show: () => go(`/show/${S}/tonight`),
    "show-options": async () => (await go(`/show/${S}/tonight`), await tap("[data-show-options]")),
    "show-results": async () => (await go(`/show/${S}/tonight`), await tap("[data-show-options]"), await tap('[data-options-sheet] [data-row="results"]')),
    "show-notify": async () => (await go(`/show/${S}/tonight`), await tap("[data-show-options]"), await tap('[data-options-sheet] [data-row="notify"]'), await tap('[data-show-notify] [data-row="quiet"]')),
    "show-remove": async () => (await go("/settings?page=yours"), await tap(`[data-row="show-${T}"]`)),
    game: () => go(`/show/${S}/game/${world.leagues.lineup}`),
    "game-options": async () => (await go(`/show/${S}/game/${world.leagues.lineup}`), await tap("[data-game-title] [data-game-menu-open]")),
    couch: async () => (await go("/settings"), await tap('[data-row="couch"]')),
    invite: async () => (await go("/settings"), await tap('[data-row="invite"]')),
    "league-options": async () => (await go("/league/football/nfl/schedule"), await tap("[data-league-options]")),
    // Last on the page itself: a phone keeps what it read of you for a few minutes, so a change made here brings the lent phone with it.
    "notify-on": async () => {
      await pool.query("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent) VALUES ($1, $2, 'k', 'a', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1') ON CONFLICT DO NOTHING", [world.users.alex, PHONE]);
      await go("/settings?page=notifications");
      await tap('[data-row="moment-results"]');
      await tap('[data-row="moment-results"]');
      await page.waitForTimeout(1500);
      await tap('[data-row="pause"]');
      await tap('[data-rows="shows"] [data-row] >> nth=2');
      await page.waitForTimeout(6500);
    },
    channels: async () => {
      await pool.query("UPDATE user_settings SET hub = 'channels' WHERE user_id = $1", [world.users.alex]);
      await go("/home");
      await page.waitForTimeout(1500);
    },
  };
  try {
    for (const [name, make] of Object.entries(FRAMES)) {
      if (!ONLY.test(name)) continue;
      try {
        await make();
        await page.screenshot({ path: path.join(OUT, `${name}.png`) });
        console.log(name);
      } catch (e) {
        console.log(`FAILED ${name}: ${String(e).split("\n")[0]}`);
      }
      if (name === "notify-on") {
        await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [PHONE]);
        await pool.query("DELETE FROM notification_prefs WHERE user_id = $1", [world.users.alex]);
      }
      if (name === "channels") await pool.query("UPDATE user_settings SET hub = 'today' WHERE user_id = $1", [world.users.alex]);
    }
    if (FILMS) {
      await go("/settings");
      await go("/home");
      let hand = await thumb(page);
      // Once each way first, so nothing is still being made as it's filmed.
      await page.locator("[data-you-door]").first().evaluate((e) => e.click());
      await page.waitForURL("**/settings");
      await page.waitForTimeout(2500);
      await page.locator("header button").first().evaluate((e) => e.click());
      await page.waitForURL("**/home");
      await page.waitForTimeout(2500);
      let f = await film(page);
      await page.waitForTimeout(500);
      await hand.tap("[data-you-door]", { off: [0, 0] });
      await page.waitForURL("**/settings");
      await page.waitForTimeout(1700);
      await hand.lift();
      await hand.tap("header button", { off: [0, 0] });
      await page.waitForURL("**/home");
      await page.waitForTimeout(1300);
      await f.stop();
      await f.cut(path.join(OUT, "grow.webm"));
// The move itself, a still every 60 ms from the page's first change after the tap (--stills), to look at.
      if (process.argv.includes("--stills")) {
        const from = f.frames.findIndex((x, k) => k > 5 && x.at > 1000 && Math.abs(x.jpg.length - f.frames[5].jpg.length) > 20000);
        let last = -99;
        for (const x of f.frames.slice(Math.max(0, from - 2))) if (x.at - last >= 60 && x.at - f.frames[from].at < 800) (last = x.at), fs.writeFileSync(path.join(OUT, `grow-${String(Math.round(x.at)).padStart(5, "0")}.jpg`), x.jpg);
      }
      fs.writeFileSync(path.join(OUT, "grow.jpg"), f.frames[0].jpg);
      await go("/settings");
      hand = await thumb(page);
      f = await film(page);
      await page.waitForTimeout(400);
      await hand.tap('[data-row="hide-scores"]', { off: [120, 4] });
      await page.waitForTimeout(700);
      await hand.tap('[data-ask="sports-warn"] [data-ask-go]');
      await page.waitForTimeout(1500);
      await hand.tap('[data-row="hide-scores"]', { off: [120, 4] });
      await page.waitForTimeout(1500);
      await f.stop();
      await f.cut(path.join(OUT, "marks.webm"), { crop: [0, 200, 390, 330] });
      fs.writeFileSync(path.join(OUT, "marks.jpg"), f.frames[0].jpg);
    }
  } finally {
    await pool.end();
    await close();
  }
})().catch((e) => (console.error(e), process.exit(1)));
