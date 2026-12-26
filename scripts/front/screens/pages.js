/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Home and a watch along, for the phones on the front page (scripts/front/screens.js): the app itself at $BASE, on couch.js's couch.
//
//   home    your Home, on one show after another: what's due tonight, who's where in it, what's next
//   along   Big Brother's fifteenth, 37 minutes in: what your friends said at that minute, and what Reddit did (made up here: fake-reddit.js)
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
const { FILE, watching } = require("./couch");

const MIN = 60_000;
/** What strangers said at each minute: made up, and nothing of what happens in it. */
const REDDIT = [[33.2, "the way I GASPED", 812], [34.4, "nobody in this house has ever whispered quietly", 1400], [35.6, "I have rewound this three times", 640], [36.7, "what", 2300], [36.9, "my cat looked up from the TV and then at me", 990]];

async function pages({ log = () => {}, only = [] }) {
  const w = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = (...a) => pool.query(...a);
  const art = path.join(path.dirname(FILE), "art");
  const srv = http.createServer((a, r) => { const f = path.join(art, path.basename(a.url.split("?")[0])); return fs.existsSync(f) ? r.writeHead(200, { "content-type": "image/webp", "access-control-allow-origin": "*" }).end(fs.readFileSync(f)) : r.writeHead(404).end(); }).listen(3172);
  const { rows: [{ air_at }] } = await q("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [w.along.seasonId, w.along.episode]);
  const air = new Date(air_at).getTime();
  const thread = { sub: w.along.sub, id: "zz1along", title: w.along.title, created: air - 5 * MIN };
  const reddit = await fakeReddit.start({ threads: [thread], comments: { zz1along: REDDIT.map(([m, body, score], i) => ({ id: fakeReddit.idOf(air + m * MIN, i), at: air + m * MIN, score, body })) }, upTo: () => Date.now() });
  const shots = { home: [], along: [] };
  const stills = { home: [], along: [] };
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
  const failed = async (what, f) => { if (!only.length || only.includes(what)) try { await f(); } catch (e) { log(`${what}: ${e.message.split("\n")[0]}`); } };
  try {
    const y = await as("alex", { headers: { "x-gys-reddit": reddit.url } });
    await failed("home", async () => {
      await Home.open(y.page);
      // (What the app's best at first, and a story last. The front page has the light behind it in the same order: yours/main.js, show.watch.)
      for (const name of [/Amazing Race/, /Dancing/, /Severance/]) {
        await Home.tune(y.page, name);
        await y.page.waitForTimeout(2500);
        await take(y.page, "home");
      }
    });
    await failed("along", async () => {
      await watching(q, w, 36.85);
      await go(y.page, `/show/${w.along.seasonId}/tonight?page=watch&ep=${w.along.episode}`, "main");
      // Where Sam is: it's the same minute, and the clock's already running.
      await y.page.getByRole("button", { name: /Join (Sam|Dev)/ }).first().click();
      await y.page.waitForTimeout(6000);
      // (The night slid up out of the way, for more of the talk: its doors stay, with what's in each.)
      await y.page.locator('[role="separator"][data-live-split]').focus();
      await y.page.keyboard.press("Home");
      await y.page.evaluate(() => document.activeElement?.blur());
      // (And till the app's done saying you're locked in for it.)
      await y.page.waitForTimeout(9000);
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
