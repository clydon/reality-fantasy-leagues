// Dev-only check for Describe your game's wait (src/new/couch/gallery-bold/ai-jobs.ts and describe.tsx; the server's game-words.ts
// askState and ask-bot.ts): the wait outlives a dropped connection, the screen stays on, a ChatGPT stuck at its door is skipped, and
// the wait's words stay honest. Written for 2026-12-05: the user's phone showed "Failed to fetch" after a 3.5-minute wait that the
// server went on to finish.
//   API, as zt_nd_jordan on new-fixture.js's couch, with the stand-in bot (fake-bot.js, by the x-gys-bot header; never the VM):
//   - an ask sent with its own id is kept under it, and GET ?ask= gives the same game back; another id 404s, someone else's too;
//   - while the bot works GET says it's asking, and the same id sent again is refused (409);
//   - a ChatGPT failing at its door (the bot's /health says so): the ask goes straight to Codex, and back once it isn't;
//   - an ask the route was stopped in the middle of (a row past the time limit, nothing saved): 504, kept as an error so it
//     doesn't count against the day.
//   In a real browser at --width (390 by default), with a stand-in navigator.wakeLock that counts what's asked and let go:
//   - the wait says "About 40 seconds" and keeps the screen on, still on as the game lands;
//   - the connection dropped mid-wait (the request reaches the server, the page is told it failed): the game shows anyway,
//     never "Failed to fetch";
//   - the tab reloaded mid-wait: the wait carries on, and a See it toast opens the game;
//   - an ask that never reached us: "Lost the connection" after 25 s, the words kept, the screen let go;
//   - our bot failing (502): "Our AI is away right now", never the bot's own message.
//
//   npm run dev  (or a second server, and BASE=http://localhost:3013 for this script)
//   node scripts/dev-test/check-describe-wait.js <outDir> [--width=390] [--keep] [--api | --browser]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Screenshots go to <outDir>. Prints PASS/FAIL. About 2 minutes.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const B = require("../../tests/fixtures/game-words/bank.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-describe-wait runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-describe-wait.js <outDir> [--width=390] [--keep] [--api | --browser]");
fs.mkdirSync(out, { recursive: true });
const WIDTH = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const KEEP = args.includes("--keep");
const ONLY = args.includes("--api") ? "api" : args.includes("--browser") ? "browser" : null;

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** JSON with its keys in order: Postgres keeps a JSONB's keys in an order of its own. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

/** The words typed, and the stand-in's answer to them: the bank's g01 (an Outlast, drafted; no new moments, so one ask). */
const g01 = () => B.cases().find((c) => c.id === "g01");
const answers = () => B.answerOf(g01());
/** The build's request (a POST; Describe's polls are GETs of the same path). */
const WORDS_URL = /\/game-words(\?|$)/;

async function apiHalf(pool, fx, bot) {
  const headers = { "x-gys-bot": bot.url };
  const jordan = await signIn({ user: "zt_nd_jordan", pass: fixture.PASSWORD, headers });
  const alex = await signIn({ user: "zt_nd_alex", pass: fixture.PASSWORD, headers });
  const url = `/api/seasons/${fx.seasonId}/game-words`;
  const words = g01().words;
  const mine = [fx.users.jordan, fx.users.alex];
  await pool.query("DELETE FROM game_word_asks WHERE user_id = ANY($1)", [mine]);

  // Kept under the id it was sent with, and read back by it.
  const id = crypto.randomUUID();
  const first = await jordan.call("POST", url, { words, couch: fx.couchId, ask: id });
  check(first.status === 200 && first.body.id === id, `an ask sent with its own id is kept under it (${first.status})`, JSON.stringify(first.body).slice(0, 300));
  const back = await jordan.call("GET", `${url}?ask=${id}`);
  check(
    back.status === 200 && back.body.id === id && canon(back.body.result) === canon(first.body.result) && back.body.left === first.body.left,
    `...GET ?ask= gives the same game back (${back.status})`,
    JSON.stringify(back.body).slice(0, 300)
  );
  check((await jordan.call("GET", `${url}?ask=${crypto.randomUUID()}`)).status === 404, "...an id it never had: 404");
  check((await alex.call("GET", `${url}?ask=${id}`)).status === 404, "...someone else's ask: 404");
  check((await jordan.call("POST", url, { words, couch: fx.couchId, ask: "not-an-id" })).status === 400, "...an id that isn't one: 400");

  // While our bot works: asking; the same id sent again: refused.
  bot.delayMs = 4000;
  const id2 = crypto.randomUUID();
  const slow = jordan.call("POST", url, { words, couch: fx.couchId, ask: id2 });
  let mid = { status: 404, body: null };
  for (let i = 0; i < 30 && mid.status === 404; i++) {
    await sleep(250);
    mid = await jordan.call("GET", `${url}?ask=${id2}`);
  }
  check(mid.status === 200 && mid.body.asking === true, `while our bot works, GET says it's asking (${mid.status} ${JSON.stringify(mid.body)})`);
  const twice = await jordan.call("POST", url, { words, couch: fx.couchId, ask: id2 });
  check(twice.status === 409, `...the same id sent again: refused (${twice.status})`);
  const done = await slow;
  check(done.status === 200 && done.body.id === id2, `...and the first one finishes (${done.status})`);
  bot.delayMs = 0;

  // A ChatGPT failing at its door: straight to Codex, and back to ChatGPT once its health says it isn't.
  const sentTo = async () => {
    const before = bot.asked.length;
    const r = await jordan.call("POST", url, { words, couch: fx.couchId });
    return { status: r.status, to: bot.asked.slice(before).filter((a) => a.kind === "gameWords").map((a) => a.provider) };
  };
  bot.chatgptDown = true;
  const down = await sentTo();
  check(down.status === 200 && down.to.join() === "codex", `ChatGPT failing at its door: the ask goes straight to Codex (${down.status}, to ${down.to.join() || "nobody"})`);
  bot.chatgptDown = false;
  const up = await sentTo();
  check(up.status === 200 && up.to.length === 1 && up.to[0] !== "codex", `...and to ChatGPT again once it isn't (to ${up.to.join() || "nobody"})`);

  // Stopped mid-ask (the route's time limit, nothing saved): said so, and kept as an error so it doesn't count.
  const id3 = crypto.randomUUID();
  await pool.query("INSERT INTO game_word_asks (id, user_id, season_id, couch_id, words, created_at) VALUES ($1, $2, $3, $4, $5, now() - interval '6 minutes')", [id3, fx.users.jordan, fx.seasonId, fx.couchId, words]);
  const stopped = await jordan.call("GET", `${url}?ask=${id3}`);
  const { rows } = await pool.query("SELECT error FROM game_word_asks WHERE id = $1", [id3]);
  check(stopped.status === 504 && !!rows[0]?.error, `an ask the route was stopped in: 504, kept as an error so it doesn't count (${stopped.status}, ${rows[0]?.error})`);
  await pool.query("DELETE FROM game_word_asks WHERE user_id = ANY($1)", [mine]);
}

async function browserHalf(pool, fx, bot) {
  await pool.query("DELETE FROM game_word_asks WHERE user_id = $1", [fx.users.jordan]);
  const { page, errors, close } = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off", headers: { "x-gys-bot": bot.url } });
  // A stand-in Screen Wake Lock (a headless browser has no screen to keep on): counts what's asked and let go, per page load.
  await page.addInitScript(() => {
    const w = (window.__wake = { asked: 0, released: 0, held: 0 });
    const wakeLock = {
      request: async () => {
        w.asked++;
        w.held++;
        const on = [];
        const s = {
          type: "screen",
          released: false,
          addEventListener: (t, f) => t === "release" && on.push(f),
          removeEventListener() {},
          release: async () => {
            if (s.released) return;
            s.released = true;
            w.released++;
            w.held--;
            on.forEach((f) => f());
          },
        };
        return s;
      },
    };
    Object.defineProperty(navigator, "wakeLock", { value: wakeLock, configurable: true });
  });
  const shot = (n) => page.screenshot({ path: path.join(out, `${WIDTH}-${n}.png`) });
  const tap = async (sel) => {
    const el = page.locator(sel).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await el.click();
    await page.waitForTimeout(350);
  };
  const wake = () => page.evaluate(() => window.__wake);
  const sheet = () => page.locator("[role=dialog][data-open]").innerText().catch(() => "");
  const words = g01().words;
  /** Start a game's sheet on the fixture's season, the words typed. */
  const describe = async () => {
    await page.goto(`${BASE}/show/${fx.seasonId}/games`);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    // (A tap in the moment a kept page is brought up to date is held back when what's under it has moved: kept-reads.tsx onTap.)
    await page.waitForTimeout(2500);
    await page.locator(`[data-start-row="start"], [data-play-start]`).first().click({ timeout: 60000 });
    // (It opens where it was left: on an answer, that's a step back.)
    await page.locator("[data-gallery]").first().waitFor({ timeout: 30000 }).catch(async (e) => {
      await shot("00-no-gallery");
      throw e;
    });
    await page.waitForTimeout(500);
    if (!(await page.locator("[data-gallery=gallery]").count())) await page.locator("[data-sheet-back]").click();
    await page.locator("[data-gallery=gallery]").waitFor({ timeout: 10000 });
    await page.locator("[data-gallery-say]").fill(words);
  };

  // The wait: what it expects, the screen kept on, still on as the game lands.
  bot.delayMs = 5000;
  await describe();
  await tap("[data-gallery-say-go]");
  await page.locator("[data-gallery-describe=wait]").waitFor({ timeout: 10000 });
  const eta = await page.locator("[data-gallery-describe-eta]").innerText();
  check(/^About 40 seconds\. /.test(eta), `the wait says what it expects: "${eta}"`);
  let w = await wake();
  check(w.asked >= 1 && w.held >= 1, `...and keeps the screen on (${JSON.stringify(w)})`);
  await shot("01-wait");
  await page.locator("[data-gallery-describe=result]").waitFor({ timeout: 30000 }).catch(() => {});
  w = await wake();
  check((await page.locator("[data-gallery-describe=result]").count()) === 1 && w.held >= 1, `...the game in, the screen still on for a minute to see it (${JSON.stringify(w)})`);

  // The connection dropped mid-wait: the request still reaches the server, the page is told it failed.
  await describe();
  let dropped = 0;
  await page.route(WORDS_URL, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    dropped++;
    route.fetch().catch(() => {});
    await sleep(800);
    await route.abort("connectionreset");
  });
  await tap("[data-gallery-say-go]");
  await page.locator("[data-gallery-describe=result]").waitFor({ timeout: 40000 }).catch(() => {});
  let said = await sheet();
  check(dropped === 1 && (await page.locator("[data-gallery-describe=result]").count()) === 1 && !/failed to fetch/i.test(said), `the connection dropped mid-wait: the game shows anyway (${dropped} dropped; ${/failed to fetch/i.test(said) ? 'said "Failed to fetch"' : "nothing about it said"})`);
  await shot("02-dropped");
  await page.unroute(WORDS_URL);

  // The tab reloaded mid-wait: it carries on, and a See it toast opens the game.
  bot.delayMs = 8000;
  await describe();
  await tap("[data-gallery-say-go]");
  await page.locator("[data-gallery-describe=wait]").waitFor({ timeout: 10000 });
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => /ready/.test(document.querySelector("[data-toast]")?.textContent || ""), null, { timeout: 40000 }).catch(() => {});
  const seeIt = page.locator('[data-toast] button:has-text("See it")');
  check((await seeIt.count()) === 1, "the tab reloaded mid-wait: a See it toast once the game's in");
  await shot("03-reloaded-toast");
  await seeIt.click().catch(() => {});
  await page.locator("[data-gallery-describe=result]").waitFor({ timeout: 15000 }).catch(() => {});
  check((await page.locator("[data-gallery-describe=result]").count()) === 1, "...See it opens the game");
  bot.delayMs = 0;

  // An ask that never reached us: said plainly once it can't be on its way, the words kept, the screen let go.
  await describe();
  await page.route(WORDS_URL, (route) => (route.request().method() === "POST" ? route.abort("internetdisconnected") : route.continue()));
  await tap("[data-gallery-say-go]");
  await page.locator("[data-gallery-describe=other]").waitFor({ timeout: 45000 }).catch(() => {});
  said = await sheet();
  w = await wake();
  check(
    /That one didn.t build\s+Lost the connection\. Your words are kept: try again\./.test(said) && (await page.locator("[data-gallery-describe-words]").inputValue()) === words && w.held === 0,
    `an ask that never reached us: "Lost the connection", the words kept, the screen let go (${JSON.stringify(w)})`,
    said.slice(0, 400)
  );
  await shot("04-lost");
  await page.unroute(WORDS_URL);

  // Our bot failing (502): away, never its own words.
  bot.answer = () => {
    throw new Error("chatgpt: no prompt box (signed out, or a bot check?)");
  };
  await describe();
  await tap("[data-gallery-say-go]");
  await page.locator("[data-gallery-describe=away]").waitFor({ timeout: 20000 }).catch(() => {});
  said = await sheet();
  check((await page.locator("[data-gallery-describe=away]").count()) === 1 && !/prompt box/.test(said), "our bot failing (502): Our AI is away right now, never the bot's own message", said.slice(0, 400));
  await shot("05-away");
  bot.answer = answers;

  // The failures this check made on purpose (the aborted and refused builds) aren't the page's.
  const real = errors.filter((e) => !/game-words|ERR_CONNECTION_RESET|ERR_INTERNET_DISCONNECTED/.test(e));
  check(real.length === 0, "no page errors", real.slice(0, 3).join(" | "));
  await close();
  await pool.query("DELETE FROM game_word_asks WHERE user_id = $1", [fx.users.jordan]);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await fakeBot.start({ answer: answers });
  try {
    const fx = await fixture.up(pool);
    if (ONLY !== "browser") await apiHalf(pool, fx, bot);
    if (ONLY !== "api") await browserHalf(pool, fx, bot);
  } catch (e) {
    failures++;
    console.log(`FAIL  crashed: ${e && e.stack}`);
  } finally {
    await bot.close();
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
