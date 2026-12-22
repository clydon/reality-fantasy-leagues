// Dev-only: a game started from the gallery's tiles as a person taps it (release 2's review), in a real browser at a phone's size, on
// new-fixture.js's couch (ZT Survivor 51, results through Episode 5, Episode 6 three days out):
//   one      How long "Just Ep 6", the Prediction sheet, Start it: a game of Episode 6 alone is on the couch
//   door     How long tapped twice, one episode then the whole run: what is made is the last one, Fantasy league to the season's end
//   bots     a couch of one: Head-to-head's tile says it plays with a computer player, opens with one, and Start isn't blocked
//   auction  Find a game by name: an auction draft starts, everyone's bids still to come in (release 2 held it till the room to bid in)
// What was made is read from the database: its episodes and its seats.
//
//   BASE=http://localhost:3035 node scripts/dev-test/check-gallery-start.js [--only=one,door,bots,auction] [--out=<dir>] [--keep]
//
// Brings new-fixture.js up and takes it down. It IS the zt_nd couch: never beside another check on it. Local database only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ONLY = arg("only", "").split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const OUT = arg("out", "");
let failures = 0;
const ok = (yes, what, why = "") => {
  if (!yes) failures++;
  console.log(`  ${yes ? "ok  " : "FAIL"} ${what}${!yes && why ? ` (${why})` : ""}`);
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const newest = async (user, since) =>
    (await pool.query("SELECT name, state->'settings'->'game'->'span' AS span, state->'settings' AS settings, state->'players' AS players FROM leagues WHERE created_by = $1 AND created_at > $2 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1", [user, since])).rows[0] ?? null;
  const step = async (page, name) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); } };
  try {
    const fx = await fixture.up(pool);
    const session = async (user) => {
      const { page, close } = await open({ user, pass: fixture.PASSWORD, width: 390, height: 844, motion: "off" });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
      const tap = async (sel) => { const el = page.locator(sel).first(); await el.waitFor({ timeout: 30_000 }); await el.scrollIntoViewIfNeeded().catch(() => {}); await el.click(); await page.waitForTimeout(500); };
      const gallery = async () => {
        await page.goto(`${BASE}/show/${fx.seasonId}/games`);
        await page.locator('[data-start-row="start"], [data-play-start]').first().click({ timeout: 60_000 });
        await page.locator("[data-gallery-howlong]").waitFor({ timeout: 60_000 });
        await page.waitForTimeout(800);
      };
      const long = (words) => page.locator("[data-gallery-howlong]").getByRole("radio", { name: words }).or(page.locator("[data-gallery-howlong]").getByRole("button", { name: words })).first();
      const start = async () => { await tap("[data-gallery-start]"); await page.waitForTimeout(5000); };
      return { page, close, errors, tap, gallery, long, start };
    };
    const now = async () => (await pool.query("SELECT now() AS t")).rows[0].t;
    if (want("one") || want("door") || want("auction")) {
      const s = await session("zt_nd_alex");
      if (want("one")) {
        const t = await now();
        await s.gallery();
        await s.long(/Just Ep 6/).click();
        await s.page.waitForTimeout(400);
        await s.tap('[data-gallery-base="sheet"]');
        await step(s.page, "one-setup");
        await s.start();
        await step(s.page, "one-made");
        const g = await newest(fx.users.alex, t);
        ok(!!g, "one: started");
        const eps = g && [g.settings.startEpisode ?? g.span?.from, g.settings.endEpisode ?? g.span?.to];
        ok(!!g && eps[0] === 6 && eps[1] === 6, "one: it's Episode 6 alone", JSON.stringify(eps));
      }
      if (want("door")) {
        const t = await now();
        await s.gallery();
        await s.long(/Just Ep 6/).click();
        await s.page.waitForTimeout(300);
        await s.long(/finale|season/i).click();
        await s.page.waitForTimeout(400);
        await s.tap('[data-gallery-base="fantasy"]');
        await step(s.page, "door-setup");
        await s.start();
        const g = await newest(fx.users.alex, t);
        ok(!!g && g.settings.endEpisode == null, "door: How long, tapped, is what's made: to the season's end", JSON.stringify(g && [g.settings.startEpisode, g.settings.endEpisode]));
      }
      if (want("auction")) {
        const t = await now();
        await s.gallery();
        await s.tap("[data-gallery-every]");
        await s.page.locator("[data-gallery-find]").fill("auction");
        await s.page.waitForTimeout(700);
        await step(s.page, "auction-find");
        const plays = await s.page.locator('[data-gallery-tile="auction"][data-state="plays"]').count();
        ok(plays === 1, "auction: found by name, it plays");
        await s.tap('[data-gallery-tile="auction"]');
        await s.tap("[data-how-setup]");
        await step(s.page, "auction-setup");
        await s.start();
        await step(s.page, "auction-made");
        const g = await newest(fx.users.alex, t);
        ok(!!g && S.gameOf({ settings: g.settings }).get.order === "auction", "auction: started, its team bid for", JSON.stringify(g && S.gameOf({ settings: g.settings }).get));
        ok((await s.page.locator("[data-auction-tab]").count()) === 1, "auction: its page opens the bidding");
      }
      ok(!s.errors.length, "no page errors", s.errors.join(" | "));
      await s.close();
    }
    if (want("bots")) {
      // casey alone on a couch, following the show.
      const couch = (await pool.query("INSERT INTO couches (name, created_by) VALUES ('ZT One', $1) RETURNING id", [fx.users.casey])).rows[0].id;
      await pool.query("DELETE FROM couch_members WHERE user_id = $1", [fx.users.casey]);
      await pool.query("DELETE FROM league_memberships WHERE user_id = $1", [fx.users.casey]);
      await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, fx.users.casey]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 5) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 5", [fx.users.casey, fx.seasonId]);
      const t = await now();
      const s = await session("zt_nd_casey");
      await s.gallery();
      const tile = s.page.locator('[data-gallery-base="h2h"]').first();
      ok(/computer player/i.test(await tile.innerText()), "bots: the tile says it plays with a computer player", (await tile.innerText()).replace(/\s+/g, " "));
      await s.tap('[data-gallery-base="h2h"]');
      await step(s.page, "bots-setup");
      ok((await s.page.locator("[data-gallery-start-warn]").count()) === 0 && (await s.page.locator("[data-gallery-start]").isEnabled()), "bots: Start isn't blocked", await s.page.locator("[data-gallery-start-warn]").first().innerText().catch(() => ""));
      await s.start();
      const g = await newest(fx.users.casey, t);
      ok(!!g && (g.players || []).some((p) => p.automated), "bots: made, a computer player in it", JSON.stringify(g && (g.players || []).length));
      ok(!s.errors.length, "no page errors", s.errors.join(" | "));
      await s.close();
      await pool.query("DELETE FROM leagues WHERE couch_id = $1", [couch]);
      await pool.query("DELETE FROM couches WHERE id = $1", [couch]);
    }
  } finally {
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
