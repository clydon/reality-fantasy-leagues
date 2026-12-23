// Games, Start a game's first card and Send it, shot and filmed as one person walks them (docs/design-round/first-card-shape.md; PLAN-play.md),
// for a screenshot story and for looking again after a change.
//
//   START_FRONT=1 BASE=http://localhost:<port> node scripts/dev-test/games-page-story.js --db=restore_<name> --who=<username> --show=<season id>
//        [--out=.ui-atlas/stories/games-page] [--only=start,link,games,friend] [--w=390 --h=844] [--motion=reduce]
//
// The app on BASE reads the same restore_ copy (it holds real people's data: the shots stay in an ignored folder, never committed). The person is behind
// on the show, on a couch. Every game it makes it deletes again, with the made-up person who joins by the link.
//   start    the show's Games tab, the first card, the tap, the game made (stills; start.webm)
//   link     the game's link on a phone nobody's signed in on, an account, where they are, into the game (stills)
//   friend   back on the maker's phone: the friend's in (friend.webm)
//   numbers  the data lover's: a team by its points so far, each moment's points, and which count (stills)
//   games    Games on each show there's something to see on, a surprise, a mood, Play it for real (stills; games.webm)
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const { thumb, film } = require("./film");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg("out", ".ui-atlas/stories/games-page"));
const only = arg("only", "start,link,friend,games,numbers").split(",");
const size = { width: Number(arg("w", "390")), height: Number(arg("h", "844")), motion: arg("motion", "on"), front: true };
const SHOW = arg("show");

(async () => {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("a restore_ database on this machine only");
  url.pathname = `/${arg("db")}`;
  const db = new Pool({ connectionString: url.toString(), max: 2 });
  fs.mkdirSync(OUT, { recursive: true });
  const began = new Date();
  const tokens = [];
  const phones = [];
  const phone = async (who) => {
    const b = await open(size);
    phones.push(b);
    b.page.setDefaultTimeout(45000);
    if (who) {
      const { rows: [u] } = await db.query(`SELECT id FROM "user" WHERE username = $1`, [who]);
      const token = crypto.randomBytes(24).toString("base64url");
      await db.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, u.id]);
      tokens.push(token);
      await b.page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }]);
    }
    return b;
  };
  const go = async (b, to, wait = 1500) => {
    await b.page.goto(BASE + to, { waitUntil: "load", timeout: 120000 });
    await b.quiet(800, 30000);
    await b.page.waitForTimeout(wait);
  };
  const shot = (b, name) => b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const ready = (b) => b.page.evaluate(() => document.querySelector("[data-ready]")?.dataset.ready ?? null);
  try {
    const me = await phone(arg("who"));
    const p = me.page;
    let link = null, game = null;
    if (only.some((x) => ["start", "link", "friend"].includes(x))) {
      await go(me, `/show/${SHOW}/games`);
      await p.locator("[data-start-line], button").filter({ hasText: /Start a game/ }).first().waitFor();
      await shot(me, "a0-tab");
      await p.locator("button").filter({ hasText: /Start a game/ }).first().click();
      await p.waitForSelector("[data-ready-face]");
      for (let i = 0; i < 20 && (await ready(me)) !== "pool"; i++) await p.locator("[data-ready-another]").click();
      await p.waitForTimeout(1500);
      await shot(me, "a1-front");
      // Every still before or after a film, never in it: a screenshot puts the film's double size back to one.
      await p.locator("[data-ready-another]").click();
      await p.waitForTimeout(1300);
      await shot(me, "a1b-another");
      for (let i = 0; i < 20 && (await ready(me)) !== "pool"; i++) await p.locator("[data-ready-another]").click();
      await p.waitForTimeout(900);
      const t = await thumb(p);
      const f = await film(p);
      await p.waitForTimeout(900);
      // Another game and back round, so the deal's seen; then the face.
      await t.tap("[data-ready-another]");
      await p.waitForTimeout(1300);
      for (let i = 0; i < 20 && (await ready(me)) !== "pool"; i++) {
        await p.locator("[data-ready-another]").evaluate((e) => e.click());
        await p.waitForTimeout(120);
      }
      await t.lift();
      await p.waitForTimeout(900);
      await t.tap("[data-ready-face]:nth-of-type(2)");
      await p.waitForSelector("[data-made]");
      await t.lift();
      await p.waitForTimeout(2200);
      await f.cut(path.join(OUT, "start.webm"));
      await shot(me, "a2-made");
      game = await p.evaluate(() => document.querySelector("[data-made]").dataset.made);
      const code = await p.locator("[data-send-code]").innerText();
      link = `/join/${code.trim()}?game=${game}`;
      await p.locator("[data-made-go]").click();
      await p.waitForSelector("[data-league-page]");
      await me.quiet(800, 20000);
      await p.waitForTimeout(1500);
      await shot(me, "a3-game");
    }
    if (link && only.some((x) => x === "link" || x === "friend")) {
      const them = await phone(null);
      await go(them, link, 0);
      await them.page.locator("[data-join-couch]").waitFor();
      await them.page.waitForTimeout(1200);
      await shot(them, "c1-link");
      await them.page.locator("[data-join-couch]").click();
      await them.page.waitForSelector("[data-invite-account] #you-name");
      await them.page.waitForTimeout(700);
      await them.page.fill("#you-name", "Morgan");
      await shot(them, "c2-account");
      await them.page.fill("#you-password", crypto.randomBytes(9).toString("hex"));
      await them.page.locator("[data-who-go]").click();
      // Further back than the game starts: partway, four episodes in.
      await them.page.locator('[data-invite-where] [data-far="some"]').first().click();
      const at = async () => Number(await them.page.locator("[data-invite-where] [data-stepper] b").first().innerText());
      for (let k = 0; k < 30 && (await at()) !== 4; k++) await them.page.locator("[data-invite-where] [data-stepper] button").nth((await at()) < 4 ? 1 : 0).click();
      await them.page.waitForTimeout(500);
      await shot(them, "c3-where");
      await them.page.locator("[data-invite-where] [data-far-done]").first().click();
      await them.page.waitForSelector("[data-league-page]", { timeout: 90000 });
      await them.quiet(800, 20000);
      await them.page.waitForTimeout(1500);
      await shot(them, "c4-in");
      await them.close();
      phones.splice(phones.indexOf(them), 1);
      await go(me, `/show/${SHOW}/games`, 500);
      const f = await film(p);
      await p.goto(`${BASE}/show/${SHOW}/game/${game}`, { waitUntil: "load" });
      await p.waitForSelector("[data-arrivals]");
      await p.waitForTimeout(1800);
      await f.cut(path.join(OUT, "friend.webm"));
      await shot(me, "c5-friend");
    }
    if (only.includes("numbers")) {
      await go(me, `/show/${SHOW}/games`);
      await p.locator("button").filter({ hasText: /Start a game/ }).first().click();
      await p.waitForSelector("[data-ready-face]");
      for (let i = 0; i < 20 && (await ready(me)) !== "fantasy"; i++) await p.locator("[data-ready-another]").click();
      await p.waitForTimeout(900);
      await shot(me, "d1-team");
      await p.locator("[data-ready-change]").click();
      const scoring = p.locator("[role=dialog] button").filter({ hasText: /^Scoring/ }).first();
      await scoring.scrollIntoViewIfNeeded();
      await p.waitForTimeout(700);
      await shot(me, "d2-setup");
      await scoring.click();
      await p.waitForTimeout(900);
      await shot(me, "d3-scoring");
      await p.locator("[role=dialog] button").filter({ hasText: /Only some moments/ }).first().click();
      await p.waitForTimeout(700);
      await p.evaluate(() => document.querySelector("[data-moment-points]").scrollIntoView({ block: "start" }));
      await p.waitForTimeout(500);
      await shot(me, "d4-only");
    }
    if (only.includes("games")) {
      // The couch as it was: whoever joined by the link would be in every replay.
      await db.query(`DELETE FROM "user" WHERE username = 'morgan'`);
      const wall = () => p.evaluate(() => document.querySelector("[data-games-wall]")?.dataset.gamesWall);
      // Played, and its last words in.
      const played = async () => {
        await p.waitForSelector("[data-what-if][data-done]", { timeout: 40000 });
        await p.waitForTimeout(700);
      };
      // What this phone has seen played, forgotten: a first visit.
      const fresh = async () => {
        await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gys_wall")).forEach((k) => localStorage.removeItem(k)));
        await go(me, "/games", 0);
        await p.waitForSelector("[data-what-if]");
      };
      await fresh();
      await played();
      await shot(me, "b1-games");
      await p.locator("[data-surprise]").click();
      await p.waitForTimeout(900);
      await played();
      await shot(me, "b2-surprise");
      await fresh();
      const f = await film(p);
      const t = await thumb(p);
      await played();
      await p.waitForTimeout(900);
      await t.tap("[data-surprise]");
      await t.lift();
      await p.waitForTimeout(900);
      await played();
      console.log("surprise:", await wall());
      await p.waitForTimeout(1200);
      await f.cut(path.join(OUT, "games.webm"));
      // (Filming scales the page: the stills after it are taken on it opened again.)
      await go(me, "/games", 0);
      await p.waitForSelector("[data-games-feels]");
      await played();
      await p.locator("[data-games-feels]").scrollIntoViewIfNeeded();
      await p.waitForTimeout(600);
      await shot(me, "b3-moods");
      if (await p.locator("[data-wall-show]").count()) {
        await p.locator("[data-wall-show]").evaluate((e) => e.click());
        await p.waitForTimeout(1500);
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForSelector("[data-what-if]");
        await played();
        await shot(me, "b4-other-show");
      }
      await p.locator("[data-play-it]").first().click();
      await p.waitForSelector("[data-ready]");
      await p.waitForTimeout(6000);
      await shot(me, "b5-for-real");
    }
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (tokens.length) await db.query("DELETE FROM session WHERE token = ANY($1)", [tokens]);
    await db.query(`DELETE FROM leagues WHERE created_at >= $1 AND created_by = (SELECT id FROM "user" WHERE username = $2)`, [began, arg("who")]);
    await db.query(`DELETE FROM "user" WHERE username = 'morgan'`);
    await db.end();
  }
})().catch((e) => {
  console.error(e.message.split("\n").slice(0, 6).join("\n"));
  process.exitCode = 1;
});
