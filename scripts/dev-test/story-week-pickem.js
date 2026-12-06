// Dev-only: a week's Pick'em (Play this week's games: POST /api/sports/start { league, slate: {}, game: "pickem", only: true }), seen
// on every screen that shows it, for a design round's screenshot story and for the check. The user, 2026-12-06, on production's
// Week 13 Pick'em: "in some of the UI's it looks like each game has a call needed ... the user might be confused that they have to
// open each game rather than the one spot where they can make their picks all at once", and the Who wins form "use the team's logo
// art", with "start times of the games, what the odds are currently (so someone casual can decide they will just go with the odds)".
//
// On pickem-week-world.js (new-fixture.js's zt_nd couch and a stand-in ESPN; the real ESPN is never asked): the
// ZT football league of league-story-world.js mid-week (Week 12, every game still to come: the couch's three and five more of the
// league's, most with a line), the couch following their teams (alex the Eagles, Riley the Jets, Sam the Cowboys, Jordan the
// Giants), and alex's week Pick'em started through the real route. Frames, each a .jpg at --width × --height with the page's words
// in a .txt:
//   week          This week (full page too): the move strip, the cards, Up next
//   games         the Games tab (full page too)
//   hub           the hub (full page too)
//   sheet         a game's sheet (a card's top line)
//   week-card     a card's side tapped (what a tap on a card does while you play the week's Pick'em), saved
//   landing       the hub's Make your picks tapped: where it lands (round 21: on the picks, not the page's head)
//   form          the week's Pick'em (full page too): the Who wins form
//   form-matchup  Bills at Chiefs' Matchup opened (its line, records, last five, points, who's hurt, their meeting)
//   form-last     the same with Last 5 opened (each game's score and opponent)
//   form-hidden   Hide sports scores on: the rows without records, the matchup's records held behind Show records
//   form-favorites  Go with the favorites tapped (saved on the tap; the toast's Undo)
//   form-picked   three more picks tapped (each saved on its tap)
//   week-picked   This week after them
//   form-done     every game picked, the page opened again: the week folded to the picked teams' marks and names
//   sheet-matchup a game's sheet (Cowboys at Giants) with its Matchup opened
//   kickoff-*     Riley and Sam join; alex and Sam take the Eagles, Riley the Jets; Eagles at Jets kicks off: each game's picks
//                 show at its start, on the picks (kickoff-form), This week's card (kickoff-week) and the game's sheet (kickoff-sheet)
// --pictures: the couch's own pictures for the four couch teams (check-sports-couch.js couchPictures), so the form shows them.
//
// Needs: the app (BASE, default :3000) and the zt_nd couch up (--up brings it up). Removes every row it made after (the sports
// world's cleanup), unless --keep. One check at a time on the zt_nd couch.
// Run:   BASE=http://localhost:3013 node scripts/dev-test/story-week-pickem.js --out=.ui-atlas/stories/week-pickem/before
//          [--only=week,form] [--width=390 --height=844] [--pictures] [--up] [--keep]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { overlapsIn } = require("./overlaps");
const pickemWorld = require("./pickem-week-world");
const { FB } = pickemWorld;

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/localhost|127\.0\.0\.1/.test(DB)) throw new Error("story-week-pickem.js runs on the local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
const OUT = path.resolve(opt("out", ".ui-atlas/stories/week-pickem/after"));
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const ONLY = opt("only", "") ? opt("only").split(",") : null;
const run = (n) => !ONLY || ONLY.includes(n);

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const w = await pickemWorld.up(pool, { pictures: has("pictures"), fixture: has("up") });
  const { headers, game, formPath } = w;
  const alex = fixture.username("alex");
  const lines = [`started: ${game.name} (${game.leagueId})`];
  console.log(`started ${game.name}`);
  try {
    const shoot = async (name, go, o = {}) => {
      const b = await open({ user: alex, pass: fixture.PASSWORD, width: W, height: H, headers, motion: "reduce" });
      try {
        await b.page.goto(BASE + (o.path ?? `/league/${FB}/week`), { waitUntil: "domcontentloaded" });
        await b.page.locator(o.wait ?? "[data-this-week]").first().waitFor({ timeout: 60000 });
        await b.page.waitForTimeout(3500);
        await go?.(b.page);
        await b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
        await b.page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 84 });
        if (o.full) await b.page.screenshot({ path: path.join(OUT, `${name}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
        const text = await b.page.evaluate(() => document.body.innerText).catch(() => "");
        fs.writeFileSync(path.join(OUT, `${name}.txt`), text);
        const hits = await overlapsIn(b.page, H).catch(() => []);
        for (const h of hits) console.log(`OVERLAP ${name}: "${h[0]}" over "${h[1]}"`);
        const info = await b.page.evaluate(() => ({
          wide: document.documentElement.scrollWidth,
          // Every "Call" a card offers, and every place the week's Pick'em is named.
          callSlots: [...document.querySelectorAll("[data-card-slot]")].filter((e) => /Call/.test(e.textContent || "")).length,
          cards: document.querySelectorAll("[data-game-card]").length,
          yellow: [...document.querySelectorAll("*")].filter((e) => getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)" && e.getBoundingClientRect().height > 20).length,
        }));
        const line = `${name}: ${info.wide} px wide, ${info.cards} cards, ${info.callSlots} "Call" slots, ${info.yellow} yellow`;
        lines.push(line);
        console.log(`PASS ${line}`);
        if (info.wide > W) console.log(`FAIL ${name}: wider than the screen`);
        return b.page;
      } catch (e) {
        console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
        return null;
      } finally {
        await b.close();
      }
    };
    const form = { path: formPath, wait: "[data-answer-each], [data-game-page], main" };

    const settleForm = (pg) => pg.locator("[data-answer-each]").first().waitFor({ timeout: 20000 }).catch(() => {});
    const openMatchup = async (pg) => {
      await settleForm(pg);
      const m = pg.locator("[data-matchup-open]").first();
      await m.scrollIntoViewIfNeeded();
      await m.click();
      await pg.locator("[data-matchup-line], [data-matchup-retry]").first().waitFor({ timeout: 20000 }).catch(() => {});
      await pg.waitForTimeout(600);
      await pg.locator("[data-matchup]").first().evaluate((el) => el.closest("[data-answer-game]").scrollIntoView({ block: "start" }));
      await pg.waitForTimeout(400);
    };
    const setHidden = (on) =>
      pool
        .query(`INSERT INTO user_settings (user_id) SELECT id FROM "user" WHERE username = $1 ON CONFLICT (user_id) DO NOTHING`, [alex])
        .then(() => pool.query(`UPDATE user_settings SET hide_sports_scores = $2 WHERE user_id = (SELECT id FROM "user" WHERE username = $1)`, [alex, on]));

    if (run("week")) await shoot("week", null, { full: true });
    if (run("games")) await shoot("games", null, { path: `/league/${FB}/games`, wait: "[data-league-games-tab]", full: true });
    if (run("hub")) await shoot("hub", null, { path: "/home", wait: "[data-hub]", full: true });
    if (run("sheet"))
      await shoot("sheet", async (pg) => {
        await pg.locator("[data-card-open]").first().click();
        await pg.waitForTimeout(2500);
      });
    if (run("week-card"))
      await shoot("week-card", async (pg) => {
        await pg.locator("[data-card-side]").first().click();
        await pg.waitForTimeout(1500);
      });
    if (run("landing"))
      await shoot("landing", async (pg) => {
        await pg.getByText(/(make|finish) your picks/i).first().click({ timeout: 8000 });
        await settleForm(pg);
        await pg.waitForTimeout(1500);
      }, { path: "/home", wait: "[data-hub]" });
    if (run("form")) await shoot("form", settleForm, { ...form, full: true });
    if (run("form-matchup")) await shoot("form-matchup", openMatchup, { ...form, full: true });
    if (run("form-last"))
      await shoot("form-last", async (pg) => {
        await openMatchup(pg);
        await pg.locator("[data-matchup-last]").first().click();
        await pg.waitForTimeout(500);
      }, form);
    if (run("form-hidden")) {
      await setHidden(true);
      await shoot("form-hidden", openMatchup, form);
      await setHidden(false);
    }
    if (run("form-favorites"))
      await shoot("form-favorites", async (pg) => {
        await settleForm(pg);
        const take = pg.locator("[data-take-favorites]");
        if (!(await take.count())) return console.log("      no Go with the favorites on the form");
        await take.scrollIntoViewIfNeeded();
        await take.click();
        await pg.waitForTimeout(1200);
      }, form);
    if (run("form-picked")) {
      await shoot("form-picked", async (pg) => {
        await settleForm(pg);
        const sides = pg.locator("[data-answer-game] [data-answer-side]");
        for (const i of [0, 2, 5]) await sides.nth(i).click().catch(() => {});
        await pg.waitForTimeout(2500);
      }, form);
      if (run("week")) await shoot("week-picked", null, { full: true });
    }
    if (run("sheet-matchup"))
      await shoot("sheet-matchup", async (pg) => {
        await pg.locator('[data-game-card="96251"] [data-card-open]').first().click();
        await pg.locator("[data-matchup-fold] [data-matchup-open]").first().click({ timeout: 15000 });
        await pg.locator("[data-matchup-line], [data-matchup-retry]").first().waitFor({ timeout: 20000 }).catch(() => {});
        await pg.waitForTimeout(800);
        await pg.locator("[data-matchup-fold]").first().evaluate((el) => el.scrollIntoView({ block: "start" }));
        await pg.waitForTimeout(500);
      });
    if (["kickoff-form", "kickoff-week", "kickoff-sheet"].some(run)) {
      await w.join("riley");
      await w.join("sam");
      await w.pick("alex", { "96250": "9301" });
      // Riley also picks Cowboys at Giants (Wednesday's): that one mustn't show to anyone until it starts.
      await w.pick("riley", { "96250": "9304", "96251": "9302" });
      await w.pick("sam", { "96250": "9301" });
      await w.kickoff("96250", 40);
      const seen = (await (await w.call("alex")).call("GET", `/api/seasons/${game.seasonId}/answers?league=${game.leagueId}`)).body.questions.find((x) => x.each === "game").people;
      const games = [...new Set(seen.flatMap((p) => Object.keys(p.answer ?? {})))];
      const line = games.length === 1 && games[0] === "96250" && seen.length === 3 ? "PASS each game's picks show at its kickoff: alex sees 3 picks on Eagles at Jets, none on Wednesday's" : `FAIL picks shown: ${JSON.stringify(seen.map((p) => [p.name, p.answer]))}`;
      console.log(line);
      lines.push(line);
      if (run("kickoff-week")) await shoot("kickoff-week", null);
      if (run("kickoff-form"))
        await shoot("kickoff-form", async (pg) => {
          await settleForm(pg);
          await pg.locator('[data-answer-game="96250"]').first().evaluate((el) => el.scrollIntoView({ block: "center" }));
          await pg.waitForTimeout(800);
        }, form);
      if (run("kickoff-sheet"))
        await shoot("kickoff-sheet", async (pg) => {
          await pg.locator('[data-game-card="96250"] [data-card-open]').first().click();
          await pg.waitForTimeout(2500);
        });
    }
    if (run("form-done")) {
      // Every game still to come picked (its away side), through the real route.
      const me = await w.call("alex");
      const url = `/api/seasons/${game.seasonId}/answers?league=${game.leagueId}`;
      const q = (await me.call("GET", url)).body.questions.find((x) => x.each === "game");
      const all = Object.fromEntries(q.games.filter((g) => !g.started && !g.called).map((g) => [g.id, g.sides[0].id]));
      await me.call("POST", url, { answers: { [q.id]: all } });
      await shoot("form-done", async (pg) => {
        await pg.locator("[data-picked-teams]").first().waitFor({ timeout: 20000 }).catch(() => {});
        await pg.locator("[data-picked-teams]").first().scrollIntoViewIfNeeded().catch(() => {});
        await pg.waitForTimeout(800);
      }, { path: formPath, wait: "[data-picked-teams], [data-answer-each]" });
    }
    fs.writeFileSync(path.join(OUT, "story.txt"), lines.join("\n") + "\n");
  } finally {
    await w.down({ keep: has("keep") });
    await pool.end();
  }
  console.log(`shots: ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
