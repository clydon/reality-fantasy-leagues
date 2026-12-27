// "What happens next?" shot as one person walks it at 412 x 760 (docs/PLAN-story-games.md, "On every show"): the show's Games tab with nothing going, the next episode's five with nothing picked and
// then with that person's own guesses, the wall of faces, and the episode before's as it came out, on its page, on the Games tab and on Tonight.
//
//   BASE=http://localhost:<port> node scripts/dev-test/story-predict-shots.js --db=<a local copy> --who=<username> --show=<season id> --at=<the last episode they've seen> --out=<folder outside the repo> [--name=<what each picture starts with>] [--w=412 --h=760]
//   ... --book                     the game takes the book too (the show counts as from one while it runs)
//   ... --hang --out=<folder>      the same page on ZT Isle, a made-up show (story-fixture.js --contest, taken down after), whose Episode 4 ends with four people up for the vote
//
// The app on BASE reads the same copy. It holds real people's data, so the pictures stay out of the repo. The person's marks on the show and any game of theirs there are put aside while it runs and put
// back after; the game it makes is deleted, with whoever of the couch it seats. Nothing past --at is ever opened. EVERY GUESS IN A PICTURE IS THIS SCRIPT'S, not the person's: a caption says so.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./story-fixture");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const HANG = process.argv.includes("--hang");
const OUT = path.resolve(arg("out", ".ui-atlas/stories/predictions"));
const NAME = arg("name", HANG ? "hang" : "show");
const BOOK = process.argv.includes("--book");
const SPEC = (from) => ({ spec: 1, span: { from, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1, ...(BOOK ? { book: true } : {}) }] });
const ANIMALS = ["bear", "beaver", "bison", "boar", "cat", "chick", "chicken", "cow", "dog", "fox"];

(async () => {
  const url = Object.assign(new URL(process.env.AUTH_DATABASE_URL), arg("db") ? { pathname: `/${arg("db")}` } : {});
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("a copy on this PC only");
  const db = new Pool({ connectionString: url.toString(), max: 2 });
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  fs.mkdirSync(OUT, { recursive: true });
  const fx = HANG ? await fixture.up(db, { contest: true, aired: 4 }) : null;
  const [SHOW, AT] = HANG ? [fx.seasonId, 4] : [arg("show"), Number(arg("at"))];
  if (HANG) {
    await q("UPDATE season_episodes SET summary = $2, headline = 'Four up for the vote' WHERE season_id = $1 AND number = 4", [SHOW, "Tarn lost, and Lou played an idol nobody had voted against. Bea was voted out. The episode ended on a cliffhanger with Rose, Kim, Dev and Mo all up for elimination."]);
    // (Animals: a face that's plainly nobody's.)
    for (const [i, x] of (await q("SELECT id FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [SHOW])).entries()) if (fs.existsSync(`public/art/faces/animals-v1/${ANIMALS[i]}.svg`)) await q("UPDATE season_cast SET photo_url = $2 WHERE id = $1", [x.id, `/art/faces/animals-v1/${ANIMALS[i]}.svg`]);
  }
  const [me] = HANG ? [{ id: fx.users.ada, couch: fx.couchId }] : await q(`SELECT u.id, m.couch_id AS couch FROM "user" u JOIN couch_members m ON m.user_id = u.id JOIN couches c ON c.id = m.couch_id WHERE u.username = $1 ORDER BY (m.role = 'owner') DESC LIMIT 1`, [arg("who")]);
  const crew = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1", [me.couch]);
  const follows = await q("SELECT user_id, seen_through, keep_up, following FROM show_follows WHERE season_id = $1", [SHOW]);
  const aside = await q("UPDATE leagues l SET deleted_at = now() FROM shows s, show_seasons ss WHERE ss.id = $1 AND s.id = ss.show_id AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text AND l.deleted_at IS NULL RETURNING l.id", [SHOW]);
  const kept = await q("UPDATE story_questions SET dropped_at = now() WHERE season_id = $1 AND dropped_at IS NULL RETURNING id", [SHOW]);
  // (Whether the show's from a book is its listing's to say; here it is, for the run.)
  const [was] = BOOK ? await q("SELECT s.id, s.from_book FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [SHOW]) : [];
  if (was) await q("UPDATE shows SET from_book = true WHERE id = $1", [was.id]);
  const tokens = [];
  const cookie = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    tokens.push(token);
    return encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  };
  const call = async (c, method, to, body) => {
    const r = await fetch(BASE + to, { method, headers: { cookie: `better-auth.session_token=${c}`, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status >= 400) console.log(`${method} ${to.replace(/[0-9a-f-]{36}/g, "…")}: ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
    return j;
  };
  const mark = (id, n) => q("INSERT INTO show_follows (user_id, season_id, seen_through, keep_up) VALUES ($1, $2, $3, 'off') ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true", [id, SHOW, n]);
  let game = null;
  let b = null;
  try {
    const mine = await cookie(me.id);
    b = await open({ width: Number(arg("w", "412")), height: Number(arg("h", "760")) });
    const p = b.page;
    p.setDefaultTimeout(30000);
    await p.context().addCookies([{ name: "better-auth.session_token", value: mine, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
    const go = async (to, wait = 1200) => {
      await p.goto(BASE + to, { waitUntil: "load", timeout: 120000 });
      await b.quiet(800, 30000);
      await p.waitForTimeout(wait);
    };
    const shot = async (name) => {
      await p.screenshot({ path: path.join(OUT, `${NAME}-${name}.png`) });
      console.log(name, await p.evaluate(() => (document.documentElement.scrollWidth > innerWidth ? `WIDER by ${document.documentElement.scrollWidth - innerWidth}` : "")));
    };
    // (The pushed page is what scrolls, not the window.)
    const down = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].at(-1)?.scrollIntoView({ block: "end" }), sel).then(() => p.waitForTimeout(600));
    const tab = `/show/${SHOW}/games`;
    // (A development server makes a page the first time it's asked for: waited for by what's on it.)
    const there = (sel) => p.locator(sel).first().waitFor({ timeout: 90000 }).catch(() => console.log(`never saw ${sel}`));
    for (const c of crew) await mark(c.id, AT);
    if (!HANG) {
      await go(tab);
      await there("[data-play-lead]");
      await p.waitForTimeout(2500);
      await shot("1-games-tab");
    }
    // The game, begun an episode back, so the last one they've seen is one they said something about.
    for (const c of crew) await mark(c.id, AT - 1);
    const made = await call(mine, "POST", `/api/seasons/${SHOW}/start?couch=${me.couch}`, { spec: SPEC(AT), name: "What happens next?", tell: false });
    game = made.leagueId;
    if (!game) throw new Error("no game");
    const seats = [mine];
    for (const c of crew.filter((x) => x.id !== me.id)) {
      const theirs = await cookie(c.id);
      await call(theirs, "POST", `/api/couches/${me.couch}/games/${game}`, { action: "join", start: AT });
      seats.push(theirs);
    }
    const five = (await call(mine, "GET", `/api/seasons/${SHOW}/story?league=${game}&episode=${AT}`)).items ?? [];
    for (const [i, c] of seats.entries()) await call(c, "POST", `/api/seasons/${SHOW}/answers?league=${game}`, { episode: AT, answers: { see: Object.fromEntries(five.map((x, j) => [x.id, x.choices[(i * 5 + j * 3 + 1) % x.choices.length].key])) } });
    await go(`/show/${SHOW}?at=tonight`);
    for (const c of seats) await call(c, "POST", `/api/seasons/${SHOW}/reveal`, { episode: AT, couch: me.couch });
    const at = (n) => `${tab}?page=story&season=${SHOW}&game=${game}&ep=${n}`;

    // ---------- the next one's: nothing picked ----------
    await go(at(AT + 1));
    await there("[data-story-card]");
    await p.waitForTimeout(1200);
    await shot("2-the-first");
    await p.locator("[data-story-close]").click();
    await there("[data-story-list]");
    await p.waitForTimeout(800);
    await shot("3-the-five");
    await down("[data-story-list] li");
    await shot("4-the-five-below");
    // The wall, full screen: on by the ones before it.
    await go(at(AT + 1));
    await there("[data-story-card]");
    /** Picks without a pattern, the same every time. */
    let k = 3;
    let wall = false;
    const pick = async () => {
      const says = p.locator("[data-story-card] [data-say]");
      const n = await says.count();
      await says.nth((k = (k * 7 + 3) % 11) % n).click();
    };
    for (let i = 0; i < 5 && (await p.locator("[data-story-card]").count()); i++) {
      if (await p.locator("[data-story-card] [data-face-wall]").count()) {
        await p.waitForTimeout(700);
        if (!wall) await shot("5-the-wall");
        wall = true;
      }
      await pick();
      await p.waitForTimeout(900);
    }
    await there("[data-story-done]");
    await p.evaluate(() => document.querySelector("[data-story-top]")?.scrollIntoView());
    await p.waitForTimeout(900);
    await shot("6-your-guesses");
    await down("[data-story-list] li");
    await shot("7-your-guesses-below");
    // ---------- the one they've seen ----------
    await go(at(AT));
    await there("[data-story-rows]");
    await p.waitForTimeout(1200);
    await shot("8-what-happened");
    await down("[data-story-rows] li");
    await shot("9-what-happened-below");
    await p.locator("[data-story-one]").first().click();
    await p.waitForTimeout(900);
    await shot("10-one-tapped");
    if (HANG) {
      // It was wrong, says whoever saw it: who it was, two of them; then somebody else on Tonight.
      await p.locator("[data-story-couch-one]").click();
      await there("[data-story-card] [data-say]");
      await p.waitForTimeout(900);
      await shot("14-say-who");
      for (const i of [1, 2]) await p.locator("[data-story-card] [data-say]").nth(i).click();
      await p.waitForTimeout(500);
      await shot("15-say-who-two");
      await p.locator('[data-story-card] [data-say="these"]').click();
      await there("[data-story-outcome]");
      await p.waitForTimeout(1200);
      await shot("16-asked");
      await p.context().addCookies([{ name: "better-auth.session_token", value: seats[1], url: BASE }]);
      await go(`/show/${SHOW}`, 2500);
      await shot("17-somebody-is-asking");
      await p.locator('[data-story-asked] [data-say="open"]').click();
      await there("[data-story-card] [data-say]");
      await p.waitForTimeout(1200);
      await shot("18-their-turn");
    }
    if (!HANG) {
      await go(tab, 2500);
      await shot("11-games-tab-playing");
      await go(`/show/${SHOW}/game/${game}`, 2500);
      await shot("12-its-own-page");
      await go(`/show/${SHOW}`, 2500);
      await shot("13-tonight");
    }
  } finally {
    await b?.close?.().catch(() => {});
    if (was) await q("UPDATE shows SET from_book = $2 WHERE id = $1", [was.id, was.from_book]);
    if (game) await q("DELETE FROM leagues WHERE id = $1", [game]);
    await q("DELETE FROM story_questions WHERE season_id = $1 AND dropped_at IS NULL", [SHOW]);
    await q("DELETE FROM story_sets WHERE season_id = $1", [SHOW]);
    if (kept.length) await q("UPDATE story_questions SET dropped_at = NULL WHERE id = ANY($1::uuid[])", [kept.map((x) => x.id)]);
    if (aside.length) await q("UPDATE leagues SET deleted_at = NULL WHERE id = ANY($1::uuid[])", [aside.map((x) => x.id)]);
    await q("DELETE FROM show_follows WHERE season_id = $1 AND user_id <> ALL($2::text[])", [SHOW, follows.map((f) => f.user_id)]);
    for (const f of follows) await q("UPDATE show_follows SET seen_through = $3, keep_up = $4, following = $5 WHERE user_id = $1 AND season_id = $2", [f.user_id, SHOW, f.seen_through, f.keep_up, f.following]);
    await q("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    if (HANG) await fixture.down(db);
    await db.end();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
