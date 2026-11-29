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
//   sync      (slice 2) alex's stream is behind: football types Q1 9:00, baseball picks a half-inning and taps at its first pitch; the
//             game goes there on alex's own clock, what's still to reach them waits, the cards hold their tables; Skip to live
//   as if     riley watching it as if live (POST /api/sports/recordings): asked how first, nothing shown; From the start is 0-0
// Shots (--out, else the temp folder): way-in, season-tonight, live, every-play, room, sync-clock or sync-first-pitch, synced,
// as-if-live, from-the-start, at --width. --sport=nfl (49ers-Cardinals, the default) or mlb (Red Sox at Yankees).
//
//   node scripts/dev-test/check-sport-live.js [--sport=nfl|mlb] [--into=70] [--width=390] [--out=<dir>] [--keep]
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
const SPORT = arg("sport", "nfl");
const INTO = Number(arg("into", SPORT === "mlb" ? "90" : "70"));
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
    world = await live.up(pool, { into: INTO, sport: SPORT, reddit: true });
    // The way in, as riley: a game card's top line opens its sheet (the league's Schedule: docs/PLAN-sport-show.md).
    const rb = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    {
      const p = rb.page;
      await p.goto(`${BASE}/league/${world.league}/schedule`, { waitUntil: "load" });
      const bug = p.locator(`[data-game-card="${world.event}"] [data-card-open]`).first();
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
    // The way in for a game you play: its season's Tonight opens the game's live view (not a show's clock).
    await p.goto(`${BASE}/show/${world.seasonId}/tonight`, { waitUntil: "load" });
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

    await p.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });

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
    check((SPORT === "mlb" ? /^(Top|Bot) \d+/ : /^(Q\d|OT|Halftime)/).test(where.trim()), `top: where the game is (${where.trim()})`);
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

    // reddit (slices 3-4): the line above the thumb brings the game thread; a few more, then the room's Reddit layer: none buried,
    // deleted or unmasked.
    // Covered until you've said where you are (the user, 2026-11-29: spoiled while setting the clock); I'm caught up shows it.
    const covered = await p.locator("[data-reddit-cover]").waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(covered && (await p.locator("[data-reddit-line]").count()) === 0, "reddit: covered until you've said where you are");
    if (covered) await p.locator("[data-reddit-cover]").click();
    const lined = await p.locator("[data-reddit-line]").waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(lined, "reddit: the line above the thumb shows the game thread");
    await p.waitForTimeout(16000);
    await p.locator("[data-sport-react]").click();
    await p.locator("[data-sport-room]").waitFor({ timeout: 10000 });
    await p.locator('[data-room-layer="reddit"]').click({ timeout: 5000 }).catch(() => {});
    const redditSaid = await p.locator("[data-room-reddit] li").allTextContents();
    check(redditSaid.length >= 2 && !redditSaid.some((t) => /buried|\[deleted\]|fuck/i.test(t)), `reddit: the room's layer, none buried, deleted or unmasked (${redditSaid.length}: ${redditSaid.slice(0, 3).join(" | ").slice(0, 160)})`);
    await shot("room-reddit");
    // Each comment stamped by the game (the user, 2026-11-29): "Q2 3:12", "Top 5", "Pre" before the first play.
    const stamps = await p.locator("[data-reddit-stamp]").allTextContents();
    check(stamps.length > 0 && stamps.every((t) => /^(Q\d|OT|Top|Bot|Pre|1st|2nd|3rd|\d)/.test(t.trim())), `reddit: each comment says the game's time (${stamps.slice(0, 3).join(", ")})`);
    // Both teams' threads (the user, 2026-11-29): a switch a side beside swearing's; hiding one leaves only the other's comments.
    const sides = await p.locator("[data-reddit-side]").evaluateAll((els) => els.map((e) => e.getAttribute("data-reddit-side")));
    check(sides.length === 2, `reddit: both teams' threads, a switch each (${sides.join(", ")})`);
    if (sides.length === 2) {
      await p.locator(`[data-reddit-side="${sides[1]}"]`).click();
      await p.waitForTimeout(600);
      const left = await p.locator("[data-room-reddit] li").allTextContents();
      check(left.every((t) => !t.includes(`r/${sides[1]}`)), `reddit: hiding r/${sides[1]} takes its comments out of the room (${left.length} left)`);
      await shot("room-reddit-side");
      // The line then brings only the side still shown.
      await p.keyboard.press("Escape");
      const other = await p.locator("[data-reddit-line]").getByText(`r/${sides[0]}`).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      const hiddenOnLine = await p.locator("[data-reddit-line]").getByText(`r/${sides[1]}`).count();
      check(other && hiddenOnLine === 0, `reddit: the line then brings r/${sides[0]}'s, none of r/${sides[1]}'s`);
      await p.locator("[data-reddit-line] button").first().click();
      await p.locator('[data-room-layer="reddit"]').click({ timeout: 10000 }).catch(() => {});
      await p.locator(`[data-reddit-side="${sides[1]}"]`).click();
    }
    // Swearing (migration 0463): Show it shows the comment as written; Hide it masks it again (alex left as before).
    if (redditSaid.some((t) => /f•••/.test(t))) {
      await p.locator('[data-reddit-swearing="hidden"]').click();
      const shownAs = await p.locator("[data-room-reddit]").getByText(/what the fuck/).waitFor({ timeout: 10000 }).then(() => true, () => false);
      await p.locator('[data-reddit-swearing="shown"]').click();
      const hiddenAgain = await p.locator("[data-room-reddit]").getByText(/what the f•••/).waitFor({ timeout: 10000 }).then(() => true, () => false);
      check(shownAs && hiddenAgain, "reddit: Show it shows swearing as written, Hide it masks it again");
    }
    await p.locator('[data-room-layer="couch"]').click();
    await p.locator("[data-sport-room-input]").fill("What a drive");
    await p.keyboard.press("Enter");
    const said = await p.locator("[data-sport-room] li", { hasText: "What a drive" }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(said, "room: what alex says lands in the game's room");
    const { rows } = await pool.query("SELECT event FROM chat_messages WHERE sports_league = $1 AND body->>'text' = $2", [world.league, "What a drive"]).catch(() => ({ rows: [] }));
    check(rows.length === 0 || rows[0].event === world.event, "room: in the game's thread");
    await shot("room");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    // Slice 2: alex's stream is behind live. Set where you are from the screen, never the score; Skip to live comes back.
    await p.locator("[data-sport-sync]").click();
    await p.locator("[data-sport-sync-sheet]").waitFor({ timeout: 10000 });
    if (SPORT === "mlb") {
      const halves = p.locator("[data-sport-half]");
      const pickHalf = (await halves.count()) > 1 ? halves.nth(1) : halves.first();
      const which = (await pickHalf.getAttribute("data-sport-half")) ?? "";
      await pickHalf.click();
      const waiting = await p.locator('[data-sport-first-pitch="waiting"]').waitFor({ timeout: 5000 }).then(() => true, () => false);
      check(waiting, `sync: picking ${which} holds the game for its first pitch, a tap at the thumb`);
      await p.waitForTimeout(600);
      await shot("sync-first-pitch");
      await p.locator('[data-sport-first-pitch="waiting"]').click();
      await p.waitForTimeout(700);
      const [half, inning] = which.split("-");
      const at = ((await p.locator("[data-sport-where]").textContent()) ?? "").trim();
      check(at === `${half === "top" ? "Top" : "Bot"} ${inning}`, `sync: at its first pitch the game is at ${which} (${at})`);
    } else {
      await p.locator('[data-sport-period="1"]').click();
      // A phone's number pad has no colon: the digits alone, the colon put in.
      await p.locator("[data-sport-clock-input]").pressSequentially("900");
      const typed = await p.locator("[data-sport-clock-input]").inputValue();
      check(typed === "9:00", `sync: 900 typed reads 9:00 (${typed})`);
      await shot("sync-clock");
      await p.locator("[data-sport-clock-set]").click();
      await p.waitForTimeout(700);
      const at = ((await p.locator("[data-sport-where]").textContent()) ?? "").trim();
      check(/^Q1 (9|10|11|12|13|14|15):\d\d$/.test(at), `sync: typing Q1 9:00 puts the game there (${at})`);
    }
    check((await p.locator('[data-sport-clock="synced"]').count()) === 1, "sync: on your own clock");
    // Behind, the line's comments are from your moment, not live's (a comment arrives when your clock reaches it).
    await p.waitForTimeout(11000);
    const lineAt = Number(await p.locator("[data-reddit-line]").getAttribute("data-reddit-at").catch(() => "NaN"));
    check(Number.isFinite(lineAt) && lineAt < world.replay.at() - 5 * 60_000, `sync: the line's comment is from your moment, not live's (${Math.round((world.replay.at() - lineAt) / 60_000)} min before live)`);
    // From the kept copy (migrations 0461-0462), read in order only as far as you've got (the stand-in gives 50 a read: half an hour of
    // this thread): the read stops near your moment, not at the end.
    const readTo = async () => (await pool.query("SELECT extract(epoch FROM read_to) * 1000 AS t, backfilled_at IS NOT NULL AS done FROM reddit_threads WHERE id = 'ztthread1'")).rows[0] ?? {};
    const early = await readTo();
    // (Football syncs back to the first quarter, far from live; baseball only a half-inning, so its read reaches nearly live: rightly.)
    if (SPORT !== "mlb") check(early.t != null && Number(early.t) < world.replay.at() - 20 * 60_000 && !early.done, `sync: the thread read only as far as you've got (${Math.round((world.replay.at() - Number(early.t)) / 60_000)} min short of live)`);
    else check(early.t != null, "sync: the thread read as far as you've got");
    check((await p.locator("[data-sport-waiting]").count()) === 1, "sync: what's still to reach you waits, said once");
    check((await p.locator("[data-sport-card-held]").count()) >= 1, "sync: your games hold their tables until you're through");
    const behindScore = await p.locator("[data-sport-score]").allTextContents();
    check(behindScore.every((x, i) => Number(x) <= Number(shown[i])), `sync: the score at your moment is never ahead of live (${behindScore.join("-")}, live ${shown.join("-")})`);
    await wide("synced");
    await shot("synced");
    if (SPORT !== "mlb") {
      // Further in (Q2 2:00): the read goes on, a "more" piece at a time (/api/morechildren), to just past you.
      await p.locator("[data-sport-sync]").click();
      await p.locator('[data-sport-period="2"]').click();
      await p.locator("[data-sport-clock-input]").fill("2:00");
      await p.locator("[data-sport-clock-set]").click();
      await p.waitForTimeout(25000);
      const later = await readTo();
      check(world.reddit.asked.includes("/api/morechildren") && Number(later.t) > Number(early.t), `sync: further in, the read goes on a piece at a time (${Math.round((Number(later.t) - Number(early.t)) / 60_000)} min more)`);
      // Nobody watching: the read pauses (no asks of Reddit's thread while the view's closed).
      await p.goto(`${BASE}/league/${world.league}/schedule`, { waitUntil: "load" });
      const asks = world.reddit.asked.filter((x) => x.startsWith("/comments/") || x === "/api/morechildren").length;
      await p.waitForTimeout(25000);
      const after = world.reddit.asked.filter((x) => x.startsWith("/comments/") || x === "/api/morechildren").length;
      check(after === asks, `sync: nobody watching, the read pauses (${after - asks} asks while closed)`);
      await p.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });
      // Back on your clock, near live now: Skip to live from the clock's sheet.
      await p.locator("[data-sport-sync]").click({ timeout: 30000 });
      await p.locator("[data-sport-live]").click({ timeout: 10000 });
    } else await p.locator("[data-sport-skip]").click();
    await p.waitForTimeout(500);
    check((await p.locator('[data-sport-clock="live"]').count()) === 1, "sync: Skip to live is live again");
    await p.locator("[data-sport-live-top] button[aria-label='Close']").click();
    await p.waitForTimeout(600);
    check((await p.locator("[data-sport-live-top]").count()) === 0 && !/page=live/.test(p.url()), "back: Close closes the view");
    check(b.errors.length === 0, `no page errors${b.errors.length ? `: ${b.errors.slice(0, 3).join(" | ")}` : ""}`);

    // Watching it as if live (riley): nothing of the game shows until a way in is chosen; From the start runs your own clock.
    const later = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    try {
      const q = later.page;
      const rec = await q.request.post(`${BASE}/api/sports/recordings`, { data: { game: world.event, league: world.league, on: true }, headers: { origin: BASE, ...world.headers } });
      check(rec.ok(), `as if live: riley watches it as if live (${rec.status()})`);
      await q.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });
      const asked = await q.locator("[data-sport-start]").waitFor({ timeout: 30000 }).then(() => true, () => false);
      const blank = (await q.locator("[data-sport-score]").allTextContents()).every((t) => t.trim() === "–");
      check(asked && blank, "as if live: it asks how you're watching first, no score shown");
      check((await q.locator("[data-sport-feed], [data-sport-cards]").count()) === 0, "as if live: no plays and no tables before you choose");
      await q.waitForTimeout(900);
      await q.screenshot({ path: path.join(OUT, "as-if-live.png") });
      await q.locator('[data-sport-way="start"]').click();
      await q.waitForTimeout(800);
      check((await q.locator('[data-sport-clock="synced"]').count()) === 1, "as if live: From the start runs your own clock");
      const atStart = (await q.locator("[data-sport-score]").allTextContents()).join("-");
      check(atStart === "0-0", `as if live: from the start it's 0-0 (${atStart})`);
      await q.screenshot({ path: path.join(OUT, "from-the-start.png") });
      check(later.errors.length === 0, `as if live: no page errors${later.errors.length ? `: ${later.errors.slice(0, 3).join(" | ")}` : ""}`);
    } finally {
      await later.close();
    }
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
