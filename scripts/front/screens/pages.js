/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Home, a game at two people's paces and a watch along, for the phones on the front page (scripts/front/screens.js): the app itself at $BASE, on couch.js's couch.
//
//   home    your Home, on one show after another: what's due tonight, who's where in it, what's next
//   pace    the race's game, "How we're doing", as you have it after Episode 3, as Maya has it after 7, and as you have it once you've seen the end
//   along   Severance's seventh, 37 minutes in: what your friends said at that minute, and what Reddit did (made up here: fake-reddit.js)
//
// The app is a development server on a copy of the database: S/agent-dev.sh <folder> <port> <database> node scripts/front/screens.js couch
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("../../dev-test/browser");
const Home = require("../../dev-test/home-ways");
const fakeReddit = require("../../dev-test/fake-reddit");
const { copy } = require("./copy");
const { FILE, watching, seenRace } = require("./couch");

const MIN = 60_000;
/** What strangers said at each minute: made up, and nothing of what happens in it. */
const REDDIT = [[33.2, "the way I GASPED", 812], [34.4, "nobody in this building has ever smiled normally", 1400], [35.6, "I have rewound this three times", 640], [36.7, "what", 2300], [36.9, "my cat looked up from the TV and then at me", 990]];

async function pages({ log = () => {}, only = [] }) {
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = (...a) => pool.query(...a);
  const art = path.join(path.dirname(FILE), "art");
  const srv = http.createServer((a, r) => { const f = path.join(art, path.basename(a.url.split("?")[0])); return fs.existsSync(f) ? r.writeHead(200, { "content-type": "image/webp", "access-control-allow-origin": "*" }).end(fs.readFileSync(f)) : r.writeHead(404).end(); }).listen(3172);
  const { rows: [{ air_at }] } = await q("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [w.severance.on.seasonId, w.severance.on.episode]);
  const air = new Date(air_at).getTime();
  const thread = { sub: "SeveranceAppleTVPlus", id: "zz1sev7", title: "Severance - S2E7 - Episode Discussion", created: air - 5 * MIN };
  const reddit = await fakeReddit.start({ threads: [thread], comments: { zz1sev7: REDDIT.map(([m, body, score], i) => ({ id: fakeReddit.idOf(air + m * MIN, i), at: air + m * MIN, score, body })) }, upTo: () => Date.now() });
  const shots = { home: [], pace: [], maya: [], along: [] };
  const stills = { home: [], pace: [], maya: [], along: [] };
  /** (The yellow one: what a tap on it comes to is the front page's own door.) */
  const GO = '[class*="bg-chyron"]';
  const take = async (page, k, hooks = {}) => {
    // (One further down that waits to be asked for never comes: only what's begun is waited for, and not for long.)
    await page.evaluate(() => Promise.race([new Promise((r) => setTimeout(r, 4000)), Promise.all([...document.images].filter((x) => x.loading !== "lazy").map((x) => x.decode().catch(() => {})))]));
    shots[k].push(await copy(page, { hooks: { go: GO, ...hooks } }));
    stills[k].push(await page.screenshot());
    log(k);
  };
  const as = (who, more = {}) => open({ user: `zt_es_${who}`, pass: "zt-pass-12345", width: 412, height: 760, ...more });
  const go = async (page, url, sel) => {
    await page.goto(process.env.BASE + url, { waitUntil: "load" });
    await page.locator(sel).first().waitFor({ timeout: 60_000 }).catch(() => log(`no ${sel} at ${url}`));
    await page.waitForTimeout(3500);
  };
  /** Down to the game's own standings, as somebody looking at them has it. */
  const down = async (page) => {
    await page.evaluate(() => {
      const h = [...document.querySelectorAll("h2, h3")].find((x) => /How we.re doing/i.test(x.textContent));
      if (h) scrollTo({ top: h.getBoundingClientRect().top + scrollY - 132, behavior: "instant" });
    });
    await page.waitForTimeout(700);
  };
  const failed = async (what, f) => { if (!only.length || only.includes(what)) try { await f(); } catch (e) { log(`${what}: ${e.message.split("\n")[0]}`); } };
  try {
    const race = w.race.whole;
    const GAME = `/show/${race.seasonId}/games`;
    await failed("maya", async () => {
      const m = await as("riley");
      await go(m.page, GAME, "text=/How we.re doing/i");
      await down(m.page);
      await take(m.page, "maya");
      await m.close();
    });
    const y = await as("alex", { headers: { "x-gys-reddit": reddit.url } });
    await failed("pace", async () => {
      await go(y.page, GAME, "text=/How we.re doing/i");
      await down(y.page);
      await take(y.page, "pace");
      for (const n of [7, 12]) {
        await seenRace(q, w, "alex", n);
        await go(y.page, GAME, "text=/How we.re doing/i");
        await down(y.page);
        await take(y.page, "pace");
      }
      await seenRace(q, w, "alex", 3);
    });
    await failed("home", async () => {
      await Home.open(y.page);
      await y.page.waitForTimeout(3000);
      await take(y.page, "home");
      for (const name of [/Severance/, /Amazing Race/]) {
        await Home.tune(y.page, name);
        await y.page.waitForTimeout(2500);
        await take(y.page, "home");
      }
    });
    await failed("along", async () => {
      await watching(q, w, 37.0);
      await go(y.page, `/show/${w.severance.on.seasonId}/tonight?page=watch&ep=7`, "main");
      // Where Sam is: it's the same minute, and the clock's already running.
      await y.page.getByRole("button", { name: /Join (Sam|Dev)/ }).first().click();
      await y.page.waitForTimeout(6000);
      // (The night slid up out of the way, for more of the talk: nobody keeps score of a drama.)
      await y.page.locator('[role="separator"][data-live-split]').focus();
      await y.page.keyboard.press("Home");
      await y.page.evaluate(() => document.activeElement?.blur());
      await y.page.waitForTimeout(2500);
      await take(y.page, "along");
      await y.page.waitForTimeout(24_000);
      await take(y.page, "along");
      log(`reddit was asked ${reddit.asked.length} times`);
    });
    await y.close();
  } finally {
    srv.close();
    await reddit.close();
    await pool.end();
  }
  return { shots, stills, states: [] };
}
module.exports = { pages };
