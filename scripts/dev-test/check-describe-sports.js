// Dev-only check: Describe on a sport's page through the small ask (docs/PLAN-describe-anything.md D1b; the user, 2026-12-06:
// "start moving sports onto the small request"), through the real route (POST /api/seasons/[id]/game-words) with the stand-in bot
// (fake-bot.js) answering as ChatGPT would the small ask, on sport-live-fixture.js's league season (`seasons: ["slate"]`: the
// stand-in league week by week, weeks still to come), at --width. Its Start a game opens from the season's Games tab.
//
// The answers are written from the page itself: the games Start a game shows playing there (start-gallery/sports.js sportGallery on
// the wizard's page), so they never name a game the page hasn't. Checks (PASS/FAIL):
//   - the route asked the small ask, not today's request (the bot's prompt is the small ask's sports menu; the stored ask says
//     request "small");
//   - a choice shows each game it offers, each with its own picture (the show gallery's pictogram, never the blank placeholder),
//     the closest chosen, Start naming it;
//   - a sure answer opens its game's own screen, Start naming it.
// Frames: <outDir>/<width>-sports-choice.png, -sure.png.
//
//   BASE=http://localhost:3013 node scripts/dev-test/check-describe-sports.js <outDir> [--width=390] [--sport=nfl|mlb] [--keep]
//
// Needs the dev server (BASE) on this checkout and the local database. Brings sport-live-fixture.js up (new-fixture's couch, the
// stand-in ESPN) and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares new-fixture's
// couch with other checks: never run two at once. About 2 minutes.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const fakeBot = require("./fake-bot");
const C = require("../../src/lib/game/start-gallery/index.js");
const SG = require("../../src/lib/game/start-gallery/sports.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-describe-sports runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-describe-sports.js <outDir> [--width=390] [--sport=nfl|mlb] [--keep]");
fs.mkdirSync(out, { recursive: true });
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const WIDTH = Number(opt("width", "390"));
const SPORT = opt("sport", "nfl");
const KEEP = args.includes("--keep");

let failed = 0;
function check(ok, what, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${!ok && detail ? `: ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 400)}` : ""}`);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await fakeBot.start({ answer: () => "{}" });
  let world = null;
  let browser = null;
  try {
    // The league's season too: its weeks to come keep Start a game open (the team's own one game is on now).
    world = await live.up(pool, { sport: SPORT, seasons: ["slate"] });
    const seasonId = world.others.slate.seasonId;
    const headers = { ...world.headers, "x-gys-bot": bot.url };
    const user = fixture.username("alex");
    const me = await signIn({ user, pass: fixture.PASSWORD, headers });
    const wz = await me.call("GET", `/api/seasons/${seasonId}/start?couch=${world.couchId}&wizard=1`);
    if (wz.status !== 200 || !wz.body.wizard) throw new Error(`the wizard's page: ${wz.status}`);
    const pg = C.pageFacts(wz.body.wizard.page);
    const plays = SG.sportGallery(wz.body.wizard.page).filter((r) => r.state === "plays");
    console.log(`the page: ${SG.pageKindOf(wz.body.wizard.page)}, ${plays.length} games play (${plays.map((r) => r.id).join(" ")})`);
    check(plays.length >= 4, "the league's page has games that play", plays.map((r) => r.id));
    const [lead, or1, or2, sure] = plays;
    const choice = `fit: choice\nbase: ${lead.id}\nor: ${or1.id} | ${or1.plain}\nor: ${or2.id} | ${or2.plain}\nsaid: ${lead.id} | something for the game`;
    const sureAnswer = `fit: yes\nbase: ${sure.id}\nsaid: ${sure.id} | ${sure.plain.toLowerCase()}`;
    const { rows: me0 } = await pool.query('SELECT id FROM "user" WHERE username = $1', [user]);
    await pool.query("DELETE FROM game_word_asks WHERE user_id = $1", [me0[0].id]);
    // The small ask's prompt, kept to check which request the route sent.
    const prompts = [];

    const b = await open({ user, pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off", headers });
    browser = b;
    const { page } = b;
    const tap = async (sel) => {
      const el = page.locator(sel).first();
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await el.click();
      await page.waitForTimeout(300);
    };
    const ask = async (words, answer) => {
      bot.answer = (prompt) => {
        prompts.push(prompt);
        return answer;
      };
      await page.goto(`${BASE}/show/${seasonId}/games`);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      // A sport's Games tab: Start a game, then Every kind of game, on the league's season (league-tab.js).
      const start = page.locator("[data-start-a-game], [data-start-row=\"start\"], [data-play-start]").first();
      if (!(await start.waitFor({ timeout: 30000 }).then(() => true, () => false))) {
        await page.screenshot({ path: path.join(out, `${WIDTH}-sports-games-tab.png`), fullPage: true });
        const doors = await page.locator("button, a").evaluateAll((els) => els.map((e) => [...e.attributes].filter((x) => x.name.startsWith("data-")).map((x) => x.name).join(" ")).filter(Boolean));
        throw new Error(`no Start a game on the season's Games tab (its doors: ${[...new Set(doors)].slice(0, 30).join(" | ")})`);
      }
      if (await page.locator("[data-start-a-game]").count()) await require("./league-tab").start(page, { kind: "every" });
      else await start.click();
      await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
      await page.waitForTimeout(400);
      await tap("[data-gallery-describe]");
      await page.locator("[data-gallery-describe-words]").fill(words);
      await tap("[data-gallery-describe-build]");
      await page.locator('[data-gallery-describe="result"], [data-gallery-describe="choice"], [data-gallery-describe="not-yet"], [data-gallery-describe="none"], [data-gallery-describe="other"]').first().waitFor({ timeout: 90000 });
      await page.waitForTimeout(500);
    };
    const startText = () => page.locator("[data-gallery-start]").innerText().catch(() => "");

    // A choice of three of the page's games.
    await ask("something fun for the game", choice);
    await page.screenshot({ path: path.join(out, `${WIDTH}-sports-choice.png`) });
    const sent = prompts[prompts.length - 1] || "";
    check(/watching sports/.test(sent) && sent.includes(`${lead.id} [`) && !/\nfantasy \[/.test(sent), "the route sent the small ask's sports menu", sent.slice(0, 200));
    const kind = await page.locator("[data-gallery-describe]").first().getAttribute("data-gallery-describe");
    check(kind === "choice", "Describe shows a choice", kind);
    const offered = await page.locator("[data-describe-option]").evaluateAll((els) => els.map((e) => e.getAttribute("data-describe-option")));
    check([lead.id, or1.id, or2.id].every((id) => offered.includes(id)), "each game it offered, on screen", offered);
    // The blank placeholder is a lone faint square; a game's own pictogram draws more.
    const blanks = await page.locator("[data-describe-option] svg").evaluateAll((els) => els.filter((s) => s.children.length === 1 && s.firstElementChild.tagName === "rect" && s.firstElementChild.getAttribute("opacity") === ".3").length);
    check(blanks === 0, "every game drawn with its own picture, none blank", `${blanks} blank`);
    const chosenNow = await page.locator("[data-describe-option][data-chosen]").getAttribute("data-describe-option").catch(() => null);
    check(chosenNow === lead.id, "the closest chosen", chosenNow);
    // Start names it (its own name in the sport's words, shown in capitals).
    const has = (text, name) => text.toLowerCase().includes(name.toLowerCase());
    check(has(await startText(), lead.name), "Start names it", await startText());
    const { rows: asks } = await pool.query("SELECT result FROM game_word_asks WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1", [me0[0].id]);
    check(asks[0] && asks[0].result && asks[0].result.request === "small", "the stored ask says the small ask made it", asks[0] && asks[0].result && asks[0].result.request);

    // A sure answer: its game's own screen.
    await ask(sure.plain, sureAnswer);
    await page.screenshot({ path: path.join(out, `${WIDTH}-sports-sure.png`) });
    const kind2 = await page.locator("[data-gallery-describe]").first().getAttribute("data-gallery-describe");
    check(kind2 === "result", "a sure answer shows its game", kind2);
    check(has(await startText(), sure.name), "Start names it, its own name, not its type's", await startText());
    void pg;
  } finally {
    if (browser) await browser.close().catch(() => {});
    await bot.close();
    if (world && !KEEP) await live.down(pool, world);
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL PASS");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
