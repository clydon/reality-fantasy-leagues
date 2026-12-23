// Dev-only check of a sport's live view (docs/PLAN-live-view.md slice 1; src/new/sports/live-view.tsx), on sport-live-fixture.js's
// replayed NFL game (the ZT 49ers and Cardinals, `--into` minutes past the first play, in real time), signed in as alex, at --width:
// Brought up to the watch along's overview 2026-12-22 (lane 6 part 61: it looked for the 60/40 split and a sheet that became the matchup).
//   way in    the league's Schedule, as riley (no game on it): the game's card opens its matchup; Watch along is there while it's on, and
//             opens the live view; as alex (a Pick'em on it): the bug opens its season's Tonight, whose watch button opens it too
//   top       both sides' scores are the replay's at that moment (the app's own sport code works out what to expect); where the game
//             is (a quarter and its clock); Live
//   bar       a pin for every score so far
//   cards     alex's Pick'em on the game as a card (its name, alex's place)
//   strip     the sport's strip under the score (live-strip.tsx): football's field and its line of scrimmage, baseball's count
//   split     as it opens the chat has most of the phone, under your games and the field; Plays opens the top for a look
//   feed      every play, newest first, by default; Just the scores narrows it to the scores, and back
//   chat      (behind live) Reddit's game threads come into the chat, stamped by the game; the filter hides a side, Reddit or swearing (a dot
//             while something's left out); the live calls button is disabled and says they're coming; what alex says lands in it
//   back      Back closes the view onto the sheet's page; nothing wider than the screen; no page errors
//   sync      (slice 2) alex's stream is behind: football types Q1 9:00, baseball picks a half-inning and taps at its first pitch; the
//             game goes there on alex's own clock, what's still to reach them waits, the cards hold their tables; Skip to live
//   as if     riley watching it as if live (POST /api/sports/recordings): asked how first, nothing shown; From the start is 0-0
// Shots (--out, else the temp folder): way-in, season-tonight, live, scores, chat-filter, live-calls, chat, sync-clock or sync-first-pitch, synced,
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
      const plate = p.locator("[data-matchup-watch]").first();
      const offered = await plate.waitFor({ timeout: 15000 }).then(() => true, () => false);
      check(hasBug && offered, "way in: the game's matchup offers Watch along while it's on");
      await p.screenshot({ path: path.join(OUT, "way-in.png") });
      if (offered) await plate.click();
      const opened = await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 }).then(() => true, () => false);
      check(opened && /page=live/.test(p.url()), "way in: Watch along opens the live view");
      await rb.close();
    }
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    const p = b.page;
    // The dev server's badge sits on the chat's filter at the bottom left (production has none).
    await p.context().addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(s);
      });
    });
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

    // The view, once the first answer's in. The first time in it opens on Watch from (BACKLOG 306, the user's answer 3), Go live one
    // row under it: nothing of the game until you choose.
    await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 });
    const from = await p.locator("[data-watch-from]").waitFor({ timeout: 30000 }).then(() => true, () => false);
    check(from && (await p.locator("[data-sport-score]").allTextContents()).every((t) => !/\d/.test(t)), "first time in: Watch from, no score shown");
    if (from) await p.locator('[data-watch-other="live"]').click();
    // Going live shows the score: it asks first (BACKLOG 471).
    if (from) await p.getByRole("button", { name: "Show it" }).click();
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
    // As it opens: your games over the field, the chat with the most of the phone.
    const shareOf = async () => {
      const top = await p.locator("[data-sport-top]").boundingBox();
      const chat = await p.locator("[data-sport-chat]").boundingBox();
      return top && chat ? top.height / (top.height + chat.height) : 0;
    };
    const opens = await shareOf();
    check(opens > 0.1 && opens < 0.5, `split: the chat has most of the phone as it opens (the top ${Math.round(opens * 100)}%)`);
    // The strip under the score (live-strip.tsx): football's field with its line of scrimmage, baseball's count.
    const strip = SPORT === "mlb" ? "baseball" : "football";
    check((await p.locator(`[data-sport-strip="${strip}"]`).count()) === 1, `strip: the ${strip === "baseball" ? "diamond" : "field"} under the score`);
    if (strip === "football") {
      const down = ((await p.locator("[data-sport-down]").textContent({ timeout: 1000 }).catch(() => "")) ?? "").trim();
      check((await p.locator("[data-sport-los]").count()) === 1 && (!down || /^(1st|2nd|3rd|4th) & (\d+|Goal)$/.test(down)), `strip: the line of scrimmage, and the down (${down || "none: a kick"})`);
    } else {
      const count = ((await p.locator("[data-sport-count]").textContent()) ?? "").trim();
      check(/^[0-3]–[0-2]$/.test(count), `strip: the count (${count})`);
    }
    await wide("live");
    await shot("live");
    // The Plays door: your games' cards and the plays, the top opened for a look.
    await p.locator('[data-sport-door="plays"]').click();
    await p.waitForTimeout(900);
    const looking = await shareOf();
    check(looking > opens + 0.2, `split: Plays opens the top (${Math.round(looking * 100)}%)`);
    const card = await p.locator("[data-sport-card], [data-sport-line]").filter({ hasText: /Pick.em/ }).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(card, "cards: alex's Pick'em on the game is a card");
    // The feed opens on every play (the user, 2026-11-29); Just the scores narrows it to the scores, and back.
    const every = await p.locator("[data-sport-feed] [data-sport-play]").count();
    check(every > scoredSoFar, `feed: every play by default (${every})`);
    await shot("plays");
    await p.locator("[data-sport-all]").click();
    const lines = await p.locator("[data-sport-feed] [data-sport-play][data-scored]").count();
    check(lines >= 1 && Math.abs(lines - scoredSoFar) <= 1 && (await p.locator("[data-sport-feed] [data-sport-play]").count()) === lines, `feed: Just the scores, the scores as lines (${lines})`);
    await shot("scores");
    await p.locator("[data-sport-all]").click();
    check((await p.locator("[data-sport-feed] [data-sport-play]").count()) >= every, "feed: and back to every play"); // (more, when one came in meanwhile)

    // The same door shuts the look: the chat has the phone again.
    await p.locator('[data-sport-door="plays"]').click();
    await p.waitForTimeout(700);
    check((await shareOf()) < looking - 0.2, "split: Plays again gives the chat back its space");

    // The game button beside Send: Make a game on the rest of it (docs/PLAN-make-a-game.md step 4; it said "Coming soon" before).
    await p.locator("[data-live-calls]").click({ force: true });
    const made = await p.locator(`[data-make-game="${world.event}"]`).waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(made, "chat: the game button opens Make a game on this game");
    await p.waitForTimeout(400);
    await shot("live-calls");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(500);
    // What alex says lands in the chat, on the right, stamped.
    await p.locator("[data-sport-chat-input]").fill("What a drive");
    await p.keyboard.press("Enter");
    const said = await p.locator("[data-chat-mine]", { hasText: "What a drive" }).waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(said, "chat: what alex says lands in the chat, as theirs");
    const { rows } = await pool.query("SELECT sports_event FROM chat_messages WHERE sports_league = $1 AND text = $2 ORDER BY created_at DESC LIMIT 1", [world.league, "What a drive"]).catch(() => ({ rows: [] }));
    check(rows.length === 1 && rows[0].sports_event === world.event, "chat: in the game's thread");
    await wide("chat");
    await shot("chat");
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
      check(/^Q1 (9:0\d|8:5\d)$/.test(at), `sync: typing Q1 9:00 puts the game there, the header on your screen's clock (${at})`);
    }
    check((await p.locator('[data-sport-clock="synced"]').count()) === 1, "sync: on your own clock");
    // Behind, the chat's comments are from your moment, not live's: those said while live go out of sight, and new ones arrive
    // when your clock reaches them.
    await p.waitForTimeout(11000);
    const ats = (await p.locator("[data-sport-chat] [data-chat-reddit]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-reddit-at"))))).filter(Number.isFinite);
    const newest = ats.length ? Math.max(...ats) : NaN;
    check(Number.isFinite(newest) && newest < world.replay.at() - 5 * 60_000, `sync: the chat's comments are from your moment, not live's (the newest ${Math.round((world.replay.at() - newest) / 60_000)} min before live)`);
    // From the kept copy (migrations 0461-0462), read in order only as far as you've got (the stand-in gives 50 a read: half an hour of
    // this thread): the read stops near your moment, not at the end.
    const readTo = async () => (await pool.query("SELECT extract(epoch FROM read_to) * 1000 AS t, backfilled_at IS NOT NULL AS done FROM reddit_threads WHERE id = 'ztthread1'")).rows[0] ?? {};
    const early = await readTo();
    // (Football syncs back to the first quarter, far from live; baseball only a half-inning, so its read reaches nearly live: rightly.)
    if (SPORT !== "mlb") check(early.t != null && Number(early.t) < world.replay.at() - 20 * 60_000 && !early.done, `sync: the thread read only as far as you've got (${Math.round((world.replay.at() - Number(early.t)) / 60_000)} min short of live)`);
    else check(early.t != null, "sync: the thread read as far as you've got");
    // On your own clock (a replay's comments are hours older than now, and live, a comment shows as it's posted: reddit-delay.ts, so the
    // stand-in's thread can only be read behind live). The chat (the user, 2026-11-29): Reddit's game threads come into it a comment at a time, none buried, deleted or unmasked.
    const reddit = p.locator("[data-sport-chat] [data-chat-reddit]");
    const came = await reddit.first().waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(came, "chat: Reddit's game thread comes into the chat");
    await p.waitForTimeout(16000);
    const redditSaid = await reddit.allTextContents();
    check(redditSaid.length >= 2 && !redditSaid.some((t) => /buried|\[deleted\]|fuck/i.test(t)), `chat: Reddit's comments, none buried, deleted or unmasked (${redditSaid.length}: ${redditSaid.slice(0, 3).join(" | ").slice(0, 160)})`);
    // Each stamped by the game (the user, 2026-11-29): "Q2 3:12", "Top 5", "Pre" before the first play.
    const stamps = await p.locator("[data-sport-chat] [data-reddit-stamp]").allTextContents();
    check(stamps.length > 0 && stamps.every((t) => /^(Q\d|OT|Top|Bot|Pre|1st|2nd|3rd|\d)/.test(t.trim())), `chat: each comment says the game's time (${stamps.slice(0, 3).join(", ")})`);

    // The filter: whose threads (both teams', a chip each), Reddit on or off, swearing; a dot while something's left out.
    await p.locator("[data-chat-filter]").click();
    await p.locator("[data-chat-filter-panel]").waitFor({ timeout: 5000 });
    const sides = await p.locator("[data-reddit-side]").evaluateAll((els) => els.map((e) => e.getAttribute("data-reddit-side")));
    check(sides.length === 2, `filter: both teams' threads, a chip each (${sides.join(", ")})`);
    await p.waitForTimeout(400);
    await shot("chat-filter");
    if (sides.length === 2) {
      await p.locator(`[data-reddit-side="${sides[1]}"]`).click();
      await p.waitForTimeout(600);
      check((await p.locator(`[data-sport-chat] [data-chat-reddit="${sides[1]}"]`).count()) === 0, `filter: hiding r/${sides[1]} takes its comments out of the chat`);
      check((await p.locator("[data-chat-filtered]").count()) === 1, "filter: the button's dot says something's left out");
      await p.locator("[data-chat-filter]").click();
      const before = await p.locator(`[data-sport-chat] [data-chat-reddit="${sides[0]}"]`).count();
      const more = await p.waitForFunction(([sub, n]) => document.querySelectorAll(`[data-sport-chat] [data-chat-reddit="${sub}"]`).length > n, [sides[0], before], { timeout: 60000 }).then(() => true, () => false);
      check(more && (await p.locator(`[data-sport-chat] [data-chat-reddit="${sides[1]}"]`).count()) === 0, `filter: the chat then brings r/${sides[0]}'s, none of r/${sides[1]}'s`);
      await p.locator("[data-chat-filter]").click();
      await p.locator(`[data-reddit-side="${sides[1]}"]`).click();
      await p.waitForTimeout(300);
      check((await p.locator("[data-chat-filtered]").count()) === 0, `filter: showing r/${sides[1]} again takes the dot off`);
    }
    await p.locator('[data-chat-switch="reddit"]').click();
    await p.waitForTimeout(400);
    check((await p.locator("[data-sport-chat] [data-chat-reddit]").count()) === 0 && (await p.locator("[data-chat-filtered]").count()) === 1, "filter: Reddit off takes its comments out, the dot on");
    await p.locator('[data-chat-switch="reddit"]').click();
    await p.waitForTimeout(400);
    check((await p.locator("[data-sport-chat] [data-chat-reddit]").count()) > 0 && (await p.locator("[data-chat-filtered]").count()) === 0, "filter: Reddit on brings them back, the dot off");
    // Swearing (migration 0463): shown as written, then masked again (alex left as before).
    if (redditSaid.some((t) => /f•••/.test(t))) {
      await p.locator('[data-chat-switch="swearing"]').click();
      const shownAs = await p.locator("[data-sport-chat]").getByText(/what the fuck/).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
      await p.locator('[data-chat-switch="swearing"]').click();
      const hiddenAgain = await p.locator("[data-sport-chat]").getByText(/what the f•••/).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
      check(shownAs && hiddenAgain, "filter: swearing shown as written, then masked again");
    }
    await p.locator("[data-chat-filter]").click();
    check((await p.locator("[data-sport-waiting]").count()) === 0, "sync: no count of the plays still to come (the user, 2026-11-29: the clock button goes live)");
    await p.locator('[data-sport-door="plays"]').click();
    await p.waitForTimeout(900);
    const row = p.locator("[data-sport-line]").filter({ hasText: /Pick.em/ }).first();
    if (await row.count()) await row.click();
    await p.waitForTimeout(600);
    check((await p.locator("[data-sport-card]").filter({ hasText: /Pick.em/ }).count()) === 1, "sync: alex's Pick'em opens to its card");
    await shot("synced-card");
    await p.locator('[data-sport-door="plays"]').click();
    await p.waitForTimeout(500);
    const behindScore = await p.locator("[data-sport-score]").allTextContents();
    check(behindScore.every((x, i) => Number(x) <= Number(shown[i])), `sync: the score at your moment is never ahead of live (${behindScore.join("-")}, live ${shown.join("-")})`);
    await wide("synced");
    await shot("synced");
    // Leaving the app and coming back (the user, 2026-11-29): your clock runs on as if you'd never left. The page frozen as a
    // phone freezes an app in the background, then again across a reload (the phone closed it): your moment moves by the time away.
    const momentNow = async () => Number(await p.locator("[data-sport-live-top]").getAttribute("data-sport-moment"));
    const cdp = await p.context().newCDPSession(p);
    const [m1, w1] = [await momentNow(), Date.now()];
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    await new Promise((r) => setTimeout(r, 12000));
    await cdp.send("Page.setWebLifecycleState", { state: "active" });
    await p.waitForTimeout(300);
    const [m2, w2] = [await momentNow(), Date.now()];
    check(Math.abs(m2 - m1 - (w2 - w1)) < 2500, `away: back from the background, your clock ran on (${Math.round((m2 - m1) / 1000)} s in ${Math.round((w2 - w1) / 1000)} s away)`);
    await p.reload({ waitUntil: "load" });
    await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 30000 });
    const [m3, w3] = [await momentNow(), Date.now()];
    check(Math.abs(m3 - m1 - (w3 - w1)) < 2500, `away: reopened, still on your clock, as far on as the time away (${Math.round((m3 - m1) / 1000)} s in ${Math.round((w3 - w1) / 1000)} s)`);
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
    } else {
      await p.locator("[data-sport-sync]").click();
      await p.locator("[data-sport-live]").click({ timeout: 10000 });
    }
    // From your own clock Skip to live asks in place first (348 g): Go live.
    if (await p.locator("[data-sport-live-go]").waitFor({ timeout: 2000 }).then(() => true, () => false)) await p.locator("[data-sport-live-go]").click();
    await p.waitForTimeout(500);
    check((await p.locator('[data-sport-clock="live"]').count()) === 1, "sync: Skip to live is live again");
    await p.locator("[data-sport-live-top] button[aria-label='Close']").click();
    await p.waitForTimeout(600);
    check((await p.locator("[data-sport-live-top]").count()) === 0 && !/page=live/.test(p.url()), "back: Close closes the view");
    check(b.errors.length === 0, `no page errors${b.errors.length ? `: ${b.errors.slice(0, 3).join(" | ")}` : ""}`);

    // Watching it as if live (riley): nothing of the game shows until you start; Watch from, set to kickoff, runs your own clock
    // (BACKLOG 306: the game clock up front).
    const later = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    try {
      const q = later.page;
      const rec = await q.request.post(`${BASE}/api/sports/recordings`, { data: { game: world.event, league: world.league, on: true }, headers: { origin: BASE, ...world.headers } });
      check(rec.ok(), `as if live: riley watches it as if live (${rec.status()})`);
      await q.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });
      const asked = await q.locator("[data-watch-from]").waitFor({ timeout: 30000 }).then(() => true, () => false);
      const blank = (await q.locator("[data-sport-score]").allTextContents()).every((t) => t.trim() === "–");
      check(asked && blank, "as if live: it opens on Watch from, no score shown");
      check((await q.locator("[data-sport-feed], [data-sport-cards]").count()) === 0, "as if live: no plays and no tables before you choose");
      await q.waitForTimeout(900);
      await q.screenshot({ path: path.join(OUT, "as-if-live.png") });
      await q.locator('[data-play="watch-from"]').click();
      await q.waitForTimeout(800);
      check((await q.locator('[data-sport-clock="synced"]').count()) === 1, "as if live: Watch from kickoff runs your own clock");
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
