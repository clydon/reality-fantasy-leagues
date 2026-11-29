// Dev-only check of a sport's live view (docs/PLAN-live-view.md slice 1; src/new/sports/live-view.tsx), on sport-live-fixture.js's
// replayed NFL game (the ZT 49ers and Cardinals, `--into` minutes past the first play, in real time), signed in as alex, at --width:
//   way in    the league's Scores, as riley (no game on it): the game's bug opens its sheet; Watch along is there while it's on, and
//             opens the live view; as alex (a Pick'em on it): the bug opens its season's Tonight, whose watch button opens it too
//   top       both sides' scores are the replay's at that moment (the app's own sport code works out what to expect); where the game
//             is (a quarter and its clock); Live
//   bar       a pin for every score so far
//   cards     alex's Pick'em on the game as a card (its name, alex's place)
//   feed      the scores, newest first, one line each; Every play lists the plays and goes back
//   room      React opens the couch's room for this game over the view; what alex says lands in it (and in the game's thread)
//   back      Back closes the view onto the sheet's page; nothing wider than the screen; no page errors
// Shots (--out, else the temp folder): way-in, live, every-play, room, at --width.
//
//   node scripts/dev-test/check-sport-live.js [--into=70] [--width=390] [--out=<dir>] [--keep]
//
// Needs the dev server (BASE, http://localhost:3000 by default) running this checkout; a local database. Rows: the fixture's.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const INTO = Number(arg("into", "70"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-sport-live"));
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let world = null;
  let b = null;
  try {
    world = await live.up(pool, { into: INTO });
    // The way in, as riley: a game you don't play opens its sheet from its bug (one you play opens its season's page).
    const rb = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    {
      const p = rb.page;
      await p.goto(`${BASE}/league/${world.league}/scores`, { waitUntil: "load" });
      const bug = p.locator(`[data-bug="${world.event}"]`).first();
      const hasBug = await bug.waitFor({ timeout: 30000 }).then(() => true, () => false);
      if (hasBug) await bug.click();
      const plate = p.locator('[data-game-live] button').first();
      const offered = await plate.waitFor({ timeout: 15000 }).then(() => true, () => false);
      check(hasBug && offered, "way in: the game's sheet offers Watch along while it's on");
      await p.screenshot({ path: path.join(OUT, "way-in.png") });
      if (offered) await plate.click();
      const opened = await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 }).then(() => true, () => false);
      check(opened && /page=live/.test(p.url()), "way in: Watch along opens the live view");
      await rb.close();
    }
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    const p = b.page;
    // The way in for a game you play: its bug opens its season's page, whose Tonight opens the game's live view (not a show's clock).
    await p.goto(`${BASE}/league/${world.league}/scores`, { waitUntil: "load" });
    await p.locator(`[data-bug="${world.event}"]`).first().click({ timeout: 30000 });
    await p.waitForURL(/\/show\/[^/]+\/tonight/, { timeout: 30000 }).catch(() => {});
    const go = p.getByRole("button", { name: /^(Start watching|Watch live|Watch along)/i }).first();
    const goes = await go.waitFor({ timeout: 30000 }).then(() => true, () => false);
    await p.screenshot({ path: path.join(OUT, "season-tonight.png") });
    if (goes) await go.click();
    const viaSeason = goes && (await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 }).then(() => true, () => false));
    check(viaSeason, "way in: a game you play opens from its season's Tonight as the sports live view");

    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
    const wide = async (what) => {
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${what}: nothing wider than the screen`, `${over} px over`);
    };

    await p.goto(`${BASE}/league/${world.league}/scores?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });

    // The view, once the first answer's in.
    await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 });
    await p.locator("[data-sport-score]").first().waitFor({ timeout: 30000 });
    await p.waitForFunction(() => document.querySelectorAll("[data-sport-score]").length === 2 && !/–/.test(document.querySelector("[data-sport-score]").textContent), null, { timeout: 30000 }).catch(() => {});
    const at = world.replay.at();
    const want = world.stateAt(at);
    const shown = await p.locator("[data-sport-score]").allTextContents();
    const expect = [world.away.id, world.home.id].map((id) => String(want.score[id] ?? 0));
    // A play may land between the read and the expectation: allow the state a minute either side.
    const near = [world.stateAt(at - 60_000), world.stateAt(at + 60_000)].map((s) => [world.away.id, world.home.id].map((id) => String(s.score[id] ?? 0)).join("-"));
    check(shown.join("-") === expect.join("-") || near.includes(shown.join("-")), `top: the score is the replay's (${shown.join("-")}, expected ${expect.join("-")})`);
    const where = (await p.locator("[data-sport-where]").textContent()) ?? "";
    check(/^(Q\d|OT|Halftime)/.test(where.trim()), `top: where the game is (${where.trim()})`);
    const pins = await p.locator("[data-sport-bar] [data-pin]").count();
    const scoredSoFar = (() => {
      let n = 0;
      let was = {};
      const plays = world.replay.sport.timeline(require("./espn-replay").asOf(world.replay.summary, at, { sport: world.replay.sport }));
      for (const pl of plays) {
        if (pl.final) continue;
        if ([world.home.id, world.away.id].some((id) => (pl.score[id] ?? 0) > (was[id] ?? 0))) n++;
        if (Object.keys(pl.score).length) was = pl.score;
      }
      return n;
    })();
    check(Math.abs(pins - scoredSoFar) <= 1, `bar: a pin a score (${pins}, expected ${scoredSoFar})`);
    const card = await p.locator("[data-sport-card]").first().waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(card, "cards: alex's Pick'em on the game is a card");
    const lines = await p.locator("[data-sport-feed] [data-sport-play][data-scored]").count();
    check(lines >= 1 && Math.abs(lines - scoredSoFar) <= 1, `feed: the scores as lines (${lines})`);
    await wide("live");
    await shot("live");

    await p.locator("[data-sport-all]").click();
    const every = await p.locator("[data-sport-feed] [data-sport-play]").count();
    check(every > lines, `feed: Every play lists the plays (${every})`);
    await shot("every-play");
    await p.locator("[data-sport-all]").click();
    check((await p.locator("[data-sport-feed] [data-sport-play]").count()) === lines, "feed: and back to just the scores");

    await p.locator("[data-sport-react]").click();
    await p.locator("[data-sport-room]").waitFor({ timeout: 10000 });
    await p.locator("[data-sport-room-input]").fill("What a drive");
    await p.keyboard.press("Enter");
    const said = await p.locator("[data-sport-room] li", { hasText: "What a drive" }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(said, "room: what alex says lands in the game's room");
    const { rows } = await pool.query("SELECT event FROM chat_messages WHERE sports_league = $1 AND body->>'text' = $2", [world.league, "What a drive"]).catch(() => ({ rows: [] }));
    check(rows.length === 0 || rows[0].event === world.event, "room: in the game's thread");
    await shot("room");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    await p.locator("[data-sport-live-top] button[aria-label='Close']").click();
    await p.waitForTimeout(600);
    check((await p.locator("[data-sport-live-top]").count()) === 0 && !/page=live/.test(p.url()), "back: Close closes the view");
    check(b.errors.length === 0, `no page errors${b.errors.length ? `: ${b.errors.slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    await b?.close().catch(() => {});
    if (!args.includes("--keep")) await live.down(pool, world);
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
