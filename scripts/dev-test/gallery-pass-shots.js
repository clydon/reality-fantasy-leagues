// Dev-only frames for the gallery pass and short games (docs/design-round/gallery-pass-shape.md; the seed
// .session-loop/inputs/seed-gallery.md), at --width (390 by default), on new-fixture.js's couch (alex, riley, jordan, sam on ZT
// Survivor 51; results through Episode 5; Episode 6 three days out), its shows dressed in their real art (`up --art`):
//   first      Start a game's first view: How long, the fourteen tiles in their groups (the top and the whole sheet)
//   howlong    How long at three points in the season: 8 left (the whole run), 3 left (the last 3), finale week (the finale); the
//              fixture is brought up again with a shorter season for each, then back to its 13
//   ways       a tile's Ways to play it (Fantasy league), its N more, an option chosen (Knockouts) with its Undo toast
//   find       Find a game by name: "guillotine" finds Knockouts, in Fantasy league
//   nudge      Tonight with three episodes left: the final stretch's nudge and its three starters (the season shortened to 8)
//   callearly  the nudge's Call the finale early: Start a game on it (Season predictions' way, its lock said)
//   bingo      the watch along's Bingo for everyone (part 3): sam (behind, at Ep 3) watching Ep 4 along with the season's bank
//              filed (bingo-fixture.js): the Bingo chip pinned last and its row, the card from its door, two squares ticked; then
//              Sips switched on (the chip, the row, the card); then a line called and the profile's count
//   trivia     Trivia on Tonight (part 4): last week's round filed for the couch (jordan 2 of 3, riley 3, sam 1; alex a week before),
//              then You last watched's row (before: Play), opened (last week's answers, the season so far), this week's played
//              in the sheet (the score), and the row after (this week's answers on top)
// Each frame is a PNG in <outDir>, named <width>-<frame>.png. Prints what it shot; never asserts (the checks do).
//
//   npm run dev  (or node scripts/lane.js dev; in another terminal)
//   node scripts/dev-test/gallery-pass-shots.js <outDir> [--width=390] [--frames=first,howlong,ways,find] [--keep]
//
// Brings new-fixture.js up (with --art) and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database.
// Shares new-fixture's zt_nd_ couch with other checks: never run two at once.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const bingoBank = require("./bingo-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("gallery-pass-shots runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: gallery-pass-shots.js <outDir> [--width=390] [--frames=first,howlong,ways,find] [--keep]");
fs.mkdirSync(out, { recursive: true });
const WIDTH = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const FRAMES = (args.find((a) => a.startsWith("--frames=")) || "--frames=first,howlong,ways,find,nudge,callearly").slice(9).split(",");
const KEEP = args.includes("--keep");
const want = (f) => FRAMES.includes(f);

async function session(fx, user = "zt_nd_jordan") {
  const { page, close } = await open({ user, pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  const shot = async (n, full = false) => {
    await page.waitForTimeout(400);
    if (full) {
      // The sheet's own scroller, unrolled: the whole first view in one frame.
      const h = await page.evaluate(() => {
        const s = document.querySelector("[role=dialog][data-open] .overflow-y-auto");
        return s ? s.scrollHeight + 200 : innerHeight;
      });
      await page.setViewportSize({ width: WIDTH, height: Math.min(h, 4000) });
      await page.waitForTimeout(400);
    }
    await page.screenshot({ path: path.join(out, `${WIDTH}-${n}.png`) });
    if (full) await page.setViewportSize({ width: WIDTH, height: 844 });
    console.log(`shot ${WIDTH}-${n}.png`);
  };
  const openSheet = async () => {
    await page.goto(`${BASE}/show/${fx.seasonId}/games`);
    await page.locator('[data-start-row="start"], [data-play-start]').first().click({ timeout: 60000 });
    await page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
    await page.locator("[data-gallery-group]").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(800);
  };
  const tap = async (sel) => {
    const el = page.locator(sel).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await el.click();
    await page.waitForTimeout(400);
  };
  return { page, close, shot, openSheet, tap };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  // The fixture's accounts are named by their usernames; a person in a frame has a name ("Riley"), as the league seats do.
  const up = async (o) => {
    const f = await fixture.up(pool, o);
    await pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\_nd\_%'`);
    return f;
  };
  let fx = await up({ art: true });
  try {
    let s = await session(fx);
    if (want("first")) {
      await s.openSheet();
      await s.shot("first");
      await s.shot("first-whole", true);
    }
    if (want("ways")) {
      await s.openSheet();
      await s.tap('[data-gallery-base="fantasy"]');
      await s.page.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await s.shot("ways");
      await s.tap("[data-gallery-ways-more]");
      await s.shot("ways-more");
      await s.tap('[data-gallery-way="guillotine"]');
      await s.shot("ways-chosen");
    }
    if (want("find")) {
      await s.openSheet();
      await s.tap("[data-gallery-every]");
      await s.page.locator("[data-gallery-find]").fill("guillotine");
      await s.shot("find");
    }
    if (want("nudge") || want("callearly")) {
      await s.close();
      fx = await up({ art: true, episodes: 8 });
      s = await session(fx);
      await s.page.goto(`${BASE}/show/${fx.seasonId}`);
      const nudge = s.page.locator("[data-final-stretch]");
      await nudge.waitFor({ timeout: 60000 });
      await nudge.evaluate((el) => el.scrollIntoView({ block: "center" }));
      if (want("nudge")) {
        // The nudge where it sits on Tonight (under the up-next card's rows), then the nudge whole.
        await s.page.waitForTimeout(600);
        await s.shot("nudge-in-place");
        await nudge.screenshot({ path: path.join(out, `${WIDTH}-nudge.png`) });
        console.log(`shot ${WIDTH}-nudge.png`);
      }
      if (want("callearly")) {
        await s.tap('[data-final-stretch-start="callearly"]');
        await s.page.locator("[data-gallery=base]").waitFor({ timeout: 60000 });
        await s.shot("callearly");
      }
      await s.close();
      fx = await up({ art: true });
      s = await session(fx);
    }
    if (want("bingo")) {
      await s.close();
      await bingoBank.up(pool, fx.seasonId, null, { likely: 10, maybe: 14, longshot: 6 });
      s = await session(fx, "zt_nd_sam");
      const p = s.page;
      // Through the browser's own cookies (the context's request), never a page's fetch (the hub navigates under it).
      const api = async (body) => {
        const url = `${BASE}/api/seasons/${fx.seasonId}/bingo/4?couch=${fx.couchId}`;
        const r = body ? await p.context().request.post(url, { data: body }) : await p.context().request.get(url);
        if (!r.ok()) console.log(`bingo ${JSON.stringify(body)}: ${r.status()} ${(await r.text()).slice(0, 160)}`);
      };
      const go = async () => {
        await p.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=4&couch=${fx.couchId}`, { waitUntil: "load", timeout: 180_000 });
        const start = p.locator("[data-watch-start] [data-start]").first();
        await Promise.race([start.waitFor({ timeout: 120000 }), p.locator("[data-wa-yours]").waitFor({ timeout: 120000 })]);
        if (await start.isVisible().catch(() => false)) await start.click();
        await p.locator('[data-wa-chip="tonight"]').waitFor({ timeout: 60000 });
        await p.locator("[data-wa-chips]").waitFor({ timeout: 30000 }).catch(() => {});
        await p.locator('[data-wa-chip="tonight"]').click();
        await p.waitForTimeout(900);
      };
      await api(null);
      await api({ square: 0, ticked: true });
      await api({ square: 3, ticked: true });
      await go();
      await s.shot("bingo-chip");
      await s.tap('[data-wa-door="bingo"]');
      await p.locator("[data-bingo-sheet]").waitFor({ timeout: 30000 });
      await s.shot("bingo-card");
      await s.tap('[data-setting="bingo-sips"]');
      await s.shot("sips-card");
      await p.keyboard.press("Escape");
      await p.waitForTimeout(600);
      await s.shot("sips-chip");
      await p.evaluate(() => localStorage.removeItem("gys-bingo-sips"));
      // A line called (the top row: 0, 1, 2), then the profile's count.
      await api({ square: 1, ticked: true });
      await api({ square: 2, ticked: true });
      await api({ call: 0 });
      await p.goto(`${BASE}/`);
      await p.locator("[data-hub-avatar], [aria-label='Your profile']").first().click({ timeout: 60000 }).catch(() => {});
      await p.locator("[data-your-bingos]").waitFor({ timeout: 30000 }).catch(() => {});
      await s.shot("profile-bingos");
      await s.close();
      await bingoBank.down(pool, fx.seasonId);
      s = await session(fx);
    }
    if (want("trivia")) {
      // Part 4: Trivia on Tonight. Last week's round filed for the couch (the same question ids as this week's, which read back
      // from today's facts), jordan 2 of 3, riley 3, sam 1; alex an older week too (the tally). Then this week's played on the page.
      const p = s.page;
      const url = `${BASE}/api/seasons/${fx.seasonId}/trivia?couch=${fx.couchId}`;
      const res = await p.context().request.get(url);
      if (!res.ok()) throw new Error(`trivia: ${res.status()} ${(await res.text()).slice(0, 300)}`);
      const round = await res.json();
      if (!round.questions?.length) throw new Error("trivia: the round has nothing to ask on the fixture");
      const { rows: people } = await pool.query(`SELECT id, username FROM "user" WHERE username = ANY($1)`, [["zt_nd_jordan", "zt_nd_riley", "zt_nd_sam", "zt_nd_alex"]]);
      const id = (u) => people.find((r) => r.username === `zt_nd_${u}`).id;
      const { rows: shows } = await pool.query("SELECT show_id FROM show_seasons WHERE id = $1", [fx.seasonId]);
      const monday = (daysAgo) => {
        const d = new Date(Date.now() - daysAgo * 86400000);
        d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
        return d.toISOString().slice(0, 10);
      };
      const qs = round.questions;
      const wrong = (q) => q.options.find((o) => o.key !== q.answer).key;
      const play = (gotRight) => Object.fromEntries(qs.map((q, i) => [q.id, gotRight(i) ? q.answer : wrong(q)]));
      const file = async (user, week, answers, ago) => {
        const score = qs.filter((q) => answers[q.id] === q.answer).length;
        await pool.query(
          `INSERT INTO trivia_plays (user_id, show_id, week, round, season_id, score, questions, answers, played_at) VALUES ($1, $2, $3, '', $4, $5, $6, $7, now() - $8::interval)
           ON CONFLICT DO NOTHING`,
          [id(user), shows[0].show_id, week, fx.seasonId, score, qs.length, JSON.stringify(answers), `${ago} days`]
        );
      };
      const users = ["jordan", "riley", "sam", "alex"].map(id);
      await pool.query("DELETE FROM trivia_plays WHERE user_id = ANY($1)", [users]);
      await file("jordan", monday(7), play((i) => i !== 0), 6);
      await file("riley", monday(7), play(() => true), 6);
      await file("sam", monday(7), play((i) => i === 0), 5);
      await file("alex", monday(14), play((i) => i < 2), 13);
      const row = p.locator("[data-episode-extras]");
      const goTonight = async () => {
        await p.goto(`${BASE}/show/${fx.seasonId}`, { waitUntil: "load", timeout: 180_000 });
        await row.waitFor({ timeout: 90000 });
        await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await p.waitForTimeout(700);
      };
      await goTonight();
      await s.shot("trivia-before");
      await row.screenshot({ path: path.join(out, `${WIDTH}-trivia-row.png`) });
      console.log(`shot ${WIDTH}-trivia-row.png`);
      await s.tap("[data-episode-extras-toggle]");
      await row.evaluate((el) => {
        el.scrollIntoView({ block: "start" });
        scrollBy(0, -150);
      });
      await p.waitForTimeout(500);
      await row.screenshot({ path: path.join(out, `${WIDTH}-trivia-last.png`) });
      console.log(`shot ${WIDTH}-trivia-last.png`);
      // Play this week's: the first option each time (whatever's right), then the score.
      await s.tap("[data-trivia-play]");
      for (let i = 0; i < qs.length; i++) {
        await p.locator("[data-trivia-option]").first().click({ timeout: 30000 });
        const next = p.locator("[data-trivia-next]");
        if (await next.isVisible({ timeout: 1500 }).catch(() => false)) await next.click();
        await p.waitForTimeout(1400);
      }
      await p.locator("[data-trivia-done]").waitFor({ timeout: 30000 });
      await p.waitForTimeout(800);
      await s.shot("trivia-score");
      await goTonight();
      await s.shot("trivia-after-row");
      await s.tap("[data-episode-extras-toggle]");
      await row.evaluate((el) => {
        el.scrollIntoView({ block: "start" });
        scrollBy(0, -150);
      });
      await p.waitForTimeout(500);
      await row.screenshot({ path: path.join(out, `${WIDTH}-trivia-after.png`) });
      console.log(`shot ${WIDTH}-trivia-after.png`);
      await pool.query("DELETE FROM trivia_plays WHERE user_id = ANY($1)", [users]);
    }
    if (want("howlong")) {
      // Three points in the season: 8 left (the fixture's own 13), 3 left, the finale.
      for (const [episodes, name] of [
        [13, "howlong-8-left"],
        [8, "howlong-3-left"],
        [6, "howlong-finale"],
      ]) {
        if (episodes !== 13) {
          await s.close();
          fx = await up({ art: true, episodes });
          s = await session(fx);
        }
        await s.openSheet();
        await s.shot(name);
      }
      await s.close();
      fx = await up({ art: true });
      s = await session(fx);
    }
    await s.close();
  } finally {
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
