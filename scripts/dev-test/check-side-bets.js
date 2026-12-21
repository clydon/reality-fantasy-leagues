// Dev-only check that side bets are dropped and their history kept (BACKLOG 607; the user, 2026-12-20: "yes, drop side bets in lane 5"),
// on game-types-world.js's W1 (Lineup League) brought up with --bets: two side bets settled on Ep 4 (alex and riley right on the
// first, worth 2; nobody on the second) and one posted on the next episode with alex's call. Against the dev server, as alex:
//   - posting a side bet and calling one are refused (410), through the routes a client would use;
//   - the engine still counts what Ep 4's bets paid: alex's and riley's bonus is 2, jordan's 0, and the game's table says the same;
//   - the game page has no Side bets row and no way to post or call one; its Scores tab, stepped back to Ep 4, says "Side bets +2"
//     under alex's row and riley's, and nothing under jordan's;
//   - Your moves and the strip offer no side bet to call (the next episode's open bet is no move).
// Frames to --out (default .ui-atlas/stories/game-types/l5-607-after/mid-alex/): page-W1.png (the page's first view and whole),
// scores-ep4.png. Fails on the code before BACKLOG 607 (the row, the 200s, no "Side bets +2"); passes after.
//
//   node scripts/dev-test/game-types-world.js up --state=mid --bets
//   BASE=http://localhost:3027 node scripts/dev-test/check-side-bets.js [--out=<dir>]
//   node scripts/dev-test/game-types-world.js down
//
// Reads and refused writes only (no move is made); zt people only; one check at a time on the zt_nd couch. Prints PASS/FAIL, then ALL
// PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const K = require("./check-kit");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-side-bets runs against a local database only");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));
const OUT = arg("out", path.join(".ui-atlas", "stories", "game-types", "l5-607-after", "mid-alex"));
const PASS = "zt-pass-12345";

(async () => {
  const out = K.checker();
  const pool = new Pool({ connectionString: DB });
  const W1 = WORLD.leagues.W1;
  try {
    const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [W1]);
    const state = S.migrateLeagueState(rows[0].state);
    const seat = (n) => state.players.find((p) => p.name.toLowerCase().startsWith(n)).id;
    if (!(state.episodes.find((e) => e.number === 4).bets || []).some((b) => b.id === "zt_bet_idol")) throw new Error("W1 has no side bets: bring the world up with --bets");
    const next = state.episodes.find((e) => (e.bets || []).some((b) => b.id === "zt_bet_next"));

    // The routes: nothing posted, nothing called.
    const alex = await api({ user: "zt_nd_alex", pass: PASS });
    const post = await alex.call("POST", `/api/leagues/${W1}/episodes/upcoming/bets`, { label: "Will it rain?", points: 1 });
    out.check(post.status === 410, "posting a side bet is refused (410)", `${post.status} ${JSON.stringify(post.body)}`);
    const callIt = next ? await alex.call("POST", `/api/leagues/${W1}/episodes/${next.id}/bets/zt_bet_next/predictions`, { playerId: seat("alex"), guess: "Yes" }) : { status: 0 };
    out.check(callIt.status === 410, "calling a side bet is refused (410)", `${callIt.status} ${JSON.stringify(callIt.body)}`);
    const after = S.migrateLeagueState((await pool.query("SELECT state FROM leagues WHERE id = $1", [W1])).rows[0].state);
    const count = (s) => s.episodes.reduce((n, e) => n + (e.bets || []).length, 0);
    out.check(count(after) === count(state), "nothing was written: the bets as they were", `${count(state)} then ${count(after)}`);

    // The engine still counts Ep 4's bets (new-fixture's own on Ep 2 beside them): the table's bonus with them, less without them.
    const bonusOf = (s) => Object.fromEntries(S.computeScores(s).map((r) => [r.playerId, r.bonus]));
    const without = structuredClone(after);
    without.episodes.find((e) => e.number === 4).bets = [];
    const [w, wo] = [bonusOf(after), bonusOf(without)];
    const four = (n) => w[seat(n)] - wo[seat(n)];
    out.check(four("alex") === 2 && four("riley") === 2 && four("jordan") === 0, "Ep 4's side bets still count: alex +2, riley +2, jordan 0", JSON.stringify({ with: w, without: wo }));

    // The page: no row; Scores at Ep 4 says each row's side bets.
    fs.mkdirSync(OUT, { recursive: true });
    const { page, close, errors } = await open({ user: "zt_nd_alex", pass: PASS, width: 390, height: 844 });
    try {
      const url = `/show/${WORLD.seasonId}/game/${W1}`;
      await page.goto(BASE + url, { waitUntil: "load" });
      await page.waitForSelector("[data-league-tab-button]", { timeout: 20000 });
      await page.waitForTimeout(1500);
      out.check((await page.locator("[data-side-bets-row]").count()) === 0, "the game page has no Side bets row");
      out.check((await page.getByText(/Post a side bet|Side bets/).count()) === 0, "nothing on the page's first tab offers or names side bets");
      await page.screenshot({ path: path.join(OUT, "page-W1.png") });
      await page.screenshot({ path: path.join(OUT, "page-W1-whole.png"), fullPage: true });

      await page.locator('[data-league-tab-button="scores"]').first().click();
      await page.waitForSelector("[data-ep-prev]", { timeout: 10000 });
      for (let i = 0; i < 10; i++) {
        const head = await page.locator("[data-results]").first().innerText();
        if (/\bEp 4\b/.test(head)) break;
        await page.locator("[data-ep-prev]").first().click();
        await page.waitForTimeout(400);
      }
      await page.waitForTimeout(800);
      const said = await page.locator("[data-box-bets]").evaluateAll((els) => els.map((el) => [el.closest("[data-box-row]")?.getAttribute("data-box-row"), el.getAttribute("data-box-bets"), el.textContent.trim()]));
      out.check(said.some(([row, n, t]) => row === "you" && n === "2" && t === "Side bets +2"), "Scores at Ep 4: \"Side bets +2\" under your row", JSON.stringify(said));
      out.check(said.some(([row, n]) => row === "Riley" && n === "2"), "and under Riley's", JSON.stringify(said));
      out.check(!said.some(([row]) => row === "Jordan"), "and nothing under Jordan's (nothing paid)", JSON.stringify(said));
      const box = page.locator("[data-results]").first();
      await box.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.evaluate(() => scrollBy(0, -80));
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, "scores-ep4.png") });
      out.check(!errors.length, "no page errors", errors.join(" | "));
    } finally {
      await close();
    }

    // Your moves: the next episode's open bet is no move (the strip and the sheet read the same items).
    const home = await alex.call("GET", "/api/me/home");
    const moves = JSON.stringify(home.body?.moves ?? home.body ?? "");
    out.check(home.status === 200 && !/"kind":"prediction"/.test(moves), "no side bet to call among alex's moves", `${home.status}`);
  } finally {
    await pool.end();
  }
  const n = out.failures();
  console.log(n ? `${n} FAILED` : "ALL PASS");
  process.exit(n ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
