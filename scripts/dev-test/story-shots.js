// Dev-only: "What happens next?" looked at, every state of it, on a phone (docs/PLAN-story-games.md; src/new/show/story/page.tsx): the cards before you watch, the five listed, "Did we see it?" with
// nothing in, ChatGPT's sheet before and while it's out, what came home with some still open, one tapped into, the couch asked, Rose being asked on Tonight, and all of them in.
//
//   BASE=http://localhost:3152 node scripts/dev-test/story-shots.js <out dir> [--part=page,book,doors] [--season=<an existing season's id, for real pictures>] [--only=card,list] [--width=412] [--keep]
//
//   page    the page itself, in each state (above)
//   book    a second game, out of the book: the label on its page, on the Games tab, where it's joined, on its link signed out, on its settings, and in Start a game
//   doors   everything that leads to the page or on from it: the episode's own reveal with nothing in, How Episode 1 went, Home's one thing to do, and somebody on the couch who isn't in it
//   night   a game of one episode: Ada's reveal with nothing in, on to the answers; what says it's still waiting; all of them in, Rose's reveal, who won and where that's said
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
const PARTS = opt("part", "page").split(",");
const SPEC = { spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };
// The page pushed over a game's own, which has the same episode in it: only what's on top is tapped.
const TOP = ".nd-fixed-x[role=dialog]:not([aria-hidden=true]) ";
// [asked, who it's about: a place in the cast, small]
const FIVE = {
  1: [["Does {} get a letter?", 0], ["Does {} lose their temper?", 1], ["Does somebody get hurt?", null], ["Does {} drop something?", 2, true], ["Does {} eat something?", 3, true]],
  2: [["Does {} make a friend?", 0], ["Does {} tell somebody off?", 1], ["Does it end on a cliffhanger?", null], ["Does {} hit their head?", 2, true], ["Does {} laugh out loud?", 3, true]],
};

/** What anybody's phone says went wrong. */
const heard = (page) => page.on("console", (m) => m.type() === "error" && !/favicon|Download the React DevTools|net::ERR/.test(m.text()) && console.log("console:", m.text().slice(0, 300)));
const open_ = async (h, who, o = {}) => {
  const p = await open({ ...(who ? { user: fixture.username(who), pass: fixture.PASSWORD } : {}), width: WIDTH, height: 860, ...o });
  h.phones.push(p);
  heard(p.page);
  return p.page;
};

/** Everything that leads to the page, or on from it. */
async function doors(h) {
  const { fx, page, shot, at, answer, see, one, L } = h;
  const B = process.env.BASE;
  // Home, with the five to answer.
  await page.goto(`${B}/home?show=${fx.seasonId}`, { waitUntil: "domcontentloaded" });
  await shot(page, "home", { wait: 6000 });
  await page.goto(`${B}/show/${fx.seasonId}/tonight?moves=ask&game=${L}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-story-top]:not([data-story-top=loading])", { timeout: 60000 }).catch(() => console.log("Home's one thing to do doesn't open it"));
  await shot(page, "from-home", { wait: 1500 });
  await answer("ada", [1, 0, 1, 0, 1], 1, one);
  await answer("rose", [1, 0, 0, 0, 1], 1, one);
  // The episode's own reveal, with nobody's word on it yet.
  await reveal(h, page, "reveal");
  await page.goto(`${B}/show/${fx.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
  await shot(page, "tonight-after", { wait: 5500, full: true });
  for (const w of ["rose", "mo"]) await see(w, 1);
  // How Episode 1 went, from the Games tab.
  await page.goto(`${B}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
  await shot(page, "tab", { wait: 5000, full: true });
  await page.getByText(/^How .* went$/).first().click().catch(() => console.log("no How it went"));
  await shot(page, "went", { wait: 2000 });
  // Somebody on the couch who isn't in it.
  await h.q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [fx.couchId, fx.users.lee]);
  await h.q("UPDATE show_follows SET seen_through = 1 WHERE user_id = $1 AND season_id = $2", [fx.users.lee, fx.seasonId]);
  const lee = await open_(h, "lee");
  await lee.goto(`${B}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded" });
  await shot(lee, "watcher-game", { wait: 6000 });
  await lee.goto(at(1), { waitUntil: "domcontentloaded" });
  await shot(lee, "watcher-page", { wait: 4000 });
}

/** Episode 1's reveal, a slide a picture, to its end: then its yellow button where it gets the answers, else back. */
async function reveal(h, page, name) {
  const { fx, shot } = h;
  await page.goto(`${process.env.BASE}/show/${fx.seasonId}/tonight?page=reveal&ep=1&watched=1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-stage]", { timeout: 60000 }).catch(() => console.log("no reveal"));
  await page.waitForTimeout(1500);
  for (let k = 1; k <= 8; k++) {
    await shot(page, `${name}-${k}`, { wait: 2000 });
    const back = page.locator("[data-reveal-back]");
    if (await back.count()) {
      const get = page.locator("[data-reveal-get]");
      const on = (await get.count()) > 0;
      await (on ? get : back).first().click();
      await shot(page, `${name}-after`, { wait: 3000 });
      if (!on) await shot(page, `${name}-tonight`, { wait: 2500, full: true });
      return on;
    }
    const stage = await page.locator("[data-stage]").first().boundingBox().catch(() => null);
    if (!stage) return false;
    await page.mouse.click(stage.x + stage.width * 0.7, stage.y + 8);
  }
  return false;
}

/** One episode's game, to its end. */
async function night(h) {
  const { fx, q, as, page, shot, S, one } = h;
  const B = process.env.BASE;
  await q("DELETE FROM leagues WHERE id = $1", [h.L]);
  const made = await as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: { ...SPEC, span: { from: 1, to: 1 } }, name: "What happens next?", tell: false });
  const L = made.body.leagueId;
  if (!L) throw new Error(`no one-night game: ${JSON.stringify(made)}`);
  await as.rose.call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
  const answer = (w, says) => as[w].call("POST", `${S}/answers?league=${L}`, { episode: 1, answers: { see: Object.fromEntries(says.map((v, i) => [one[i], v ? "yes" : "no"])) } });
  await answer("ada", [1, 0, 1, 0, 1]);
  await answer("rose", [1, 1, 0, 0, 0]);
  await page.context().route(/chatgpt\.com/, (r) => r.fulfill({ status: 200, body: "stood in for" }));
  if (!(await reveal(h, page, "night"))) console.log("the reveal's end doesn't get the answers");
  const homeSays = async (name) => {
    const r = await as.ada.call("GET", "/api/me/home");
    const s = (r.body.shows ?? []).find((x) => x.seasonId === fx.seasonId);
    const hub = await as.ada.call("GET", `/api/couches/${fx.couchId}/hub`);
    const g = JSON.stringify(hub.body).match(/"fact":"[^"]*"/g);
    console.log(name, "home:", JSON.stringify({ seen: s?.seenThrough, aired: s?.latestAired }), "hub", hub.status, g?.slice(0, 4));
  };
  const around = async (p, name) => {
    await homeSays(name);
    for (const [to, at] of [["tonight", `/show/${fx.seasonId}/tonight`], ["tab", `/show/${fx.seasonId}/games`], ["game", `/show/${fx.seasonId}/game/${L}`], ["home", `/home?show=${fx.seasonId}`]]) {
      await p.goto(`${B}${at}`, { waitUntil: "domcontentloaded" });
      // (Home shows what the phone kept, then what's new: long enough here for a development server's first answer.)
      await shot(p, `${name}-${to}`, { wait: to === "home" ? 14000 : 5500, full: to !== "home" });
    }
  };
  await around(page, "waits");
  await q("UPDATE story_questions SET answer = CASE position WHEN 1 THEN 'yes' WHEN 2 THEN 'no' WHEN 3 THEN 'yes' ELSE 'no' END, settled_by = 'gpt', settled_at = now() WHERE season_id = $1 AND episode_number = 1 AND NOT book", [fx.seasonId]);
  const rose = await open_(h, "rose");
  await reveal(h, rose, "in");
  await around(page, "over");
}

/** A game that asks out of the book, wherever it's named. */
async function book(h) {
  const { fx, q, as, page, shot, S, who } = h;
  const B = process.env.BASE;
  const asked = [["Does {} find out who sent it?", 0], ["Does {} tell him the truth?", 1], ["Do we see where it’s hidden?", null], ["Does {} get caught?", 2, true], ["Does {} give something away?", 3, true]];
  for (const ep of [1, 2])
    for (const [i, [t, c, small]] of asked.entries())
      await q("INSERT INTO story_questions (season_id, episode_number, position, question, who, small, source, book) VALUES ($1, $2, $3, $4, $5, $6, 'bot', true)", [fx.seasonId, ep, i + 1, c === null ? t : t.replace("{}", h.called(who[c])), c === null ? null : who[c].name, !!small]);
  const made = await as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: { ...SPEC, ask: SPEC.ask.map((x) => ({ ...x, book: true })) }, name: "By the book", tell: false });
  const L = made.body.leagueId;
  if (!L) throw new Error(`no book game: ${JSON.stringify(made)}`);
  await as.rose.call("POST", `/api/couches/${fx.couchId}/games/${L}`, { action: "join", start: 1 });
  await page.goto(`${B}/show/${fx.seasonId}/game/${L}?page=story&season=${fx.seasonId}&game=${L}&ep=1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-story-top]:not([data-story-top=loading])", { timeout: 60000 });
  await shot(page, "book-card", { wait: 1500 });
  await page.goto(`${B}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
  await shot(page, "book-tab", { wait: 5000 });
  await page.goto(`${B}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded" });
  await shot(page, "book-page", { wait: 5000 });
  await page.goto(`${B}/show/${fx.seasonId}/game/${L}?page=game-settings&game=${L}&from=game`, { waitUntil: "domcontentloaded" });
  await shot(page, "book-settings", { wait: 6000 });
  // Mo, who could come in: the Games tab, the sheet, its page.
  const mo = await open_(h, "mo");
  await mo.goto(`${B}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
  await shot(mo, "book-to-join", { wait: 5000 });
  await mo.locator(`[data-on="${L}"] [data-join-button]`).first().click().catch(() => console.log("no Join on the Games tab"));
  await shot(mo, "book-sheet", { wait: 2500 });
  await mo.goto(`${B}/show/${fx.seasonId}/game/${L}`, { waitUntil: "domcontentloaded" });
  await shot(mo, "book-join-page", { wait: 5000 });
  // Its own link, signed out.
  const link = await as.ada.call("GET", `/api/couches/${fx.couchId}/games/${L}/invite`);
  const out = await open_(h, null);
  await out.goto(`${B}/join/${link.body.code}`, { waitUntil: "domcontentloaded" });
  await shot(out, "book-link", { wait: 5000 });
  await out.mouse.wheel(0, 500);
  await shot(out, "book-link-low", { wait: 700 });
  // Start a game: the kind, with the book as one of its extras.
  await page.goto(`${B}/show/${fx.seasonId}/games`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: /Start a game/ }).first().click();
  await page.waitForTimeout(3500);
  await page.locator('[data-kind="see"]').first().click().catch(() => console.log("no tile of it"));
  await shot(page, "book-start", { wait: 2500 });
  await page.locator('[data-extra="book"]').first().click().catch(() => console.log("no book among its extras"));
  await shot(page, "book-start-on", { wait: 1500 });
}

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
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: !!o.full });
    console.log("shot", name);
  };
  const phones = [];
  // (Whether the show's from a book is its listing's to say; here it is, for the run.)
  const [was] = PARTS.includes("book") ? await q("SELECT s.id, s.from_book FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [fx.seasonId]) : [];
  if (was) await q("UPDATE shows SET from_book = true WHERE id = $1", [was.id]);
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
    heard(page);
    const go = async (ep) => {
      await page.goto(at(ep), { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-story-top]:not([data-story-top=loading])", { timeout: 60000 });
      await page.waitForTimeout(1200);
    };
    const has = { fx, q, as, page, phones, shot, go, at, answer, see, one, ids, L, S, who, called, cast };
    if (PARTS.includes("book")) await book(has);
    if (PARTS.includes("doors")) await doors(has);
    if (PARTS.includes("night")) await night(has);
    if (!PARTS.includes("page")) return;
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
    if (was) await q("UPDATE shows SET from_book = $2 WHERE id = $1", [was.id, was.from_book]);
    if (!process.argv.includes("--keep")) {
      if (season) await q("DELETE FROM story_questions WHERE season_id = $1", [season]);
      await fixture.down(pool).catch((e) => console.error("down:", e.message));
    }
    await pool.end();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
