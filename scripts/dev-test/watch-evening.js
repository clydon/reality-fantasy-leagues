/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: one evening in a show's watch along on the real page, tapped through as a person would, its hours moved on by the phone's own clock (the drawing's walk is
// watch-lab-walk.js; every state of the top on its own is watch-where-look.js). A recording they can skip the ads in:
//   start to end    started with the television, something said, the breaks skipped (and one skip taken back), the last of it, "Not over yet?" and the results
//   a paused hour   stopped for an hour: the same number, nothing covered
//   a reload        the phone loads the page again half a minute later: where they were, and going
//   part way        gone eight minutes: asked where they are where the talk would go on, and back to where they were
//   asleep          nobody's touched it for 21 minutes: all of it's covered, their games too, nothing of the episode on the page; where they left off is a tap, and so is somewhere else
//   friends         while they're away it's since the minute they left, by what the couch is told
//
//   BASE=http://localhost:3049 node scripts/dev-test/watch-evening.js [--width=412] [--height=760] [--out=<dir>]
//
// Needs the app on BASE on its own local database; night-fixture.js's couch is made on it and taken away after. About three minutes. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const along = require("./show-where");
const night = require("./night-fixture");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const [W, H, OUT] = [Number(arg("width", "412")), Number(arg("height", "760")), arg("out", null)];
const EP = 6, MIN = 60_000;
let failed = 0;
const is = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const fx = await night.up(pool, { phase: "results", moves: "set" });
  let b = null;
  try {
    b = await open({ user: "zt_nd_jordan", pass: "zt-pass-12345", width: W, height: H });
    const p = b.page;
    p.setDefaultTimeout(20_000);
    await p.clock.install({ time: Date.now() });
    const seen = (sel) => p.locator(sel).filter({ visible: true });
    const has = async (sel) => (await seen(sel).count()) > 0;
    const text = async (sel) => (await seen(sel).first().innerText().catch(() => "(none)")).replace(/\s+/g, " ").trim();
    const shot = async (name) => OUT && p.screenshot({ path: path.join(OUT, `${name}-${W}.png`) });
    /** The evening goes on this long, with the phone left alone. */
    const on = async (ms) => {
      await p.clock.fastForward(ms);
      await p.waitForTimeout(900);
    };
    const near = (a, want, by = 6) => Math.abs(a - want) <= by;
    const url = `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${EP}`;
    const said = async () => (await pool.query("SELECT at_ms, text FROM chat_messages WHERE season_id = $1 AND user_id = $2 AND said_in = 'watch' ORDER BY created_at", [fx.seasonId, fx.users.jordan])).rows;

    // ---- start to end ----
    await p.goto(url, { waitUntil: "load", timeout: 180_000 });
    await seen("[data-start]").first().waitFor({ timeout: 90_000 });
    is((await p.locator("[data-watch-start] [data-copy]").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()).join("; ") === "None; I have to watch them; I can skip them", "the start asks about the ads in three answers");
    await along.start(p, { copy: "rec" });
    is(near(await along.secs(p), 0, 5), "started with the television, from nothing", await along.secs(p));
    await on(5 * MIN);
    const five = await along.secs(p);
    is(near(five, 300), "five minutes on, it's five minutes in", mmss(five));
    await seen("[data-watch-say]").fill("Here we go");
    await seen("[data-watch-send]").click();
    await p.waitForTimeout(1500);
    const mine = await said();
    is(mine.length === 1 && near(mine[0].at_ms / 1000, five, 15), "what they say is kept at the minute of their own recording", mine);
    await on(3 * MIN);
    await seen("[data-skipped]").click();
    await p.waitForTimeout(600);
    const skipped = await along.secs(p);
    is(skipped > five + 180 + 90 && skipped < five + 180 + 260, "Skipped ads: on by about a break", [mmss(five + 180), mmss(skipped)]);
    await shot("1-skipped");
    // (A button that's just changed doesn't hear a tap for most of a second.)
    await p.waitForTimeout(1000);
    await seen("[data-late-undo]").first().click();
    await p.waitForTimeout(600);
    is(near(await along.secs(p), five + 180, 12), "...and Undo is where they were", mmss(await along.secs(p)));
    await on(1500);
    await seen("[data-skipped]").click();
    await p.waitForTimeout(600);
    const again = await along.secs(p);
    is(near(again, skipped, 20), "skipped after all: the same again", [mmss(skipped), mmss(again)]);

    // ---- a paused hour ----
    await on(20_000);
    await along.pause(p);
    const held = await along.secs(p);
    await shot("2-paused");
    await on(60 * MIN);
    is((await along.secs(p)) === held && (await has("[data-stopped]")) && !(await has("[data-away]")), "stopped for an hour: the same number, and nothing covered", [held, await along.secs(p)]);
    await along.go(p);
    await on(MIN);
    is(near(await along.secs(p), held + 61), "Watch, and it goes on from there", [mmss(held), mmss(await along.secs(p))]);

    // ---- a reload ----
    const before = await along.secs(p);
    await p.clock.fastForward(30_000);
    await p.reload({ waitUntil: "load" });
    await seen("[data-watch-head]").waitFor({ timeout: 60_000 });
    await p.waitForTimeout(2500);
    is(near(await along.secs(p), before + 33, 12) && !(await has("[data-stopped]")) && !(await has("[data-gone]")), "the page loaded again: where they are by now, and going", [mmss(before), mmss(await along.secs(p))]);

    // ---- part way ----
    const left = await along.secs(p);
    await p.goto(`${BASE}/home`, { waitUntil: "load" });
    await p.clock.fastForward(8 * MIN);
    await p.goto(url, { waitUntil: "load" });
    await seen("[data-gone]").waitFor({ timeout: 60_000 });
    await p.waitForTimeout(800);
    await shot("3-gone");
    is(/last here at/i.test(await text("[data-gone]")) && (await has("[data-gone-to=back]")) && (await has("[data-gone-to=now]")), "gone eight minutes: it asks where they are", await text("[data-gone]"));
    await seen("[data-gone-to=back]").click();
    await p.waitForTimeout(900);
    is(near(await along.secs(p), left, 12) && !(await has("[data-gone]")), "Back to it: where they were", [mmss(left), mmss(await along.secs(p))]);

    is(/put your tv at/i.test(await text("[data-stopped]")), "...and it waits there till their television's put there too", await text("[data-stopped]"));
    await along.go(p);

    // ---- asleep ----
    await on(MIN);
    await along.pause(p);
    await along.go(p);
    const nodded = await along.secs(p);
    await on(21 * MIN);
    is(await has("[data-away]"), "nobody's touched it for 21 minutes: it's all covered");
    await shot("4-asleep");
    const cover = await seen("[data-away]").innerText();
    is(!/Couch Cup|Lineup League|Pool Party|Here we go/.test(cover) && !(await has("[data-talk]")) && !(await has("[data-night]")), "...their games and the talk too", cover.replace(/\s+/g, " "));
    const mark = await text("[data-last]");
    is(near(mark.split(":").map(Number).reduce((t, x) => t * 60 + x, 0), nodded, 12), "it says where they were last here", [mark, mmss(nodded)]);
    const told = (await pool.query("SELECT clock_ms, running_since FROM watch_sessions s JOIN watch_session_people w ON w.session_id = s.id WHERE s.season_id = $1 AND w.user_id = $2 ORDER BY w.seen_at DESC LIMIT 1", [fx.seasonId, fx.users.jordan])).rows[0] ?? null;
    console.log(`  the couch is told: ${told ? `${mmss(told.clock_ms / 1000)}, ${told.running_since ? "going" : "stopped"}` : "nothing"}`);
    await seen("[data-other-time]").click();
    await seen('[role="dialog"] [data-where]').waitFor();
    await p.waitForTimeout(600);
    is(/left off|you were/i.test(await text("[data-slider-mark]")), "Somewhere else: the clock's sheet, with its mark where they left off", await text("[data-slider-mark]"));
    await shot("5-asleep-where");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(600);
    is(await has("[data-away]"), "put away without a word, it's still covered");
    await seen("[data-back-to]").click();
    await p.waitForTimeout(900);
    is(near(await along.secs(p), nodded, 12) && !(await has("[data-away]")), "Back to it: from there", [mmss(nodded), mmss(await along.secs(p))]);

    // ---- the end ----
    await along.over(p);
    await p.waitForTimeout(800);
    await shot("6-ended");
    is((await has("[data-results]")) && /ended/i.test(await text("[data-ended]")), "the end: it says so, with the results behind one button", await text("[data-ended]"));
    await seen("[data-not-over]").click();
    await p.waitForTimeout(700);
    is(!(await has("[data-ended]")) || (await has('[role="dialog"] [data-where]')), "Not over yet? is a way on");
    if (await has('[role="dialog"] [data-where]')) await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    await along.over(p);
    await seen("[data-results]").click();
    // (Every Reveal asks first, whichever door it's opened from: reveal.tsx useRevealAsk.)
    const yes = seen("[data-step-guard-yes], [data-watched-sheet] [data-reveal-yes]");
    await yes.waitFor({ timeout: 10_000 }).then(() => yes.click(), () => is(false, "See the results asks whether it's been seen, as every Reveal does"));
    await p.waitForURL((u) => !/page=watch/.test(u.href) || /reveal|recap/.test(u.href), { timeout: 20_000 }).catch(() => {});
    await p.waitForTimeout(2500);
    await shot("7-results");
    is(!(await has("[data-watch-head]")), "See the results: out of the watch along, and into them", p.url());
    const errors = [...new Set(b.errors)].filter((e) => !/favicon/.test(e) && !/409.*score-it/.test(e)); // (Its show has no rulebook to score by.)
    is(!errors.length, "nothing the page complained of", errors.slice(0, 3).join(" | "));
  } catch (e) {
    failed++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
    await b?.page.screenshot({ path: path.join(OUT ?? ".", "stopped-here.png") }).catch(() => {});
  } finally {
    await b?.close();
    await night.down(pool);
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "ALL RIGHT");
  process.exit(failed ? 1 : 0);
})();
