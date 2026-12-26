// Dev-only: "Will we see it?" looked at, every state of it, on a phone (docs/PLAN-story-games.md; src/new/show/story/page.tsx): the cards before you watch, the five listed, "Did we see it?" with
// nothing in, ChatGPT's sheet before and while it's out, what came home with some still open, one tapped into, the couch asked, Rose being asked on Tonight, and all of them in.
//
//   BASE=http://localhost:3152 node scripts/dev-test/story-shots.js <out dir> [--season=<an existing season's id, for real pictures>] [--only=card,list] [--width=412] [--keep]
//
// Needs the dev server on BASE running this checkout with no bot, and the same database on this PC. story-fixture.js's couch and people; with --season they're put on that season, and what's asked
// of its Episode 1 and 2 is this file's (whoever's in its cast is named). Cleans up after itself: with --season, only what it added.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./story-fixture");

const opt = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = process.argv[2];
const WIDTH = Number(opt("width", 412));
const only = opt("only")?.split(",") ?? null;
const SPEC = { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "Will we see it?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };
// The page pushed over a game's own, which has the same episode in it: only what's on top is tapped.
const TOP = ".nd-fixed-x[role=dialog]:not([aria-hidden=true]) ";
// [asked, who it's about: a place in the cast, small]
const FIVE = {
  1: [["Does {} get a letter?", 0], ["Does {} lose their temper?", 1], ["Does somebody get hurt?", null], ["Does {} drop something?", 2, true], ["Does {} eat something?", 3, true]],
  2: [["Does {} make a friend?", 0], ["Does {} tell somebody off?", 1], ["Does it end on a cliffhanger?", null], ["Does {} hit their head?", 2, true], ["Does {} laugh out loud?", 3, true]],
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const season = opt("season");
  const fx = await fixture.up(pool, season ? { season } : {});
  const S = `/api/seasons/${fx.seasonId}`;
  const shot = async (page, name, o = {}) => {
    await page.waitForTimeout(o.wait ?? 700);
    if (only && !only.includes(name)) return;
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
    console.log("shot", name);
  };
  const phones = [];
  try {
    const as = Object.fromEntries(await Promise.all(fixture.PEOPLE.map(async (who) => [who, await api({ user: fixture.username(who), pass: fixture.PASSWORD })])));
    const cast = await q("SELECT name, goes_by FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [fx.seasonId]);
    // The ones with something to look at first: Harry, Snape and the like, wherever the credits put them.
    const lead = season ? ["Harry", "Snape", "Neville", "Hagrid", "Ron"].flatMap((n) => cast.filter((c) => c.name.includes(n))).slice(0, 4) : [];
    const who = [...lead, ...cast.filter((c) => !lead.includes(c))];
    const called = (c) => c.goes_by || (season ? c.name.split(" ").at(-1) : c.name.replace(/^Dr\. .*?"(.*?)".*$/, "$1").split(" ")[0]);
    await q("DELETE FROM story_questions WHERE season_id = $1", [fx.seasonId]);
    for (const [ep, five] of Object.entries(FIVE))
      for (const [i, [t, c, small]] of five.entries())
        await q("INSERT INTO story_questions (season_id, episode_number, position, question, who, small, source) VALUES ($1, $2, $3, $4, $5, $6, 'bot')", [fx.seasonId, Number(ep), i + 1, c === null ? t : t.replace("{}", season && c === 0 ? "Harry" : called(who[c])), c === null ? null : who[c].name, !!small]);
    const made = await as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: SPEC, name: "What’ll happen?", tell: false });
    const L = made.body.leagueId;
    if (!L) throw new Error(`no game: ${JSON.stringify(made)}`);
    for (const w of ["rose", "mo"]) await as[w].call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
    const ids = async (ep) => (await q("SELECT id FROM story_questions WHERE season_id = $1 AND episode_number = $2 AND league_id IS NULL AND dropped_at IS NULL ORDER BY position", [fx.seasonId, ep])).map((r) => r.id);
    const one = await ids(1);
    const answer = (w, says, ep, list) => as[w].call("POST", `${S}/answers?league=${L}`, { episode: ep, answers: { see: Object.fromEntries(says.map((v, i) => [list[i], v ? "yes" : "no"])) } });
    const see = (w, ep) => as[w].call("POST", `${S}/reveal`, { episode: ep, couch: fx.couchId });
    const at = (ep) => `${process.env.BASE}/show/${fx.seasonId}/game/${L}?page=story&season=${fx.seasonId}&game=${L}&ep=${ep}`;

    const o = await open({ user: fixture.username("ada"), pass: fixture.PASSWORD, width: WIDTH, height: 860 });
    phones.push(o);
    const page = o.page;
    page.on("console", (m) => m.type() === "error" && !/favicon|Download the React DevTools|net::ERR/.test(m.text()) && console.log("console:", m.text().slice(0, 300)));
    const go = async (ep) => {
      await page.goto(at(ep), { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-story-top]:not([data-story-top=loading])", { timeout: 60000 });
      await page.waitForTimeout(1200);
    };
    // ---------- before ----------
    await go(1);
    await shot(page, "card");
    await answer("rose", [1, 0, 0, 0, 1], 1, one);
    await go(1);
    await page.click("[data-story-card] [data-say=yes]");
    await page.waitForTimeout(700);
    await shot(page, "card-two");
    for (const v of ["yes", "no", "yes", "no"]) {
      await page.click(`[data-story-card] [data-say=${v}]`);
      await page.waitForTimeout(500);
    }
    await shot(page, "list", { wait: 1200 });
    await answer("mo", [0, 1, 1, 1, 0], 1, one);

    // ---------- after ----------
    for (const w of ["ada", "rose", "mo"]) await see(w, 1);
    await q("UPDATE season_episodes SET title = COALESCE(title, 'The First Day') WHERE season_id = $1 AND number = 1", [fx.seasonId]);
    await go(1);
    await shot(page, "none");
    const popup = page.context().waitForEvent("page").catch(() => null);
    await page.click(`${TOP}[data-story-get]`);
    await shot(page, "sheet", { wait: 900 });
    // ChatGPT itself is never opened from a check.
    await page.context().route(/chatgpt\.com/, (r) => r.fulfill({ status: 200, body: "stood in for" }));
    await page.click("[data-get=open]");
    (await popup)?.close().catch(() => {});
    await page.bringToFront();
    await shot(page, "sheet-out", { wait: 1500 });
    const [ask] = await q("SELECT run, book FROM ai_asks WHERE season_id = $1 AND kind = 'story' ORDER BY created_at DESC LIMIT 1", [fx.seasonId]);
    const letters = ["y", "n", "n", "u", "u"];
    const found = ask.book.anchors.find((a) => a.who !== null).code;
    await fetch(`${process.env.BASE}/r?r=${ask.run}-${found}&a=${ask.book.questions.map((x, i) => `${x.code}${letters[i]}`).join(",")}`, { redirect: "manual" });
    await page.waitForSelector(`${TOP}[data-story-scores]`, { timeout: 30000 });
    await shot(page, "open", { wait: 1200 });
    await page.click(`${TOP}[data-story-one="${one[3]}"]`);
    await shot(page, "tapped", { wait: 900 });
    await page.click("[data-story-couch-one]");
    await shot(page, "couch", { wait: 900 });
    await page.click("[data-story-card] [data-say=yes]");
    await page.waitForSelector("[data-story-outcome]");
    await shot(page, "couch-said", { wait: 900 });
    await page.click("[data-story-next]");
    await shot(page, "asked", { wait: 900 });

    // ---------- Rose's phone ----------
    const r = await open({ user: fixture.username("rose"), pass: fixture.PASSWORD, width: WIDTH, height: 860 });
    phones.push(r);
    {
      await r.page.goto(`${process.env.BASE}/show/${fx.seasonId}`, { waitUntil: "domcontentloaded" });
      await r.page.waitForSelector("[data-story-asked]", { timeout: 20000 }).catch(() => console.log("nothing's asked on Rose's Tonight"));
      await shot(r.page, "tonight-asked", { wait: 2500 });
      if (!only || only.includes("tonight-told")) {
        await r.page.click("[data-story-asked] [data-say=unsure]");
        await r.page.waitForSelector("[data-story-asked-told]");
        await shot(r.page, "tonight-told", { wait: 900 });
      }
      await r.page.goto(at(1), { waitUntil: "domcontentloaded" });
      await r.page.waitForSelector(`${TOP}[data-story-rows]`, { timeout: 30000 });
      await r.page.click(`${TOP}[data-story-one="${one[3]}"]`);
      await r.page.waitForTimeout(700);
      await r.page.click("[data-story-couch-one]");
      await r.page.waitForTimeout(500);
      await r.page.click("[data-story-card] [data-say=yes]");
      await r.page.waitForSelector("[data-story-outcome]");
      await shot(r.page, "settled", { wait: 900 });
    }
    // ---------- all in ----------
    await q("UPDATE story_questions SET answer = CASE position WHEN 1 THEN 'yes' WHEN 5 THEN 'yes' ELSE 'no' END, why = CASE position WHEN 1 THEN 'By owl, more than once' WHEN 5 THEN 'Cake, on the hut floor' END, settled_by = 'gpt' WHERE id = ANY($1::uuid[]) AND answer IS NULL", [one]);
    await go(1);
    await shot(page, "done");
    await page.goto(`${process.env.BASE}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
    await shot(page, "games-tab", { wait: 5000 });
    await page.goto(`${process.env.BASE}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded" });
    await shot(page, "game-page", { wait: 5000 });
    for (const [tab, name] of [["answers", "game-answers"], ["standings", "game-standings"]]) {
      await page.click(`[data-league-tab-button=${tab}]`).catch(() => console.log("no tab", tab));
      await shot(page, name, { wait: 1800 });
    }
    await page.goto(`${process.env.BASE}/show/${fx.seasonId}`, { waitUntil: "domcontentloaded" });
    await shot(page, "tonight", { wait: 5000 });
  } finally {
    for (const p of phones) await p.close().catch(() => {});
    if (!process.argv.includes("--keep")) {
      if (season) await q("DELETE FROM story_questions WHERE season_id = $1", [season]);
      await fixture.down(pool).catch((e) => console.error("down:", e.message));
    }
    await pool.end();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
