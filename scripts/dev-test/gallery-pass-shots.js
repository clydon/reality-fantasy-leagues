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

async function session(fx) {
  const { page, close } = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off" });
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
  let fx = await fixture.up(pool, { art: true });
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
      fx = await fixture.up(pool, { art: true, episodes: 8 });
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
      fx = await fixture.up(pool, { art: true });
      s = await session(fx);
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
          fx = await fixture.up(pool, { art: true, episodes });
          s = await session(fx);
        }
        await s.openSheet();
        await s.shot(name);
      }
      await s.close();
      fx = await fixture.up(pool, { art: true });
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
