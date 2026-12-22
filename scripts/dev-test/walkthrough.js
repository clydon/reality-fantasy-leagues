// Dev-only: a human-like walkthrough. Scenarios a person would play out on a phone (390 by default), mistakes and second
// thoughts included: a mis-tap, the phone's Back mid-way, Escape or a tap outside a sheet, closing something half-done. Each step
// says what someone would naturally expect and records what happened (where the page went, the history Back would use, the
// sheets open, any message on screen, the scroll, page errors) with a screenshot, so a fixing session can work from the notes.
// Where a step's expectation can be read from the page it gets a verdict ("as expected" / "NOT as expected"); the rest say
// "look" (judge from the shot). Not a pass/fail check: it never stops at a surprise, it writes it down.
//
//   node scripts/dev-test/walkthrough.js [--world=show,sports] [--only=<scenario ids, comma-separated>] [--width=390]
//                                        [--out=<dir>] [--keep]
//
// Writes <out>/walkthrough.md (a table a scenario) and <out>/walkthrough.json, and the shots beside them (default out: the temp
// folder's walkthrough/). Worlds:
//   show    new-fixture.js's couch ("ZT Survivor 51", alex), Episode 6 put on air 30 minutes ago; puts the air time back after.
//   sports  sport-week-world.js's stand-in leagues (football/zt-week, baseball/zt-week) on the same couch.
//   more    (round 3, not in the default) the hub, a show's Games tab, Start a game's later steps and the reveal: alex, and sam
//           two episodes behind; puts sam's reveals back after.
//   late    (round 6, not in the default; BACKLOG 306) coming to a game's watch along late or after: sport-live-fixture.js's
//           recorded NFL game with Reddit, first on now (riley 40 minutes behind), then over an hour ago (sam from the start,
//           alex for what happened, riley back after leaving at halftime). Its own couch (the fixture brings new-fixture's up again).
//   watch   (round 19, not in the default) a watch along's every made game and the human guards: sport-live-fixture's game on now
//           in the 2nd quarter, the couch on production's three seasons of 2026-12-03; every square of Make a game made and undone,
//           double taps, a slow network, mis-taps, Back, a call and a pick end to end, someone behind live, then the game jumped on.
//   pickem  (round 21, not in the default) a week's Pick'em: pickem-week-world.js (the stand-in football league mid-week, alex's
//           week Pick'em started); Joanna from a reminder, Andrew from This week's card, Conor looking for records and injuries.
//   busy    (the couch-quiet round, 2026-12-06, not in the default) busy-couch-world.js: the couch on Survivor with seven football
//           games piled up (three meant solo), chats in them, a game on now; Joanna (casey, Survivor only), Andrew (riley) on game
//           night, Conor (alex) with a pile of games: the hub's feed and a league's front page.
//   spoil   (2026-12-07, not in the default) no scores spoiled walking in: results-world.js --clinch (tonight's two games final hours
//           ago, alex's picks on them) with Eagles at Jets on now; Conor (alex) before watching his recording, Andrew (riley) 20
//           minutes behind the Jets. A `spoiled` check lists what reads as a result in each first view.
//   matchup (the redesign's matchup screen, round 2, 2026-12-19, not in the default) Casey on redesign-map-world.js's Cowboys at
//           Giants: double taps on a team and Take back, a mis-tap, Back, a slow network, a quick change, a locked question.
//           Needs that world up (the redesign lane's); takes back all she does.
//   create  (2026-12-07, not in the default) the ways to make a game, as people try them: a show's Start a game (an over/under on
//           votes, a yes/no of your own, Describe, a fantasy league's scoring), its watch along's Make a game (an over/under on a
//           number nobody counts) and a sports league's Start a game and Make a game. new-fixture's couch, then sport-week-world's.
//   diy     (the DIY round's baseline, 2026-12-13, not in the default) doing it all yourself, nobody's automation there: run it
//           against a dev server whose bot is away (LLM_BROWSER_API_URL blank). Episode 6 aired last night with nothing in: Joanna
//           (jordan, a plain player) wants her results, Sam (behind) looks in, Riley (a Game admin) enters who went home, Joanna
//           fills in the full results by copy and paste (wrong, half and whole pastes), a wrong result flagged with nobody in
//           charge, a write-up, Describe with the bot away, and a brand-new show (fake-listings.js) got ready by hand. ChatGPT is
//           a stand-in page and the clipboard a stand-in in the page; the pasted answers are made from each question's skeleton.
// Needs the dev server (BASE) running this checkout and the local database. Rows: new-fixture's couch and the sports world's,
// brought up and taken down (--keep leaves them); alex's live results, comments and watch sessions on Episode 6 are removed.
// Never run beside another check on new-fixture's couch. Add a scenario by adding an entry to SCENARIOS.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const world = require("./sport-week-world");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "walkthrough"));
const WORLDS = arg("world", "show,sports").split(",");
const ONLY = arg("only", "") ? arg("only", "").split(",") : null;
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("walkthrough runs against a local database only");

// ---------------------------------------------------------------------------------------------------------------------------
// The recorder.

/** What's on the page now, as a person would notice it. */
async function observe(p) {
  return p
    .evaluate(() => {
      const vis = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
      };
      const text = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
      const dialogs = [...document.querySelectorAll("[role=dialog]")]
        .filter(vis)
        .map((d) => (d.getAttribute("aria-label") || text(d.querySelector("h1,h2,h3,[id$=title]")) || text(d).slice(0, 40)).slice(0, 60));
      const heads = [...document.querySelectorAll("h1,h2")].filter(vis).slice(0, 3).map((h) => text(h).slice(0, 50));
      const toasts = [...document.querySelectorAll("[role=status],[role=alert],[data-toast],[data-sonner-toast]")]
        .filter(vis)
        .map((t) => text(t).slice(0, 90))
        .filter(Boolean);
      return { path: location.pathname + location.search, hist: history.length, scrollY: Math.round(scrollY), dialogs, heads, toasts, wide: document.documentElement.scrollWidth - innerWidth };
    })
    .catch((e) => ({ path: p.url().replace(/^https?:\/\/[^/]+/, ""), hist: 0, scrollY: 0, dialogs: [], heads: [], toasts: [], wide: 0, err: String(e).slice(0, 80) }));
}

/** What changed, in words. */
function describe(a, b) {
  const out = [];
  out.push(a.path === b.path ? `stayed on ${short(a.path)}` : `went to ${short(a.path)}`);
  out.push(a.dialogs.length ? `open: ${a.dialogs.map((d) => `"${d}"`).join(", ")}` : "no sheet open");
  if (a.toasts.length) out.push(`says: ${a.toasts.map((t) => `"${t}"`).join(", ")}`);
  if (a.hist !== b.hist) out.push(`history ${b.hist}→${a.hist}`);
  if (Math.abs(a.scrollY - b.scrollY) > 40) out.push(`scroll ${b.scrollY}→${a.scrollY}`);
  if (a.wide > 1) out.push(`${a.wide}px wider than the screen`);
  return out.join("; ");
}
const short = (u) => u.replace(/\/show\/[0-9a-f-]{36}/, "/show/<s51>").replace(/\/league\//, "/league/");

const results = [];
let shotN = 0;

/** One scenario: steps run in order; a step that can't find its control ends the scenario with that written down. */
async function scenario(id, title, why, b, steps) {
  if (ONLY && !ONLY.includes(id)) return;
  const sc = { id, title, why, steps: [] };
  results.push(sc);
  console.log(`\n== ${id}: ${title}`);
  const p = b.page;
  let errs = b.errors.length;
  for (const st of steps) {
    const before = await observe(p);
    let failed = null;
    // A step can say what it measured ({ note }: "feedback in 640 ms", "2 games made"), written before what changed.
    let note = null;
    try {
      const said = await st.do(p, before);
      if (said && typeof said === "object" && typeof said.note === "string") note = said.note;
    } catch (e) {
      failed = String(e.message || e).split("\n")[0].slice(0, 160);
    }
    await p.waitForTimeout(st.wait ?? 900);
    const after = await observe(p);
    const file = `${String(++shotN).padStart(3, "0")}-${id}.png`;
    await p.screenshot({ path: path.join(OUT, file) }).catch(() => {});
    const newErrs = b.errors.slice(errs);
    errs = b.errors.length;
    let verdict = "look";
    if (failed) verdict = "couldn't do it";
    else if (st.check) {
      try {
        const c = await st.check(after, before, p);
        // A check can answer { ok, note }: its verdict, and what it measured (written before what changed).
        if (c && typeof c === "object") {
          if (typeof c.note === "string") note = note ? `${note}; ${c.note}` : c.note;
          verdict = c.ok ? "as expected" : "NOT as expected";
        } else verdict = c ? "as expected" : "NOT as expected";
      } catch (e) {
        verdict = `look (${String(e.message).slice(0, 60)})`;
      }
    }
    const row = { you: st.you, expect: st.expect, happened: failed ? `couldn't: ${failed}` : `${note ? `${note}; ` : ""}${describe(after, before)}`, verdict, shot: file, errors: newErrs.slice(0, 3), after };
    sc.steps.push(row);
    console.log(`  ${verdict.padEnd(16)} ${st.you}  →  ${row.happened}${newErrs.length ? `  [page errors: ${newErrs.length}]` : ""}`);
    if (failed && !st.optional) break;
  }
}

const phoneBack = async (p) => {
  await p.goBack({ waitUntil: "commit", timeout: 8000 }).catch(() => {});
};
const tapOutside = async (p) => p.mouse.click(W / 2, 40);
const dialogOpen = (o) => o.dialogs.length > 0;

// ---------------------------------------------------------------------------------------------------------------------------
// The show world: alex on the couch's Survivor, Episode 6 on air.

async function showWorld(pool, fx) {
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const alexId = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [fixture.username("alex")])).rows[0].id;
  // Idols turn up most episodes (research's results), so calls-ou's over/under on them is offered at 1.5 (BACKLOG 335's review,
  // rule 1). Before any read: the server keeps a season's usual numbers a minute. fixture.down takes them with the season.
  await fixture.oftenIdols(pool, sid);
  const clean = async () => {
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM watch_reactions WHERE season_id = $1 AND user_id = $2", [sid, alexId]).catch(() => {});
    // The couch's watch sessions and plans on the season (the couch is the fixture's: only zt rows).
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1 AND couch_id = $2", [sid, couch]).catch(() => {});
    await pool.query("DELETE FROM watch_plans WHERE season_id = $1 AND couch_id = $2", [sid, couch]).catch(() => {});
  };
  const myResults = async () => (await pool.query("SELECT count(*)::int AS n FROM live_result_taps t JOIN live_results r ON r.id = t.result_id WHERE r.season_id = $1 AND t.user_id = $2 AND t.taken_back_at IS NULL", [sid, alexId])).rows[0].n;
  await clean();
  // Score it reads the season's rulebook (the live-view story does the same).
  await ensureSeasonRulebook(pool, sid);
  await pool.query(
    `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::time WHERE id = $1`,
    [sid]
  );
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  const tonight = `${BASE}/show/${sid}/tonight`;
  const watch = `${BASE}/show/${sid}/tonight?page=watch&ep=6`;
  try {
    await scenario("hub-show", "Open the show from the hub, then go back", "The first thing anyone does; Back should feel like a browser's.", b, [
      { you: "Open the app (Home)", expect: "The hub, my couch's show on it", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 2500 },
      { you: "Scroll down a little", expect: "The page scrolls", do: (p) => p.mouse.wheel(0, 400) },
      { you: "Tap the show", expect: "The show opens on Tonight", do: (p) => p.locator('a[href*="/show/"]').first().click(), wait: 2500, check: (a) => /\/show\//.test(a.path) },
      { you: "Phone Back", expect: "Home again, where I'd scrolled to", do: phoneBack, wait: 1500, check: (a) => /\/home/.test(a.path) },
    ]);

    const startBtn = (p) => p.locator("button", { hasText: /^\s*Start watching\s*$/i }).first();
    const startOverlay = (p) => p.locator("[data-watch-start] [data-start]").first();
    /** Into the live view, watching: through the Start overlay when it's there. */
    const watching = async (p) => {
      await p.goto(watch, { waitUntil: "load" });
      await p.waitForTimeout(2500);
      if (await startOverlay(p).isVisible().catch(() => false)) {
        await startOverlay(p).click();
        // Its "Locked in … Undo" sits over the top bar for 10 s: wait it out, as someone would.
        await p.waitForTimeout(11000);
      }
    };
    const startCard = async (p) => ((await startBtn(p).count()) ? "Start watching" : ((await p.locator("[data-start-card], [data-tonight-start]").first().textContent().catch(() => "")) || "").slice(0, 60));

    await scenario("start-back", "Tap Start watching, then back out", "A mis-tap on Start: nothing should be locked or started.", b, [
      { you: "Open Tonight", expect: "Tonight, Episode 6 on air, Start watching", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3000 },
      { you: "Tap Start watching", expect: "It asks first (what locks, how I'm watching)", do: (p) => startBtn(p).click({ timeout: 8000 }), wait: 2500 },
      { you: "Phone Back", expect: "Tonight again; nothing locked, nothing started", do: phoneBack, wait: 2500, check: (a) => /\/tonight$/.test(a.path) },
      { you: "Look at Tonight", expect: "Still Start watching; Before you watch still open to change", do: (p) => p.waitForTimeout(300), check: async (a, bf, p) => (await startCard(p)) === "Start watching" },
      { you: "Tap Start watching, then the sheet's X", expect: "Back to Tonight (the X undoes the tap)", do: async (p) => {
        await startBtn(p).click({ timeout: 8000 });
        await p.waitForTimeout(2000);
        await p.locator("[data-watch-start] button[aria-label=Close]").first().click({ timeout: 6000 });
      }, wait: 2500, check: (a) => /\/tonight$/.test(a.path) },
    ]);

    await scenario("pick-back", "Open a pick from Before you watch, then back out", "Peeking at a pick must change nothing.", b, [
      { you: "Open Tonight", expect: "Before you watch: Survival Pool, No pick yet", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3000 },
      { you: "Tap Survival Pool's Pick", expect: "Who to pick", do: (p) => p.getByText("No pick yet").first().click({ timeout: 8000 }), wait: 2000 },
      { you: "Answer 'Not yet' (I haven't started)", expect: "The picks wake up", do: (p) => p.locator("[role=dialog] button", { hasText: "Not yet" }).first().click({ timeout: 6000 }), wait: 1200 },
      { you: "Tap Danny", expect: "Danny's my pick (saved, or waiting on a confirm)", do: (p) => p.locator("[role=dialog]").getByText("Danny", { exact: true }).first().click({ timeout: 6000 }), wait: 1500 },
      { you: "Phone Back", expect: "The sheet closes and keeps Danny (saving locks nothing), saying so", do: phoneBack, wait: 4000, check: (a) => /\/tonight$/.test(a.path) && !dialogOpen(a) && a.toasts.some((t) => /saved|all set/i.test(t)) },
      { you: "Look at Survival Pool", expect: "Danny, not No pick yet", do: (p) => p.waitForTimeout(300), check: async (a, bf, p) => (await p.getByText("No pick yet").count()) === 0 },
    ]);

    await scenario("score-cancel", "Open Score it, then change my mind", "Opening a sheet and backing out must save nothing.", b, [
      { you: "Start watching (through the Start sheet)", expect: "The live view, the episode running", do: watching, wait: 1500 },
      { you: "Tap Score it", expect: "The episode's stages above the bar: which part?", do: (p) => p.locator("[data-score-it]").first().click({ timeout: 8000 }), check: async (a, bf, p) => (await p.locator("[data-stages]").count()) === 1 },
      { you: "Escape", expect: "The stages close, the live view as it was", do: (p) => p.keyboard.press("Escape"), check: async (a, bf, p) => (await p.locator("[data-stages]").count()) === 0 },
      { you: "Tap Score it again, then Immunity", expect: "Immunity's sheet: which tribe won (or a covered result to hold)", do: async (p) => {
        await p.locator("[data-score-it]").first().click({ timeout: 8000 });
        await p.locator('[data-stages] [data-stage="immunityChallenge"]').first().click({ timeout: 8000 });
      }, wait: 1500, check: async (a, bf, p) => (await p.locator("[role=dialog] [data-stage-view]").count()) === 1 },
      { you: "Tap a tribe (not Score it)", expect: "It's picked, nothing saved yet", do: async (p) => { if (await p.locator("[role=dialog] [data-group]").count()) await p.locator("[role=dialog] [data-group]").first().click({ timeout: 6000 }); }, wait: 600, check: async () => (await myResults()) === 0 },
      { you: "Phone Back (changed my mind)", expect: "The sheet closes; still in the live view; nothing scored", do: phoneBack, check: async (a) => /page=watch/.test(a.path) && (await myResults()) === 0 },
      { you: "Look again", expect: "Nothing open, nothing scored (a stage's sheet is one level: one Back closes it)", do: (p) => p.waitForTimeout(300), check: async (a) => /page=watch/.test(a.path) && !a.dialogs.some((d) => /score it|immunity|reward|vote out/i.test(d)) && (await myResults()) === 0 },
    ]);

    await scenario("score-undo", "Score something, then take it back", "A mis-tap on a result: it has to come off easily.", b, [
      { you: "Start watching", expect: "The live view", do: watching, wait: 1500 },
      { you: "Score it › Immunity › a tribe › Score it", expect: "It's scored: I see it land", do: async (p) => {
        await p.locator("[data-score-it]").first().click({ timeout: 8000 });
        await p.locator('[data-stages] [data-stage="immunityChallenge"]').first().click({ timeout: 8000 });
        await p.locator('[role=dialog] [data-stage-view="first"]').waitFor({ timeout: 8000 });
        await p.locator("[role=dialog] [data-group]").first().click({ timeout: 8000 });
        await p.locator('[role=dialog] [data-stage-action="go"]').click({ timeout: 6000 });
      }, wait: 2000, check: async () => (await myResults()) === 1 },
      { you: "Tap Undo on the result's bar (\"Dina won Immunity · Undo\")", expect: "It's taken off", do: (p) => p.locator("button", { hasText: /^\s*Undo\s*$/ }).last().click({ timeout: 8000 }), wait: 2000, check: async () => (await myResults()) === 0 },
    ]);

    // The chat is on the screen since the split (docs/PLAN-watch-along-split.md W1): no room to open.
    await scenario("say-draft", "Start a comment, then get pulled into Score it", "Typing half a thought and something happens on screen: is the draft kept?", b, [
      { you: "Start watching", expect: "The live view, the chat under it", do: watching, wait: 1500 },
      { you: "Tap the chat box at the foot", expect: "A box to write in, right there", do: (p) => p.locator("[data-watch-say]").first().click({ timeout: 8000 }) },
      { you: "Type 'zt: wait what'", expect: "It's typed, and the GIF chip turned into send", do: (p) => p.keyboard.type("zt: wait what"), check: async (a, b2, p) => (await p.locator("[data-watch-send]").count()) === 1 },
      { you: "Tap Score it", expect: "Score it's stages open above the bar", do: (p) => p.locator("[data-score-it]").first().click({ timeout: 8000 }), wait: 800, check: async (a, b2, p) => (await p.locator("[data-stages]").count()) === 1 },
      { you: "Phone Back", expect: "The stages close, still watching", do: phoneBack, wait: 1200, check: async (a, b2, p) => /page=watch/.test(a.path) && (await p.locator("[data-stages]").count()) === 0 },
      { you: "Look at the box", expect: "My draft is still there, nothing sent", do: async () => {}, check: async (a, b2, p) => (await p.locator("[data-watch-say]").first().inputValue().catch(() => "")).includes("wait what") },
    ]);

    await scenario("filter-back", "Open the chat's filter, then Back", "Back on a panel should close the panel, not leave the episode.", b, [
      { you: "Start watching", expect: "The live view", do: watching, wait: 1500 },
      { you: "Tap the filter on the seam (Couch · …)", expect: "What shows in the chat: swearing, Reddit", do: (p) => p.locator("[data-chat-filter]").first().click({ timeout: 8000 }), wait: 500, check: async (a, b2, p) => (await p.locator("[data-chat-filter-panel]").count()) === 1 },
      { you: "Phone Back", expect: "The filter closes; I'm still watching", do: phoneBack, wait: 1500, check: async (a, b2, p) => /page=watch/.test(a.path) && (await p.locator("[data-chat-filter-panel]").count()) === 0 },
    ]);

    // Round 18 (2026-12-02, a human walkthrough design session: a game made during an episode, the show's version of the sports
    // Make a game; docs/design-round/night-game-journey.md). Walked before anything exists, the nearest ways a person tries today.
    const pageSays = (p) => p.locator("body").textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
    // The topmost sheet's words (the live view is itself a dialog: the last one open is the sheet over it).
    const sheetSays = (p) => p.locator("[role=dialog]").last().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
    const gameDoor = /make a game|call it|start a game|play along|call what/i;
    await scenario("night-live", "22 minutes in: everyone call who wins immunity", "Conor, live with the couch, the challenge about to start: a quick call on the rest of the episode, from where he's watching.", b, [
      { you: "Start watching", expect: "The live view, the episode running", do: watching, wait: 1500 },
      { you: "Look over the live view", expect: "A game button, like the sports live view's, to make a game at my moment", do: async () => {}, wait: 300, check: async (a, bf, p) => (await p.locator("button, a", { hasText: gameDoor }).count()) > 0 || (await p.locator('button[aria-label*="game" i], button[aria-label*="call" i]').count()) > 0 },
      { you: "Look at the chat bar", expect: "The couch's chat on the screen, a game button by the box", do: async () => {}, wait: 300, check: async (a, bf, p) => (await p.locator('[data-watch-bar] button[aria-label*="game" i]').count()) > 0 },
      { you: "Try Score it", expect: "It's for what happened, not for calling what's next: I'd look elsewhere", do: (p) => p.locator("[data-score-it]").first().click({ timeout: 8000 }), wait: 1500, optional: true },
      { you: "Phone Back", expect: "Score it closes, nothing scored, still watching", do: phoneBack, wait: 1500, check: async (a) => /page=watch/.test(a.path) && (await myResults()) === 0 },
      { you: "Swipe through the game cards at the foot", expect: "A card or a plate to start one on this episode", do: (p) => p.mouse.wheel(0, 900), wait: 900, check: async (a, bf, p) => /make a game|start a game|play this episode/i.test(await pageSays(p)) },
    ]);
    await scenario("night-tonight", "The episode's on: is there anything to play on it from Tonight?", "Andrew drove by mid-episode: he'd look at Tonight first.", b, [
      { you: "Open Tonight", expect: "Episode 6 on now, and a way to play along on it (a call, a quick game)", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3000, check: async (a, bf, p) => gameDoor.test(await pageSays(p)) },
      { you: "Scroll the page", expect: "Extras: Call it, polls; open or saying when they closed", do: (p) => p.mouse.wheel(0, 1400), wait: 1200 },
      { you: "Tap Call it (or a poll), if it's there", expect: "Closed at airtime, and what I can do instead", do: (p) => p.locator("button, a", { hasText: /call it|who goes home|poll/i }).first().click({ timeout: 5000 }), wait: 1800, optional: true },
      { you: "Phone Back", expect: "Tonight where I'd scrolled", do: phoneBack, wait: 1500, check: (a) => /\/tonight/.test(a.path) && !dialogOpen(a) },
    ]);
    await scenario("night-games-tab", "From the Games tab: a quick game on the episode that's on", "Conor tinkers: the Games tab is where games are made.", b, [
      { you: "Open the Games tab", expect: "Episode 6 on now, a way to make a game on the rest of it (sports' On now)", do: async (p) => {
        await p.goto(`${BASE}/show/${sid}/games`, { waitUntil: "load" });
        await p.getByText(/one-episode game|start a game/i).first().waitFor({ timeout: 20000 }).catch(() => {});
      }, wait: 1500, check: async (a, bf, p) => /on now|on air|airing now|make a game/i.test(await pageSays(p)) },
      { you: "Scroll the Games tab", expect: "Tonight's one-episode games, made or to make", do: (p) => p.mouse.wheel(0, 900), wait: 900 },
      { you: "Tap Start a one-episode game", expect: "Start a game, on Episode 6 (on now) or saying it's started", do: (p) => p.getByText(/one-episode game|start a game/i).first().click({ timeout: 8000 }), wait: 2500, check: dialogOpen },
      { you: "Read which episode it's for", expect: "Episode 6, or a plain word that it's on and only what's left counts", do: async () => {}, wait: 300, check: async (a, bf, p) => /(episode|ep) ?6/i.test(await sheetSays(p)) },
      { you: "Look for a quick call (who wins immunity)", expect: "A short question game I can answer now", do: async () => {}, wait: 300, check: async (a, bf, p) => /immunity|who wins|call/i.test(await sheetSays(p)) },
      { you: "Tap Predictions (where a call would be)", expect: "Who wins immunity, who goes home: quick calls on tonight", do: (p) => p.locator("[role=dialog] button", { hasText: /^\s*Predictions/ }).first().click({ timeout: 6000 }), wait: 1500, check: async (a, bf, p) => /immunity|goes home|tonight/i.test(await sheetSays(p)) },
      { you: "Tap the first prediction game", expect: "Its setup: for Episode 6, when picks close said plainly for an episode on now", do: (p) => p.locator("[role=dialog] h3, [role=dialog] [data-game-card], [role=dialog] button:has(h3)").first().click({ timeout: 6000 }), wait: 1800, optional: true, check: async (a, bf, p) => /(episode|ep) ?6/i.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The step before", do: phoneBack, wait: 1500 },
      { you: "Phone Back again", expect: "Out, on Games, nothing made", do: phoneBack, wait: 1500, check: (a) => /\/games/.test(a.path) && !dialogOpen(a) },
    ]);
    await scenario("night-chat", "Just ask it in the chat", "What the couch does today: \"who wins immunity? I say Dina\" in the chat.", b, [
      { you: "Open the show's Chat tab", expect: "The couch's chat, a way to turn a question into a call or a poll", do: async (p) => {
        await p.goto(`${BASE}/show/${sid}/chat`, { waitUntil: "load" });
        await p.locator("textarea, input[type=text]").first().waitFor({ timeout: 20000 }).catch(() => {});
      }, wait: 1500, check: async (a, bf, p) => (await p.locator('button[aria-label*="poll" i], button[aria-label*="call" i], button[aria-label*="game" i]').count()) > 0 },
      { you: "Look for a poll (polls exist for the next episode)", expect: "A poll I can start on the one that's on", do: (p) => p.locator("button, a", { hasText: /poll/i }).first().click({ timeout: 5000 }), wait: 1800, optional: true },
      { you: "Phone Back", expect: "The chat", do: phoneBack, wait: 1500 },
    ]);
    // Round 19 (2026-12-02, show calls as built: docs/PLAN-show-calls.md step 5; the journey's paths, night-game-journey.md).
    // calls-before runs first: it needs alex not to have started watching Episode 6.
    const sheetHas = async (p, re) => re.test(await sheetSays(p));
    const callCards = (p) => p.locator("[data-show-call]");
    // W2: a call is a fold line (data-call-line) until it waits on you; answered, it folds to "Your call · you said …".
    const callLines = (p) => p.locator("[data-call-line]");
    const openCall = async (p) => {
      const line = callLines(p).first();
      if ((await line.getAttribute("data-fold-open")) !== "1") await line.locator("[data-fold-line]").click({ timeout: 6000 });
      await p.waitForTimeout(700);
    };
    // The live view is itself a dialog ("Watch along"): these ask about the sheets over it.
    const makeOpen = (a) => a.dialogs.some((d) => /make a game|who |how many|votes against|: how many|your own/i.test(d));
    const scoreOpenNow = (a) => a.dialogs.some((d) => /what happened/i.test(d));
    {
      // A friend's call on Episode 6, made through the real route (riley at her 21:30), past its Undo.
      const { api } = require("./browser");
      const riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD });
      await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
      const made = await riley.call("POST", `/api/seasons/${sid}/watch/6/calls?couch=${couch}`, { offer: "leaves:tribalCouncil", at: 21 * 60_000 + 30_000 });
      await pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [made.body?.id]);
    }
    await scenario("calls-before", "Andrew, the episode on, the app not open yet: the couch's calls", "Answered before he starts (the journey's behind-without-the-live-view).", b, [
      { you: "Open Tonight (not started)", expect: "1 call from the couch on Ep 6, its question named", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => (await p.locator("[data-start-calls]").count()) === 1 && /voted out/i.test(await p.locator("[data-start-calls]").textContent()) },
      { you: "Tap it", expect: "The couch's calls: Riley's card, open, one tap", do: (p) => p.locator("[data-start-calls]").click({ timeout: 8000 }), wait: 2500, check: async (a, bf, p) => (await p.locator("[data-calls-before] [data-show-call]").count()) === 1 },
      { you: "Tap the first castaway", expect: "It's my call; the row's count drops away", do: (p) => p.locator("[data-calls-before] [data-call-answer]").first().click({ timeout: 6000 }), wait: 2000, check: async (a, bf, p) => (await p.locator('[data-calls-before] [data-call-answer][aria-checked="true"]').count()) === 1 },
      { you: "Phone Back", expect: "Tonight, no calls row (none waiting on me)", do: phoneBack, wait: 2000, check: async (a, bf, p) => /\/tonight$/.test(a.path) && (await p.locator("[data-start-calls]").count()) === 0 },
    ]);
    // Before anyone here starts watching (calls-before needs alex not started), then the live view's paths.
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
    await scenario("calls-main", "Live: everyone call who wins the reward challenge", "Conor, the couch on the sofa, the challenge about to start (the journey's path 1).", b, [
      { you: "Start watching", expect: "The live view, a game button beside the chat and Score it", do: watching, wait: 1500, check: async (a, bf, p) => (await p.locator("[data-call-game]").count()) === 1 },
      { you: "Tap the game button", expect: "Make a game: For now leads with the next segment's call, drawn as the tribes", do: (p) => p.locator("[data-call-game]").click({ timeout: 8000 }), wait: 2500, check: async (a, bf, p) => dialogOpen(a) && /Who wins/.test(await p.locator("[data-call-square]").first().textContent().catch(() => "")) },
      { you: "Tap the first square", expect: "Its setup: the answers, 2 min, Start it in view", do: (p) => p.locator("[data-call-square] button").first().click({ timeout: 6000 }), wait: 900, check: async (a, bf, p) => (await p.locator("[data-call-start]").isVisible()) && (await sheetHas(p, /Answers close at/)) },
      { you: "Tap the second answer (mine)", expect: "It fills", do: (p) => p.locator("[data-call-setup] [data-call-answer]").nth(1).click({ timeout: 6000 }), wait: 500, check: async (a, bf, p) => (await p.locator('[data-call-setup] [data-call-answer][aria-checked="true"]').count()) === 1 },
      { you: "Tap Start it", expect: "The sheet goes; my call in the top as one line (answered, so folded); Made · Undo", do: (p) => p.locator("[data-call-start]").click({ timeout: 6000 }), wait: 2500, check: async (a, bf, p) => !makeOpen(a) && (await callLines(p).count()) === 1 && /Undo/.test(a.toasts.join(" ")) },
      { you: "Look at its line", expect: "Your call, my answer said, and that it's open", do: async () => {}, wait: 300, check: async (a, bf, p) => /Your call/.test(await callLines(p).first().textContent()) && /you said/.test(await callLines(p).first().textContent()) },
      { you: "Tap the line", expect: "The card: the time left, the answers with mine filled, how it gets decided", do: openCall, wait: 600, check: async (a, bf, p) => /left/.test(await callCards(p).first().textContent().catch(() => "")) && /Score it/.test(await callCards(p).first().textContent().catch(() => "")) },
    ]);
    await scenario("calls-mistap", "Mis-taps: the game button, an answer, Back part-way", "The journey's paths 3 to 6.", b, [
      { you: "Start watching", expect: "The live view", do: watching, wait: 1500 },
      { you: "Tap the game button, then the phone's Back", expect: "It closes, nothing made", do: async (p) => { await p.locator("[data-call-game]").click({ timeout: 8000 }); await p.waitForTimeout(1500); await phoneBack(p); }, wait: 1200, check: (a) => !makeOpen(a) && /page=watch/.test(a.path) },
      { you: "Game button › a square › the sheet's Back", expect: "The squares again, the sheet open", do: async (p) => { await p.locator("[data-call-game]").click({ timeout: 8000 }); await p.waitForTimeout(1500); await p.locator("[data-call-square] button").first().click(); await p.waitForTimeout(600); await p.locator("[role=dialog] button", { hasText: /^\s*Back\s*$/ }).first().click().catch(() => p.getByRole("button", { name: "Back" }).first().click()); }, wait: 900, check: async (a, bf, p) => makeOpen(a) && (await p.locator("[data-call-square]").count()) > 0 },
      { you: "Escape", expect: "Closed, nothing new", do: (p) => p.keyboard.press("Escape"), wait: 900, check: (a) => !makeOpen(a) },
      { you: "On the card (its line opened): tap another answer, then it again", expect: "Mine moves, then I have none; the card stays put", do: async (p) => { await openCall(p); const btn = callCards(p).first().locator('[data-call-answer]:not([aria-checked="true"])').first(); await btn.click({ timeout: 6000 }); await p.waitForTimeout(1500); await callCards(p).first().locator('[data-call-answer][aria-checked="true"]').first().click({ timeout: 6000 }); }, wait: 1800, check: async (a, bf, p) => (await callCards(p).first().locator('[data-call-answer][aria-checked="true"]').count()) === 0 },
    ]);
    await scenario("calls-score", "The challenge happens: score it from the call", "Score it's Calls waiting (Round 3).", b, [
      { you: "Start watching", expect: "The live view, my call on the card", do: watching, wait: 1500 },
      { you: "Tap Score it", expect: "The stages, with \"1 call to score\" under them", do: (p) => p.locator("[data-score-it]").first().click({ timeout: 8000 }), wait: 1500, check: async (a, bf, p) => (await p.locator("[data-stages-calls]").count()) === 1 },
      { you: "Tap 1 call to score", expect: "What happened?, with Calls waiting first", do: (p) => p.locator("[data-stages-calls]").click({ timeout: 6000 }), wait: 1500, check: async (a, bf, p) => (await p.locator("[data-calls-waiting]").count()) === 1 },
      { you: "Tap the first answer in Calls waiting", expect: "It closes; the result lands with Undo; my call is decided", do: (p) => p.locator("[data-calls-waiting] [data-call-answer]").first().click({ timeout: 6000 }), wait: 3000, check: async (a, bf, p) => !scoreOpenNow(a) && /Decided|called it|You had|\+1|you missed/i.test(await callLines(p).first().textContent().catch(() => "")) },
    ]);
    await scenario("calls-delete", "Make a call, then delete it while it's open", "Conor asks the wrong thing; past its 10 s Undo it's gone out, but he wants it gone, not just ended (the user, 2026-12-02).", b, [
      { you: "Start watching", expect: "The live view", do: watching, wait: 1500 },
      { you: "Game button › the first square › Start it", expect: "My card in the feed, Made · Undo", do: async (p) => { await p.locator("[data-call-game]").click({ timeout: 8000 }); await p.waitForTimeout(1500); await p.locator("[data-call-square] button").first().click(); await p.waitForTimeout(700); await p.locator("[data-call-start]").click({ timeout: 6000 }); }, wait: 2500, check: async (a, bf, p) => (await p.locator('[data-show-call] [data-call-more-menu]').count()) >= 1 },
      { you: "Wait past the 10 s Undo, then tap ⋯ on my card", expect: "End it or delete it?, what each does, Keep it / End it / Delete", do: async (p) => { await p.waitForTimeout(11000); await p.locator("[data-show-call] [data-call-more-menu]").last().click({ timeout: 6000 }); }, wait: 600, check: async (a, bf, p) => (await p.locator("[data-call-delete]").count()) === 1 && /delete it\?/.test(await p.locator("[data-call-end-ask]").textContent()) },
      { you: "Keep it (a mis-tap)", expect: "The ask goes; the call's still there and open", do: (p) => p.locator("[data-call-end-ask] button", { hasText: "Keep it" }).click({ timeout: 6000 }), wait: 600, check: async (a, bf, p) => (await p.locator("[data-call-end-ask]").count()) === 0 && (await p.locator('[data-show-call][data-call-state="open"]').count()) >= 1 },
      { you: "⋯ › Delete", expect: "The card goes; Deleted · gone for everyone", do: async (p) => { await p.locator("[data-show-call] [data-call-more-menu]").last().click({ timeout: 6000 }); await p.waitForTimeout(400); await p.locator("[data-call-delete]").click({ timeout: 6000 }); }, wait: 2000, check: async (a, bf, p) => /Deleted/.test(a.toasts.join(" ")) && (await p.locator("[data-show-call] [data-call-more-menu]").count()) === 0 },
    ]);
    await scenario("calls-doors", "Andrew looks at Tonight first; Conor at the Games tab", "The doors outside the live view open it with Make a game up.", b, [
      { you: "Open Tonight", expect: "Under Start watching: Make a game on Ep 6", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3000, check: async (a, bf, p) => (await p.locator("[data-start-make]").count()) === 1 },
      { you: "Tap Make a game on Ep 6", expect: "The live view (the Start sheet first if I hadn't started), then Make a game", do: async (p) => {
        await p.locator("[data-start-make]").click({ timeout: 8000 });
        await p.waitForTimeout(2500);
        if (await startOverlay(p).isVisible().catch(() => false)) await startOverlay(p).click();
      }, wait: 5000, check: (a) => makeOpen(a) },
      { you: "Phone Back", expect: "Make a game closes; still watching", do: phoneBack, wait: 1500, check: (a) => !makeOpen(a) && /page=watch/.test(a.path) },
      { you: "The Games tab's For Ep 6 row", expect: "Make a game on Ep 6 (it's on), not Start a one-episode game", do: async (p) => { await p.goto(`${BASE}/show/${sid}/games`, { waitUntil: "load" }); await p.locator("[data-start-row]").first().waitFor({ timeout: 20000 }).catch(() => {}); }, wait: 1500, check: async (a, bf, p) => (await p.locator('[data-start-row="make"]').count()) === 1 },
      { you: "Tap it", expect: "The live view with Make a game, Every kind of game at its foot", do: async (p) => { await p.locator('[data-start-row="make"]').click({ timeout: 8000 }); await p.waitForTimeout(2500); if (await startOverlay(p).isVisible().catch(() => false)) await startOverlay(p).click(); }, wait: 5000, check: async (a, bf, p) => makeOpen(a) && (await p.locator("[data-call-every]").count()) === 1 },
      { you: "Tap Every kind of game", expect: "Start a game (the gallery)", do: (p) => p.locator("[data-call-every]").click({ timeout: 6000 }), wait: 2500, check: (a) => a.dialogs.some((d) => /choose a game|start a game/i.test(d)) },
    ]);
    // Round 20 (2026-12-04, BACKLOG 335: over/unders on anything counted, who does a moment, head to head, your own answers).
    const openMake = async (p, chip) => {
      await p.locator("[data-call-game]").click({ timeout: 8000 });
      await p.waitForTimeout(1500);
      if (chip) await p.locator(`[data-call-chip="${chip}"]`).click({ timeout: 6000 });
      await p.waitForTimeout(500);
    };
    const lineNow = async (p) => Number(await p.locator("[data-call-setup] [data-call-line] .type-caption").textContent().catch(() => "NaN"));
    await scenario("calls-ou", "How many idols tonight? An over/under on a count", "Conor wants a number to argue about, not a name.", b, [
      { you: "Start watching, game button, Over/under", expect: "Squares drawn as their line: votes against whoever leaves, idols played, and more", do: async (p) => { await watching(p); await openMake(p, "ou"); }, wait: 800, check: async (a, bf, p) => (await p.locator('[data-call-square^="ou:"]').count()) >= 2 },
      { you: "Tap the idols played square", expect: "Its setup: the line (the sports control), what's counted so far, Start it", do: (p) => p.locator('[data-call-square="ou:advantagesPlayed"] button').first().click({ timeout: 6000 }), wait: 800, check: async (a, bf, p) => (await p.locator("[data-call-setup] [data-call-line]").count()) === 1 && /so far|None yet/.test(await p.locator("[data-call-line-note]").textContent()) },
      { you: "Tap − (a mis-tap at the lowest line)", expect: "It starts at 1.5 (the season's usual, 1.4) and can't go lower: nothing changes", do: (p) => p.locator('[aria-label="Lower the line"]').click({ timeout: 4000, force: true }).catch(() => {}), wait: 400, check: async (a, bf, p) => (await lineNow(p)) === 1.5 },
      { you: "Tap +", expect: "2.5; the answers say Under 2.5 and Over 2.5", do: (p) => p.locator('[aria-label="Raise the line"]').click(), wait: 400, check: async (a, bf, p) => (await lineNow(p)) === 2.5 && (await p.locator('[data-call-setup] [data-call-answer="Over 2.5"]').count()) === 1 },
      { you: "Back, then the same square again", expect: "The squares; then my 2.5 kept", do: async (p) => { await p.getByRole("button", { name: "Back" }).first().click(); await p.waitForTimeout(500); await p.locator('[data-call-square="ou:advantagesPlayed"] button').first().click(); }, wait: 700, check: async (a, bf, p) => (await lineNow(p)) === 2.5 },
      { you: "Tap Over 2.5, Start it", expect: "My card: open, \"None yet · Over once it passes 2.5\"", do: async (p) => { await p.locator('[data-call-setup] [data-call-answer="Over 2.5"]').click(); await p.locator("[data-call-start]").click({ timeout: 6000 }); }, wait: 2500, check: async (a, bf, p) => { await openCall(p).catch(() => {}); return /Over once it passes 2\.5/.test(await p.locator("[data-call-count]").first().textContent().catch(() => "")); } },
    ]);
    await scenario("calls-h2h", "Who gets more votes, of two", "Riley thinks Tribal is between two people; a head to head says so.", b, [
      { you: "Start watching, game button, Head to head", expect: "Who gets more votes at the Tribal Council?, two faces with \"or\"", do: async (p) => { await watching(p); await openMake(p, "h2h"); }, wait: 800, check: async (a, bf, p) => (await p.locator('[data-call-square^="h2h:"]').count()) >= 1 },
      { you: "Tap it", expect: "The two: the cast's faces, tap two; Start it waits", do: (p) => p.locator('[data-call-square^="h2h:"] button').first().click({ timeout: 6000 }), wait: 800, check: async (a, bf, p) => (await p.locator("[data-call-pick-two] [data-call-pick]").count()) > 2 && (await p.locator("[data-call-start]").isDisabled()) },
      { you: "Tap three faces (the third a mis-tap)", expect: "Only two on: the first one dropped", do: async (p) => { for (const i of [0, 1, 2]) await p.locator("[data-call-pick-two] [data-call-pick]").nth(i).click(); }, wait: 400, check: async (a, bf, p) => (await p.locator('[data-call-pick-two] [aria-pressed="true"]').count()) === 2 && (await p.locator('[data-call-pick-two] [data-call-pick]').nth(0).getAttribute("aria-pressed")) === "false" },
      { you: "Tap one of them again", expect: "It's off: one left, Start it waits", do: (p) => p.locator('[data-call-pick-two] [aria-pressed="true"]').first().click(), wait: 400, check: async (a, bf, p) => (await p.locator('[data-call-pick-two] [aria-pressed="true"]').count()) === 1 && (await p.locator("[data-call-start]").isDisabled()) },
      { you: "Tap the first face, then my answer, Start it", expect: "The answers are the two, big; my card with the two", do: async (p) => { await p.locator("[data-call-pick-two] [data-call-pick]").nth(0).click(); await p.waitForTimeout(300); await p.locator("[data-call-setup] [data-call-answer]").first().click(); await p.locator("[data-call-start]").click({ timeout: 6000 }); }, wait: 2500, check: (a) => !makeOpen(a) && /Undo/.test(a.toasts.join(" ")) },
    ]);
    // BACKLOG 335's review, rule 4: four squares a chip at first view, the rest behind its All (the sports sheet's All stats, twinned).
    await scenario("calls-all", "Call it has more than four: All calls", "Andrew scrolls for the idol question; it's in All.", b, [
      { you: "Start watching, game button, Call it", expect: "Four squares, then \"All calls\" with how many", do: async (p) => { await watching(p); await openMake(p, "calls"); }, wait: 800, check: async (a, bf, p) => (await p.locator("[data-call-square]").count()) === 4 && (await p.locator('[data-call-all-open="calls"]').count()) === 1 },
      { you: "Tap All calls", expect: "The list, most likely first, each saying how often; the title All calls, a Back", do: (p) => p.locator('[data-call-all-open="calls"]').click({ timeout: 6000 }), wait: 700, check: async (a, bf, p) => (await p.locator("[data-call-all] [data-call-row]").count()) > 4 && a.dialogs.some((d) => /All calls/.test(d)) },
      { you: "Tap the last row", expect: "Its setup", do: (p) => p.locator("[data-call-all] [data-call-row]").last().click({ timeout: 6000 }), wait: 700, check: async (a, bf, p) => (await p.locator("[data-call-setup]").count()) === 1 },
      { you: "Back", expect: "The list again, not the squares", do: (p) => p.getByRole("button", { name: "Back" }).first().click(), wait: 600, check: async (a, bf, p) => (await p.locator("[data-call-all]").count()) === 1 },
      { you: "Back again", expect: "Call it's four squares", do: (p) => p.getByRole("button", { name: "Back" }).first().click(), wait: 600, check: async (a, bf, p) => (await p.locator("[data-call-square]").count()) === 4 },
      { you: "Escape, then the game button", expect: "Make a game from its start, not the list", do: async (p) => { await p.keyboard.press("Escape"); await p.waitForTimeout(600); await p.locator("[data-call-game]").click({ timeout: 8000 }); }, wait: 1200, check: async (a, bf, p) => (await p.locator("[data-call-all]").count()) === 0 && (await p.locator("[data-call-squares]").count()) === 1 },
    ]);
    await scenario("calls-own", "Your own question, your own answers", "Joanna asks \"Who cries first?\" with names she types.", b, [
      { you: "Start watching, game button, Your own, the square", expect: "The question box and Answered with: Yes or No, Your answers, the cast", do: async (p) => { await watching(p); await openMake(p, "own"); await p.locator('[data-call-square="own"] button').click({ timeout: 6000 }); }, wait: 800, check: async (a, bf, p) => (await p.locator("[data-call-own-kind]").count()) === 3 },
      { you: "Type the question, tap Your answers", expect: "Two answer boxes and + An answer; Start it waits for two", do: async (p) => { await p.locator("[data-call-question]").fill("Who cries first"); await p.locator('[data-call-own-kind="choices"]').click(); }, wait: 400, check: async (a, bf, p) => (await p.locator("[data-call-choice]").count()) === 2 && (await p.locator("[data-call-start]").isDisabled()) },
      { you: "Type Kim and Andy, + An answer, then remove it", expect: "Back to two; the answers below are Kim and Andy", do: async (p) => { await p.locator('[data-call-choice="0"]').fill("Kim"); await p.locator('[data-call-choice="1"]').fill("Andy"); await p.locator("[data-call-add-choice]").click(); await p.waitForTimeout(200); await p.getByRole("button", { name: "Remove answer 3" }).click(); }, wait: 400, check: async (a, bf, p) => (await p.locator("[data-call-choice]").count()) === 2 && (await p.locator('[data-call-setup] [data-call-answer="Andy"]').count()) === 1 && !(await p.locator("[data-call-start]").isDisabled()) },
      { you: "Tap the cast instead, then back to Your answers", expect: "Faces; then my two typed answers still there", do: async (p) => { await p.locator('[data-call-own-kind="people"]').click(); await p.waitForTimeout(300); await p.locator('[data-call-own-kind="choices"]').click(); }, wait: 400, check: async (a, bf, p) => (await p.locator('[data-call-choice="1"]').inputValue()) === "Andy" },
      { you: "Start it", expect: "My card: Who cries first?, Kim and Andy", do: (p) => p.locator("[data-call-start]").click({ timeout: 6000 }), wait: 2500, check: (a) => !makeOpen(a) && /Undo/.test(a.toasts.join(" ")) },
    ]);
    {
      // calls-after: alex has seen Episode 6 (marked for the scenario, put back after); Tonight's chapter lists its calls.
      const { rows: f } = await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [alexId, sid]);
      await pool.query("UPDATE show_follows SET seen_through = 6 WHERE user_id = $1 AND season_id = $2", [alexId, sid]);
      try {
        await scenario("calls-after", "The next day: how the night's calls went", "Conor opens Tonight after watching Episode 6.", b, [
          { you: "Open Tonight", expect: "You last watched Ep 6, and under it Calls on Ep 6: the tally, each call as it went", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => (await p.locator("[data-calls-after]").count()) === 1 },
          { you: "Scroll to it", expect: "The decided call in the compact row, You called it or You had", do: (p) => p.locator("[data-calls-after]").scrollIntoViewIfNeeded(), wait: 900, check: async (a, bf, p) => /Calls on Ep 6/.test(await p.locator("[data-calls-after]").textContent()) },
        ]);
      } finally {
        await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [alexId, sid, f[0]?.seen_through ?? null]);
      }
    }
  } finally {
    await b.close().catch(() => {});
    if (!args.includes("--keep")) {
      await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]).catch(() => {});
      await clean();
      if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The sports world: the stand-in leagues, alex following the Eagles.

async function sportsWorld(pool, fx) {
  const w = await world.up(pool, fixture);
  const { FB, MB } = world;
  const week = `${BASE}/league/${FB}/week`;
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  const pill = (p, game, i) => p.locator(`[data-game-card="${game}"] [data-card-pill]`).nth(i);
  const myCall = async () => {
    const r = await w.who.alex.call("GET", `/api/sports/calls?couch=${fx.couchId}&league=${encodeURIComponent(FB)}&teams=9311,9312`);
    const me = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [fixture.username("alex")])).rows[0].id;
    const g = (r.body?.games ?? []).find((x) => x.event === "93203");
    return g?.picks.find((x) => x.userId === me)?.side ?? null;
  };
  /** Whether the couch still has a call game on Cowboys at Eagles (BACKLOG 279: a take-back of the only call ends it). */
  const callGame = async () => {
    const r = await w.who.alex.call("GET", `/api/sports/calls?couch=${fx.couchId}&league=${encodeURIComponent(FB)}&teams=9311,9312`);
    return (r.body?.games ?? []).some((x) => x.event === "93203" && x.kind === "call");
  };
  const openWeek = (p) => p.goto(week, { waitUntil: "load" }).then(() => p.locator("[data-game-card]").first().waitFor({ timeout: 30000 }));
  try {
    await scenario("call-undo", "Call a game, then take it back", "A mis-tap on a side: tapping it again should undo it.", b, [
      { you: "Open the league's This week", expect: "This week: my Eagles first", do: openWeek, wait: 1500 },
      { you: "Tap the Eagles' pill on Cowboys at Eagles", expect: "It's my call; the split shows", do: (p) => pill(p, "93203", 1).click({ timeout: 8000 }), wait: 2000, check: async () => (await myCall()) === "9311" },
      { you: "Tap it again", expect: "My call's taken back", do: (p) => pill(p, "93203", 1).click({ timeout: 8000 }), wait: 2000, check: async () => (await myCall()) === null },
      { you: "Reload This week", expect: "No game left behind: no Your move, nothing in Your games here", do: openWeek, wait: 2000, check: async (a, bf, p) => !(await callGame()) && (await p.locator("[data-league-yours]").count()) === 0 },
    ]);

    await scenario("call-switch", "Call one side, then switch", "Changing my mind before kickoff should be one tap.", b, [
      { you: "Open This week", expect: "This week", do: openWeek, wait: 1500 },
      { you: "Tap the Cowboys", expect: "My call: Cowboys", do: (p) => pill(p, "93203", 0).click({ timeout: 8000 }), wait: 2000, check: async () => (await myCall()) === "9312" },
      { you: "Open the league's Games tab", expect: "The call's game there, named for this week (Week 12, the league's)", do: (p) => p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" }), wait: 3000, check: async (a, bf, p) => /Week 12/.test((await p.locator("main").textContent().catch(() => "")) ?? "") },
      { you: "Back to This week", expect: "This week", do: openWeek, wait: 1500 },
      { you: "Tap the Eagles", expect: "My call moves to the Eagles (no error, no second call)", do: (p) => pill(p, "93203", 1).click({ timeout: 8000 }), wait: 2000, check: async () => (await myCall()) === "9311" },
      { you: "Tap the Eagles again", expect: "Taken back", do: (p) => pill(p, "93203", 1).click({ timeout: 8000 }), wait: 2000, check: async () => (await myCall()) === null },
    ]);

    await scenario("sheet-back", "Open a game's sheet, then Back", "Back on a sheet closes it, and I'm where I was.", b, [
      { you: "Open This week, scroll to Cowboys at Eagles", expect: "This week", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93203"]').scrollIntoViewIfNeeded();
      }, wait: 1200 },
      { you: "Tap the card's top line", expect: "The game's sheet", do: (p) => p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 }), wait: 1500, check: dialogOpen },
      { you: "Phone Back", expect: "The sheet closes; This week at the same place", do: phoneBack, wait: 1500, check: (a, bf) => !dialogOpen(a) && /\/week/.test(a.path) && Math.abs(a.scrollY - bf.scrollY) < 60 },
      { you: "Open it again, tap outside", expect: "Closes the same way", do: async (p) => {
        await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
        await p.waitForTimeout(1200);
        await tapOutside(p);
      }, wait: 1200, check: (a) => !dialogOpen(a) },
    ]);

    await scenario("sheet-start-back", "From a game's sheet into Start a game, then Back", "Peeking at making a game and backing out should return to the sheet.", b, [
      { you: "Open This week, the Cowboys at Eagles sheet", expect: "The sheet: Start a game on…", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
      }, wait: 1500, check: dialogOpen },
      { you: "Tap Start a game on This game", expect: "Start a game, the game filled in", do: (p) => p.locator('[data-open-row="start-game"]').first().click({ timeout: 8000 }), wait: 2500 },
      { you: "Phone Back", expect: "Back to the game's sheet (or This week); nothing made", do: phoneBack, wait: 2000, check: (a) => /\/week/.test(a.path) },
      { you: "Phone Back again", expect: "If the sheet was there, it closes; still This week", do: phoneBack, wait: 1500 },
    ]);

    await scenario("picker", "Schedule's division picker: open, dismiss, choose, move on", "A filter should never surprise me: dismissing changes nothing, choosing holds.", b, [
      { you: "Open the Schedule tab", expect: "This week's games, All", do: (p) => p.goto(`${BASE}/league/${FB}/schedule`, { waitUntil: "load" }).then(() => p.locator("[data-scores-day] [data-game-card]").first().waitFor({ timeout: 30000 })), wait: 1200 },
      { you: "Tap Division", expect: "A list of divisions", do: async (p) => {
        // The chips fold behind the shield row's funnel while scores are held (the default).
        await p.locator('[data-filter-toggle][aria-expanded="false"]').click({ timeout: 3000 }).catch(() => {});
        await p.locator('[data-filter="group"]').click({ timeout: 8000 });
      }, check: dialogOpen },
      { you: "Phone Back without choosing", expect: "The list closes; still All", do: phoneBack, check: async (a, bf, p) => !dialogOpen(a) && (await p.locator('[data-filter="all"]').getAttribute("aria-pressed")) === "true" },
      { you: "Choose ZTW North", expect: "Only the Jets' game; the chip says ZTW North", do: async (p) => {
        await p.locator('[data-filter="group"]').click();
        await p.locator('[data-pick="g:zt-w-n"]').click({ timeout: 8000 });
      }, check: async (a, bf, p) => ((await p.locator('[data-filter="group"]').textContent()) ?? "").includes("North") },
      { you: "Tap next week", expect: "Next week's Jets games, still filtered", do: (p) => p.locator("[data-step]").nth(1 + 0).evaluate((el) => {
        const all = [...document.querySelectorAll("[data-step]")];
        const i = all.findIndex((x) => x.getAttribute("aria-pressed") === "true" || x.getAttribute("aria-current"));
        (all[i + 1] || all[1]).click();
      }), wait: 2000, check: async (a, bf, p) => ((await p.locator('[data-filter="group"]').textContent().catch(() => "")) ?? "").includes("North") },
      { you: "Phone Back", expect: "The week before (or out of Schedule)? Unclear: noted either way", do: phoneBack, wait: 1500 },
    ]);

    await scenario("team-back", "A team's schedule from Every team, then Back", "Back should land where I tapped, not the top.", b, [
      { you: "Open This week, scroll to Every team", expect: "The table", do: async (p) => {
        await openWeek(p);
        await p.locator("[data-every-team]").scrollIntoViewIfNeeded();
      }, wait: 1500 },
      { you: "Tap the Cowboys' row", expect: "The Cowboys' schedule", do: (p) => p.locator('[data-every-team] [data-standing-row="9312"]').click({ timeout: 8000 }), wait: 2000, check: (a) => /team=9312/.test(a.path) },
      { you: "Phone Back", expect: "This week, at Every team where I was", do: phoneBack, wait: 2000, check: (a) => /\/week/.test(a.path) && a.scrollY > 300 },
    ]);

    await scenario("follow-mistake", "Follow a team by mistake, then unfollow", "A follow is easy to undo, right there.", b, [
      { you: "Open the Jets' schedule", expect: "The Jets, a Follow button", do: (p) => p.goto(`${BASE}/league/${FB}/schedule?team=9314`, { waitUntil: "load" }).then(() => p.locator('[data-team-schedule="9314"]').waitFor({ timeout: 20000 })), wait: 1200 },
      { you: "Tap Follow (the team's)", expect: "Following; says so", do: (p) => p.locator('[data-team-schedule="9314"] button', { hasText: /^Follow/ }).first().click({ timeout: 8000 }), wait: 1500 },
      { you: "Tap it again", expect: "Unfollowed; nothing else changed", do: (p) => p.locator('[data-team-schedule="9314"] button', { hasText: /Following|Unfollow/ }).first().click({ timeout: 8000 }), wait: 1500 },
      { you: "Look at This week", expect: "The Jets aren't in Your teams", do: openWeek, wait: 1500 },
    ]);

    await scenario("up-next", "Tap Up next, then change your mind", "Play on a suggestion by mistake: does Back undo it?", b, [
      { you: "Open This week", expect: "Up next: a Pick'em on the Eagles' next game", do: openWeek, wait: 2000 },
      { you: "Tap Up next", expect: "Start a game opens on that game", do: (p) => p.locator("[data-up-next]").first().click({ timeout: 8000 }), wait: 1500, check: async (a, bf, p) => (await p.locator("[data-sport-handoff], [data-start-game]").count()) > 0 },
      { you: "Press Back", expect: "Back on This week, nothing started", do: (p) => p.goBack(), wait: 1500, check: async (a, bf, p) => (await p.locator("[data-this-week]").count()) > 0 },
    ]);

    await scenario("tabs-back", "Move between the league's tabs, then Back", "Back after tabs: one tab back, or out of the league?", b, [
      { you: "Open This week", expect: "This week", do: openWeek, wait: 1200 },
      { you: "Tap Schedule", expect: "Schedule", do: (p) => p.locator("nav a", { hasText: "Schedule" }).first().click({ timeout: 8000 }), wait: 1500, check: (a) => /\/schedule/.test(a.path) },
      { you: "Tap Games", expect: "Games", do: (p) => p.locator("nav a", { hasText: "Games" }).first().click({ timeout: 8000 }), wait: 1500, check: (a) => /\/games/.test(a.path) },
      { you: "Phone Back", expect: "Out to where I came from before the league (tabs aren't history), or Schedule: noted", do: phoneBack, wait: 1500 },
    ]);

    await scenario("live-back", "Open the live game, then Back", "Watching along and leaving shouldn't lose the page I came from.", b, [
      { you: "Open This week", expect: "The Eagles' live card first", do: openWeek, wait: 1200 },
      { you: "Tap the live card", expect: "The game's live view or its sheet", do: (p) => p.locator('[data-game-card="93202"] [data-card-open]').click({ timeout: 8000 }), wait: 2500 },
      { you: "Phone Back", expect: "This week, as I left it", do: phoneBack, wait: 2000, check: (a) => /\/week/.test(a.path) && !dialogOpen(a) },
    ]);

    // Round 4 (2026-11-29, a human walkthrough design session: docs/HUMAN-WALKTHROUGH-DESIGN.md): making a game, as a person would
    // try it. "There should be an easy way in to create a game", "each player drafts 2 players they think will score a TD (or a
    // fumble, a sack)", "just the first half, the second half, or starting now", and the live chat's game button.
    const sheetText = (p) => p.locator("[role=dialog]").last().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
    const tapText = (p, re) => p.locator("[role=dialog] button, [role=dialog] a").filter({ hasText: re }).first().click({ timeout: 8000 });
    await scenario("make-live", "It's the third quarter: make a game on the game that's on", "Watching the Eagles at the Jets, I want a quick game on the rest of it.", b, [
      { you: "Open This week", expect: "The Eagles' live game first", do: openWeek, wait: 1500 },
      { you: "Tap the live game's card", expect: "Its sheet, with a way to start a game on it", do: (p) => p.locator('[data-game-card="93202"] [data-card-open]').click({ timeout: 8000 }), wait: 2000, check: async (a, bf, p) => /start a game|make a game|new game|play/i.test(await sheetText(p)) },
      { you: "Look for the rest of the game, or the second half", expect: "Something like \"The rest of this game\" or \"Second half\"", do: async () => {}, wait: 300, check: async (a, bf, p) => /rest of (the|this) game|rest of it|second half|from now|fourth quarter/i.test(await sheetText(p)) },
      { you: "Phone Back", expect: "The sheet closes; This week", do: phoneBack, wait: 1500, check: (a) => !dialogOpen(a) },
      { you: "Try the league's Games tab instead", expect: "A game on the Eagles' game that's on now", do: (p) => p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" }), wait: 3000, check: async (a, bf, p) => /Jets/.test((await p.locator("main").textContent().catch(() => "")) ?? "") },
      { you: "Open the live view and tap the chat's game button", expect: "A way to start a call or a game right here, at this moment", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93202"] [data-card-open]').click({ timeout: 8000 });
        await p.waitForTimeout(1500);
        await tapText(p, /Watch along/);
        await p.waitForTimeout(3000);
        await p.locator("button:has(svg.lucide-gamepad-2)").last().click({ timeout: 8000, force: true });
      }, wait: 1500 },
      { you: "Phone Back", expect: "Out of the live view, back where I was", do: phoneBack, wait: 2000 },
    ]);

    await scenario("make-td-draft", "Each of us drafts 2 players to score a touchdown", "Before Cowboys at Eagles: a simple draft on one stat (a TD; or a sack, a fumble).", b, [
      { you: "Open This week, the Cowboys at Eagles sheet", expect: "Its sheet: start a game on it", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
      }, wait: 1800, check: dialogOpen },
      { you: "Tap Start a game on This game", expect: "Kinds of game on this one, a draft among them", do: (p) => p.locator('[data-open-row="start-game"]').first().click({ timeout: 8000 }), wait: 3000, check: async (a, bf, p) => /draft/i.test(await sheetText(p)) },
      { you: "Tap the draft", expect: "Its setup: how many players each, and what counts (touchdowns)", do: (p) => tapText(p, /draft/i), wait: 2500, check: async (a, bf, p) => /touchdown|\bTD/i.test(await sheetText(p)) },
      { you: "Look for \"2 each\" and \"scores a touchdown\"", expect: "I can set 2 players each and a touchdown as the stat", do: async () => {}, wait: 300, check: async (a, bf, p) => /\b2\b.*(each|players)/i.test(await sheetText(p)) && /touchdown/i.test(await sheetText(p)) },
      { you: "Mis-tap: the phone's Back", expect: "Back one step, to the kinds of game; my choice kept", do: phoneBack, wait: 2000 },
      { you: "Change my mind: Escape", expect: "Start a game closes; back on the game's sheet or This week; nothing made", do: (p) => p.keyboard.press("Escape"), wait: 1500 },
    ]);

    await scenario("make-td-props", "Look for a touchdown game: Props, then the search", "No stat in the draft: a person tries Props, then types what they want.", b, [
      { you: "Open the Cowboys at Eagles sheet, Start a game on This game", expect: "Choose a game", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
        await p.waitForTimeout(1500);
        await p.locator('[data-open-row="start-game"]').first().click({ timeout: 8000 });
      }, wait: 3000 },
      { you: "Tap Props", expect: "Games on players' stats: a touchdown scorer among them", do: (p) => tapText(p, /^\s*Props/), wait: 1500, check: async (a, bf, p) => /touchdown|\bTD\b|anytime/i.test(await sheetText(p)) },
      { you: "Scroll the Props shelf", expect: "The touchdown one", do: (p) => p.mouse.wheel(0, 600), wait: 1200 },
      { you: "Type \"touchdown\" in Find a game", expect: "A game where we each pick players to score a TD", do: async (p) => {
        await p.mouse.wheel(0, -3000);
        await p.locator("[role=dialog] input").first().fill("touchdown");
      }, wait: 2500, check: async (a, bf, p) => /touchdown|\bTD\b/i.test(await sheetText(p)) },
      { you: "Type it as a sentence: each of us drafts 2 players to score a touchdown", expect: "It understands, or offers to make it", do: (p) => p.locator("[role=dialog] input").first().fill("each of us drafts 2 players to score a touchdown"), wait: 2500 },
      { you: "Clear the search (a mis-type), Escape", expect: "Closes; nothing made", do: async (p) => {
        await p.locator("[role=dialog] input").first().fill("");
        await p.keyboard.press("Escape");
      }, wait: 1500 },
    ]);

    await scenario("make-from-games", "The same draft from the Games tab", "The Games tab is where games are: is the stat draft there?", b, [
      { you: "Open the league's Games tab", expect: "Kinds of game, a draft among them", do: (p) => p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" }), wait: 3000 },
      { you: "Tap the game-night draft", expect: "Its setup: players each and what counts", do: (p) => p.locator("[data-game-tile]").filter({ hasText: /draft/i }).first().click({ timeout: 8000 }), wait: 3000, check: async (a, bf, p) => /touchdown|players each|stat/i.test(await sheetText(p)) },
      { you: "Tap outside", expect: "Closes; Games as I left it", do: tapOutside, wait: 1500 },
    ]);

    // Round 5 (2026-11-30): a pool's picks shared or not (the user: "a toggle for shared/exclusive picks ... so if we need a draft we
    // can do that quickly").
    await scenario("make-draft-turns", "Each of us drafts 2 players, nobody shares one", "Before Cowboys at Eagles: the couch wants a quick draft, every player taken once.", b, [
      { you: "Open This week, the Cowboys at Eagles sheet, Start a game on This game", expect: "Kinds of game on this one", do: async (p) => {
        await openWeek(p);
        await p.locator('[data-game-card="93203"] [data-card-open]').click({ timeout: 8000 });
        await p.waitForTimeout(1500);
        await p.locator('[data-open-row="start-game"]').first().click({ timeout: 8000 });
      }, wait: 3000 },
      { you: "Look for a draft where nobody shares", expect: "A choice that says players are taken in turns, or that two of us can't have the same one", do: async () => {}, wait: 300, check: async (a, bf, p) => /in turns|nobody shares|only one of you|taken/i.test(await sheetText(p)) },
      { you: "Tap the draft", expect: "Its setup: how many each, and that it's taken in turns", do: (p) => tapText(p, /draft/i), wait: 2500, check: async (a, bf, p) => /turn/i.test(await sheetText(p)) },
      { you: "Look for how the turns go and when it starts", expect: "Who picks first, how long a turn is, when the draft opens", do: (p) => p.mouse.wheel(0, 600), wait: 1200, check: async (a, bf, p) => /first|timer|seconds|minute|opens/i.test(await sheetText(p)) },
      { you: "Change my mind: the Touchdown pool instead (shared)", expect: "Back one step, then the pool; what I'd set kept or asked", do: phoneBack, wait: 2000 },
      { you: "Escape", expect: "Closes; nothing made", do: (p) => p.keyboard.press("Escape"), wait: 1500 },
    ]);

    // Round 5's walk again, on what step 4 built (the journey's paths: docs/design-round/make-a-game-journey.md).
    const makeDoor = async (p, game = "93202") => {
      await openWeek(p);
      await p.locator(`[data-game-card="${game}"] [data-card-open]`).click({ timeout: 8000 });
      await p.locator("[data-make-door]").first().click({ timeout: 8000 });
      await p.locator("[data-make-square]").first().waitFor({ timeout: 15000 });
    };
    await scenario("make-main", "Mid-game: a touchdown pool on what's left, picked and locked in", "The journey's path 1: the game's sheet, a square, Start it, your pick, under a minute.", b, [
      { you: "Open the live game's sheet, tap Make a game on the rest of it", expect: "Squares for now, each a starting point", do: (p) => makeDoor(p), wait: 800, check: async (a, bf, p) => /starting point/i.test(await sheetText(p)) },
      { you: "Tap the touchdown pool square", expect: "Its setup: what counts, players each, how you pick, when; the sentence over Start it", do: (p) => p.locator('[data-make-square^="pool-"] button').first().click(), wait: 800, check: async (a, bf, p) => /Each of us picks 1 player to score a touchdown/i.test(await sheetText(p)) },
      { you: "Tap Start it", expect: "Made, with an Undo; my pick opens at once", do: (p) => p.locator("[data-make-start]").click(), wait: 4000, check: async (a, bf, p) => /your pick/i.test(await sheetText(p)) && /undo/i.test(a.toasts.join(" ")) },
      { you: "Tap the first player", expect: "Ticked; the foot names them; Lock in", do: (p) => p.locator("[data-ring]").first().click({ timeout: 8000 }), wait: 600, check: async (a, bf, p) => /lock in/i.test(await sheetText(p)) },
      { you: "Tap Lock in", expect: "I'm in; it says until when I can change it", do: (p) => p.locator("[data-make-done]").click(), wait: 2500, check: (a) => /you're in/i.test(a.toasts.join(" ")) },
    ]);
    await scenario("make-mistaps", "Mis-taps and Back in Make a game", "The journey's paths 2-4: a slot, a wrong tile, Back part-way, then out with nothing made.", b, [
      { you: "Open Make a game, tap a square's When slot", expect: "Its setup, When's choices in view", do: async (p) => {
        await makeDoor(p);
        await p.locator('[data-make-square^="pool-"] [data-make-slot="part"]').first().click();
      }, wait: 800, check: async (a, bf, p) => /when/i.test(await sheetText(p)) },
      { you: "Mis-tap Draft in turns", expect: "It's chosen; the sentence says drafts; nothing made", do: (p) => p.locator('[data-make-how="draft"]').click(), wait: 500, check: async (a, bf, p) => /drafts 1 player/i.test(await sheetText(p)) },
      { you: "Tap Pick in private again", expect: "Back as it was", do: (p) => p.locator('[data-make-how="pick"]').click(), wait: 500, check: async (a, bf, p) => /picks 1 player/i.test(await sheetText(p)) },
      { you: "The sheet's Back", expect: "The squares again, the sheet still open", do: (p) => p.getByRole("button", { name: "Back" }).first().click(), wait: 800, check: async (a, bf, p) => /starting point/i.test(await sheetText(p)) },
      { you: "The phone's Back", expect: "Make a game closes; nothing made", do: phoneBack, wait: 1500 },
    ]);
    await scenario("make-draft-turns-built", "A draft in turns, made", "Round 7's path 1: Draft in turns, Start it, the draft room.", b, [
      { you: "Open Make a game, the pool, Draft in turns", expect: "The sentence says drafts; a minute a pick", do: async (p) => {
        await makeDoor(p);
        await p.locator('[data-make-square^="pool-"] button').first().click();
        await p.locator('[data-make-how="draft"]').click();
      }, wait: 600, check: async (a, bf, p) => /a minute a pick/i.test(await sheetText(p)) },
      { you: "Tap Start it", expect: "Made; the draft room's door: start it when everyone's in", do: (p) => p.locator("[data-make-start]").click(), wait: 4000, check: async (a, bf, p) => /draft room/i.test(await sheetText(p)) },
      { you: "Tap Open the draft room", expect: "The draft room: who's in, start the draft", do: (p) => p.locator("[data-make-room]").click(), wait: 3000, check: (a) => /\/draft$/.test(a.path) },
    ]);

    // Round 15 (2026-11-30, the stats plan): a sports pick as someone who doesn't follow these teams, looking for the numbers at the
    // moment of the pick; then the fan midweek looking for the league's best.
    const pageSays = (p) => p.locator("main, body").first().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
    await scenario("stats-make-pick", "A touchdown pool on the rest of the game: who's actually good?", "Andrew doesn't follow the Jets. He'll take whoever the numbers say.", b, [
      { you: "The live game's sheet, Make a game, the touchdown pool", expect: "Its setup; the sentence over Start it", do: async (p) => {
        await makeDoor(p);
        await p.locator('[data-make-square^="pool-"] button').first().click();
      }, wait: 1000 },
      { you: "Tap Start it", expect: "My pick: each player with a number that says how often they score", do: (p) => p.locator("[data-make-start]").click(), wait: 4000, check: async (a, bf, p) => (await p.locator("[data-pick-list] [data-pick-row]").count()) > 0 && /touchdowns a game/i.test(await sheetText(p)) },
      { you: "Tap a player's name to see their season", expect: "Their numbers, without picking them", do: (p) => p.locator("[data-pick-list] [data-open-row]").nth(1).click({ timeout: 8000 }), wait: 1200, check: async (a, bf, p) => (await p.locator("[data-ring][aria-pressed=true]").count()) === 0 && (await p.locator("[data-player-sheet]").count()) > 0 },
      { you: "Phone Back", expect: "The pick as I left it, nothing picked", do: phoneBack, wait: 1200, check: async (a, bf, p) => (await p.locator("[data-player-sheet]").count()) === 0 && (await p.locator('[data-ring][aria-pressed="true"]').count()) === 0 },
      { you: "Tap Stats", expect: "The league's table on touchdowns a game, rings on this game's players", do: (p) => p.locator('[data-pick-view] [data-two-way="stats"]').first().click({ timeout: 6000 }), wait: 1200, check: async (a, bf, p) => (await p.locator("[data-pick-stats] [data-ring]").count()) > 0 },
      { you: "Escape", expect: "Closes; the game made, my pick not locked", do: (p) => p.keyboard.press("Escape"), wait: 1500 },
    ]);
    await scenario("stats-leaders", "Midweek: who are the best receivers this year?", "Conor's setting up for Sunday and wants the league's leaders.", b, [
      { you: "Open the league's This week", expect: "Somewhere to see players, or leaders", do: openWeek, wait: 2000, check: async (a, bf, p) => /leaders|players|stats/i.test(await pageSays(p)) },
      { you: "Open Players", expect: "Every player by the numbers; Receiving sorted by yards a game", do: async (p) => (await p.goto(`${BASE}/league/${FB}/players`, { waitUntil: "load" }), await p.locator('[data-table-chip="receiving"]').click({ timeout: 10000 })), wait: 1500, check: async (a, bf, p) => (await p.locator('[data-league-players] [data-row]').count()) > 0 && (await p.getAttribute("[data-stats]", "data-chip")) === "receiving" },
      { you: "Tap a receiver", expect: "Their last five games against their average, then every game", do: (p) => p.locator("[data-league-players] [data-open-row]").first().click({ timeout: 6000 }), wait: 1500, check: async (a, bf, p) => (await p.locator("[data-player-sheet]").count()) > 0 },
      { you: "Phone Back", expect: "The list as I left it, Receiving", do: phoneBack, wait: 1200, check: async (a, bf, p) => (await p.locator("[data-player-sheet]").count()) === 0 && (await p.getAttribute("[data-stats]", "data-chip")) === "receiving" },
      { you: "Open Schedule", expect: "Teams; one's players", do: (p) => p.goto(`${BASE}/league/${FB}/schedule`, { waitUntil: "load" }), wait: 3000 },
      { you: "Open the Eagles", expect: "Their schedule and their players' numbers", do: (p) => p.goto(`${BASE}/league/${FB}/schedule?team=9311`, { waitUntil: "load" }), wait: 3500, check: async (a, bf, p) => /yds|rec|td|stats/i.test(await pageSays(p)) },
      { you: "Open Games", expect: "Games to play; nothing about players", do: (p) => p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" }), wait: 3000 },
      { you: "The live game's sheet", expect: "Who's doing what in it (a box score)", do: async (p) => (await openWeek(p), await p.locator('[data-game-card="93202"] [data-card-open]').click({ timeout: 8000 })), wait: 2500, check: async (a, bf, p) => /yds|rec|rush|pass/i.test(await sheetText(p)) },
      { you: "Escape", expect: "This week", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);

    // BACKLOG 305 (round 14): a made game's name in the lists. Alex has the two pools above on Eagles at Jets; the couch makes more
    // through the real route: Alex a Pick'em on Cowboys at Eagles and a season-long one on the Eagles, Riley Squares on Cowboys at
    // Eagles (the couch told), Jordan a Pick'em on Cowboys at Giants (both for Alex to join).
    const long = /· [^·]+ (?:at|vs) [^·]+, Week \d+/;
    const made = [];
    if (!ONLY || ONLY.includes("names-lists")) {
      const st = async (who, body) => {
        const r = await w.who[who].call("POST", `/api/sports/start?couch=${fx.couchId}`, { league: FB, tell: false, ...body });
        if (r.status !== 200) console.log(`  (${who} couldn't start ${body.game}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
        else made.push(r.body.name ?? body.game);
      };
      await st("alex", { team: "9311", games: ["93203"], game: "pickem" });
      await st("alex", { team: "9311", whole: "season", game: "pickem" });
      await st("riley", { team: "9312", games: ["93203"], game: "squares", tell: true });
      await st("jordan", { team: "9313", games: ["93204"], game: "pickem" });
    }
    const rowsSay = (sel) => async (a, bf, p) => {
      const t = await p.locator(sel).allTextContents();
      return t.length > 0 && !t.some((x) => long.test(x));
    };
    await scenario("names-lists", "My games in a list, by what they are", `The couch made: ${made.join("; ") || "(none)"}. Can I tell them apart at a glance?`, b, [
      { you: "Open the couch's All games", expect: "Each game I play by its kind, then what it's on; no long name cut short", do: (p) => p.goto(`${BASE}/home?page=break`, { waitUntil: "load" }).then(() => p.locator("[data-playing]").first().waitFor({ timeout: 20000 })), wait: 2000, check: rowsSay("[data-playing]") },
      { you: "Scroll to Join a game", expect: "Riley's Squares and Jordan's Pick'em, each by kind and game", do: (p) => p.locator("[data-break-join]").scrollIntoViewIfNeeded(), wait: 1200, check: rowsSay("[data-break-join] [data-join-row], [data-break-join] > div") },
      { you: "Open the league's Games tab", expect: "Your games here: the same names", do: (p) => p.goto(`${BASE}/league/${FB}/games`, { waitUntil: "load" }).then(() => p.locator("[data-your-game]").first().waitFor({ timeout: 20000 })), wait: 2000, check: rowsSay("[data-your-game]") },
      { you: "Scroll to With the couch", expect: "The games to join, the same way", do: (p) => p.locator("[data-games-couch]").scrollIntoViewIfNeeded(), wait: 1200, check: rowsSay("[data-join-row]") },
      // Since the couch-quiet round (2026-12-06) the hub's feed leaves sports to the league: no "started Squares" line there.
      { you: "Open the hub", expect: "The couch's news without football (the Squares are the league's news)", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 4000 },
      { you: "Scroll the hub", expect: "On the couch: no sports game started", do: (p) => p.mouse.wheel(0, 900), wait: 1500, check: async (a, bf, p) => !/Squares|Pick'em/i.test(await p.locator("[data-feed-list]").innerText().catch(() => "")) },
      { you: "Open the bell", expect: "Riley's Squares: what and on which game, no team season", do: (p) => p.locator("[data-bell]").first().click({ timeout: 8000 }), wait: 5000, check: async (a, bf, p) => !/2026 season/i.test(await sheetText(p)) },
    ]);

    await scenario("baseball-week", "A daily sport's This week", "Baseball plays every day: its week should read as days, the game card the same as football's.", b, [
      { you: "Open the baseball league's This week", expect: "Your team's next game first, the card as football's", do: (p) => p.goto(`${BASE}/league/${MB}/week`, { waitUntil: "load" }), wait: 3500 },
      { you: "Scroll down", expect: "The rest of the week, More to play, Every team", do: (p) => p.mouse.wheel(0, 700), wait: 1200 },
      { you: "Open the Schedule tab", expect: "The league's games a day at a time", do: (p) => p.locator("nav a", { hasText: "Schedule" }).first().click({ timeout: 8000 }), wait: 2500, check: (a) => /\/schedule/.test(a.path) },
    ]);

    await scenario("baseball-series", "A team's month, a series, then Back twice", "Two levels deep, Back unwinds one at a time.", b, [
      { you: "Open the Yankees' schedule", expect: "Their month, the Orioles series a band", do: (p) => p.goto(`${BASE}/league/${MB}/schedule?team=9411`, { waitUntil: "load" }).then(() => p.locator("[data-sched-monthview]").waitFor({ timeout: 20000 })), wait: 1500 },
      { you: "Tap the series row", expect: "The series sheet", do: (p) => p.locator("[data-series-row]").first().click({ timeout: 8000 }), wait: 1500, check: dialogOpen },
      { you: "Tap one of its games", expect: "That game's sheet (with a way back to the series)", do: (p) => p.locator("[data-series-sheet] [data-series-game] button").first().click({ timeout: 8000 }), wait: 1500 },
      { you: "Phone Back", expect: "The series sheet again", do: phoneBack, wait: 1500 },
      { you: "Phone Back", expect: "The month, no sheet", do: phoneBack, wait: 1500, check: (a) => !dialogOpen(a) && /team=9411/.test(a.path) },
    ]);
  } finally {
    await b.close().catch(() => {});
    await w.close();
    if (!args.includes("--keep")) await world.cleanup(pool);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// Round 3's world: the hub, a show's Games tab, Start a game's later steps and the reveal, on new-fixture's couch (alex runs the
// games; sam is revealed only through Episode 3, so Episodes 4 and 5 wait for him). Nothing aired is changed.

async function moreWorld(pool, fx) {
  const sid = fx.seasonId;
  const hide = () =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    });
  const a = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  await a.page.context().addInitScript(hide);
  const sam = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width: W, height: 844 });
  await sam.page.context().addInitScript(hide);
  const { rows: was } = await pool.query("SELECT league_id, results_seen_through FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE u.username = $1", [fixture.username("sam")]);
  try {
    const seen = async () => (await pool.query("SELECT min(results_seen_through)::int AS n FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE u.username = $1 AND m.league_id = ANY($2::uuid[])", [fixture.username("sam"), Object.values(fx.leagues).filter(Boolean).slice(0, 3)])).rows[0].n;
    const tonight = `${BASE}/show/${sid}/tonight`;
    const games = `${BASE}/show/${sid}/games`;
    const showResults = (p) => p.locator("button, a", { hasText: /Show results/ }).first();

    await scenario("hub-look", "The hub, first look", "What someone sees first, and whether a tap and Back keep their place.", a, [
      { you: "Open the app", expect: "My couch, my shows, what's next (not grey boxes for long)", do: async (p) => {
        await p.goto(`${BASE}/home`, { waitUntil: "load" });
        await p.locator('a[href*="/show/"]').first().waitFor({ timeout: 20000 });
      }, wait: 1500 },
      { you: "Scroll down a screen", expect: "More of my shows and couches", do: (p) => p.mouse.wheel(0, 800), wait: 1200 },
      { you: "Tap the show", expect: "Its Tonight", do: (p) => p.locator('a[href*="/show/"]').first().click({ timeout: 8000 }), wait: 2500, check: (x) => /\/show\//.test(x.path) },
      { you: "Phone Back", expect: "The hub where I'd scrolled to", do: phoneBack, wait: 2000, check: (x, bf) => /\/home/.test(x.path) },
    ]);

    await scenario("games-tab", "A show's Games tab: into a game and back", "Opening a game from the list and coming back to the same place.", a, [
      { you: "Open the Games tab", expect: "My games for Ep 6 and my longer games", do: (p) => p.goto(games, { waitUntil: "load" }), wait: 3000 },
      { you: "Scroll to the longer games", expect: "Outlast, Weekly Lineup, Survival Pool", do: (p) => p.getByText("Your longer games", { exact: false }).first().scrollIntoViewIfNeeded(), wait: 800 },
      { you: "Tap Weekly Lineup", expect: "That game's own page", do: (p) => p.getByText("Weekly Lineup", { exact: false }).first().click({ timeout: 8000 }), wait: 3000 },
      { you: "Phone Back", expect: "The Games tab, where I was", do: phoneBack, wait: 2000, check: (x) => /\/games/.test(x.path) },
    ]);

    await scenario("wizard-deep", "Start a game, three steps in, then back out", "Choosing, changing a setting, then leaving: does it keep or ask?", a, [
      { you: "Open the Games tab, Start a one-episode game", expect: "Choose a game", do: async (p) => {
        await p.goto(games, { waitUntil: "load" });
        await p.waitForTimeout(2500);
        await p.getByText("Start a one-episode game").first().click({ timeout: 8000 });
      }, wait: 2500, check: dialogOpen },
      { you: "Tap Outlast", expect: "Set it up", do: (p) => p.locator("[role=dialog]").getByText("Outlast", { exact: true }).first().click({ timeout: 8000 }), wait: 2000 },
      { you: "Tap the first setting row", expect: "That setting's choices", do: (p) => p.locator("[role=dialog] [data-gallery-rows] button, [role=dialog] [data-open-row]").first().click({ timeout: 8000 }), wait: 1800, optional: true },
      { you: "Phone Back", expect: "Back to Set it up, my choice kept", do: phoneBack, wait: 1800, check: dialogOpen },
      { you: "Tap the sheet's X", expect: "Closes, or asks whether to lose the setup", do: (p) => p.locator("[role=dialog] button[aria-label=Close]").last().click({ timeout: 6000 }), wait: 1800 },
      { you: "Start a one-episode game again", expect: "Choose a game, led by Pick up where you left off (Outlast)", do: (p) => p.getByText("Start a one-episode game").first().click({ timeout: 8000 }), wait: 2500, check: async (x, bf, p) => (await p.locator("[data-gallery-resume]").count()) === 1 },
      { you: "Tap Pick up where you left off", expect: "Set it up, as I left it", do: (p) => p.locator("[data-gallery-resume]").click({ timeout: 6000 }), wait: 1800, check: (x) => x.dialogs.some((d) => /Set it up/i.test(d)) },
      { you: "Escape", expect: "Closes", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);

    // Round 16 (2026-11-30, the Start a game redesign: docs/design-round/start-a-game-journey.md): three people start a season
    // game as they would, mistakes included, on today's Start a game; the same walks run on the redesign.
    const openStart = async (p) => {
      await p.goto(games, { waitUntil: "load" });
      await p.waitForTimeout(2500);
      await p.getByText(/^Start a (one-episode )?game/).first().click({ timeout: 8000 });
    };
    const inView = async (p, text) => {
      const box = await p.locator("[role=dialog]").last().getByText(text, { exact: true }).first().boundingBox().catch(() => null);
      return !!box && box.y >= 0 && box.y + box.height <= 844;
    };
    const sheetText = (p) => p.locator("[role=dialog]").last().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
    await scenario("start-fantasy", "A fantasy league for the rest of the season: 5 each, 3 play a week", "Conor tinkers. He knows the game he wants and wants to set its size and length, then see what he made.", a, [
      { you: "Open the Games tab, tap Start a game", expect: "Every kind of game, a season's first", do: openStart, wait: 2500, check: dialogOpen },
      { you: "Look for Fantasy league", expect: "In the first view, its size on it (5 each, 3 play)", do: async () => {}, wait: 300, check: async (x, bf, p) => inView(p, "Fantasy league") },
      { you: "Tap Fantasy league", expect: "Its setup on one screen: how long, team size, how you win, Start", do: (p) => p.locator("[role=dialog]").getByText("Fantasy league", { exact: true }).first().click({ timeout: 8000 }), wait: 2000 },
      { you: "Look for the team size without scrolling", expect: "Team size as a control in the first view", do: async () => {}, wait: 300, check: async (x, bf, p) => inView(p, "Your team") || inView(p, "Team size") },
      { you: "Tap the team row", expect: "Its choices open in place under it", do: (p) => p.locator("[role=dialog] button", { hasText: /your team|team size/i }).first().click({ timeout: 8000 }), wait: 1800 },
      { you: "Phone Back", expect: "The setup as I left it", do: phoneBack, wait: 1800, check: dialogOpen },
      { you: "Tap The rest of the season", expect: "Chosen; the game's summary over Start says it", do: (p) => p.locator("[role=dialog]").getByText(/rest of the season/i).first().click({ timeout: 8000 }), wait: 1500 },
      { you: "Scroll to Start", expect: "Start a short way down, the summary over it", do: (p) => p.locator("[role=dialog] [data-gallery-start]").first().scrollIntoViewIfNeeded({ timeout: 6000 }), wait: 1200 },
      { you: "Escape", expect: "Closes, nothing started", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
    await scenario("start-pool-fast", "A survival pool, as fast as it goes", "Andrew drives by: he wants a pool for the couch and back to his phone in seconds.", a, [
      { you: "Open the Games tab, tap Start a game", expect: "Every kind of game", do: openStart, wait: 2500, check: dialogOpen },
      { you: "Look for a survival pool", expect: "A pool in the first view", do: async () => {}, wait: 300, check: async (x, bf, p) => inView(p, "Survival pool") },
      { you: "Type survival pool into the search", expect: "It first", do: (p) => p.locator("[role=dialog] input[data-gallery-find]").first().fill("survival pool", { timeout: 8000 }), wait: 1500 },
      { you: "Tap Survival pool", expect: "Its setup, ready to start as it is", do: (p) => p.locator("[role=dialog]").getByText("Survival pool", { exact: true }).first().click({ timeout: 8000 }), wait: 2000 },
      { you: "Look for Start", expect: "Start in the first view", do: async () => {}, wait: 300, check: async (x, bf, p) => {
        const box = await p.locator("[role=dialog] [data-gallery-start]").first().boundingBox().catch(() => null);
        return !!box && box.y + box.height <= 844;
      } },
      { you: "Escape", expect: "Closes, nothing started", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
    await scenario("start-tonight", "Something quick for tonight's episode only", "Joanna's on the sofa, the episode in ten minutes; she taps around, taps the wrong thing, changes her mind.", a, [
      { you: "Open the Games tab, tap Start a game", expect: "Tonight's quick games easy to find", do: openStart, wait: 2500, check: dialogOpen },
      { you: "Tap the Pools chip by mistake", expect: "The pools; nothing chosen", do: (p) => p.locator("[role=dialog] [data-gallery-chip]").nth(2).click({ timeout: 8000 }), wait: 1500 },
      { you: "Phone Back", expect: "Still choosing (a chip isn't a step)", do: phoneBack, wait: 1800, check: dialogOpen },
      { you: "Start a game again (if Back closed it)", expect: "Where I was", do: async (p) => { if (!(await p.locator("[role=dialog]").count())) await p.getByText(/^Start a (one-episode )?game/).first().click({ timeout: 8000 }); }, wait: 2500 },
      { you: "Tap Prediction sheet", expect: "Just this episode, 3 guesses, Start near", do: (p) => p.locator("[role=dialog]").getByText("Prediction sheet", { exact: true }).first().click({ timeout: 8000 }), wait: 2000, check: async (x, bf, p) => /Episode \d+/.test(await sheetText(p)) },
      { you: "Tap the questions' row", expect: "The questions open in place", do: (p) => p.locator("[role=dialog] button", { hasText: /what everyone answers|questions/i }).first().click({ timeout: 8000 }), wait: 1800 },
      { you: "Phone Back", expect: "The setup as it was", do: phoneBack, wait: 1800, check: dialogOpen },
      { you: "Tap the sheet's X", expect: "Closes, or asks", do: (p) => p.locator("[role=dialog] button[aria-label=Close]").last().click({ timeout: 6000 }), wait: 1500 },
    ]);

    await scenario("reveal-back", "Reveal an episode, then back out part-way", "A reveal is a show: leaving it mid-way, is the episode revealed or not, and can I see it again?", sam, [
      { you: "Open Tonight (through Ep 3)", expect: "Catch up, Watched some already? Show results", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3500 },
      { you: "Tap Watched some already? Show results", expect: "Which episode I'm up to, or Episode 4's reveal", do: (p) => showResults(p).click({ timeout: 8000 }), wait: 2500 },
      { you: "Tap Episode 4's row (the last one I've seen)", expect: "Episode 4 chosen; a clear go button (show its results)", do: (p) => p.locator("[role=dialog]").getByText("Aired · not seen yet").first().click({ timeout: 8000 }), wait: 2000 },
      { you: "Tap Yes, Ep 4", expect: "Episode 4's reveal starts, full screen", do: (p) => p.locator("[role=dialog] button", { hasText: "Yes, Ep 4" }).first().click({ timeout: 8000 }), wait: 4000 },
      { you: "Phone Back mid-reveal", expect: "Out of the reveal; it says whether Episode 4 counts as revealed", do: phoneBack, wait: 2500 },
      { you: "Look at Tonight", expect: "Through Ep 4, and a row offering Episode 4's reveal (I left it early)", do: async () => console.log(`    [sam is revealed through Episode ${await seen()}]`), check: async (x, bf, p) => (await p.locator('[data-left-reveal="4"]').count()) === 1 },
      { you: "Tap Watch it", expect: "Episode 4's reveal again", do: (p) => p.locator("[data-left-reveal-watch]").click({ timeout: 8000 }), wait: 3500, check: (x) => /page=reveal/.test(x.path) },
      { you: "Phone Back", expect: "Tonight; the row's gone (I chose to watch it)", do: phoneBack, wait: 2500, check: async (x, bf, p) => /\/tonight$/.test(x.path) && (await p.locator("[data-left-reveal]").count()) === 0 },
    ]);

    await scenario("catchup-back", "Catch up, then back out", "Catch up starts the next episode: backing out leaves nothing started.", sam, [
      { you: "Open Tonight", expect: "Catch up", do: (p) => p.goto(tonight, { waitUntil: "load" }), wait: 3500 },
      { you: "Tap Catch up", expect: "It asks first (where I am, what locks)", do: (p) => p.locator("button", { hasText: /^\s*Catch up\s*$/i }).first().click({ timeout: 8000 }), wait: 2500 },
      { you: "Phone Back", expect: "Tonight again, nothing started", do: phoneBack, wait: 2500, check: (x) => /\/tonight$/.test(x.path) },
    ]);
  } finally {
    await a.close().catch(() => {});
    await sam.close().catch(() => {});
    if (!args.includes("--keep")) for (const r of was) await pool.query("UPDATE league_memberships m SET results_seen_through = $2 FROM \"user\" u WHERE u.id = m.user_id AND u.username = $3 AND m.league_id = $1", [r.league_id, r.results_seen_through, fixture.username("sam")]);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// Round 6 (2026-11-30, a human walkthrough design session: BACKLOG 306): coming to a game's watch along late, or after it's over.
// "Navigating to a game that occurred earlier I can enter the watch along view either from the beginning or at a certain time before
// getting spoiled ... what if I want to join technically at the end of the game, I just want to see the chat, top reddit comments
// and their timestamps, any games that went on on the couch."

async function lateWorld(pool) {
  const live = require("./sport-live-fixture");
  const { api: signIn } = require("./browser");
  const hide = (b) =>
    b.page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      })
    );
  // Each follows the home team, as a fan would (its games lead This week), before the browser opens; `follow: false`, a neutral fan
  // (round 12: no side in the game).
  const as = async (who, w, { follow = true } = {}) => {
    const api = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
    await api.call("POST", "/api/sports/follow", { league: w.league, team: w.home.id, follow });
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
    await hide(b);
    return b;
  };
  /** The couch talking on the game, said by jordan and alex (with `from`, a recorded moment: the first at it, then 20 minutes apart,
   *  on the game's own timeline, as lines said during it are). */
  const talk = async (w, from) => {
    const lines = [["jordan", "Here we go"], ["alex", "That's a pick six, no way"], ["jordan", "Defence is asleep"], ["alex", "Called it at the half"]];
    for (const [who, text] of lines) {
      const api = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
      await api.call("POST", `/api/sports/league/chat?league=${encodeURIComponent(w.league)}&couch=${w.couchId}`, { text, event: w.event, eventName: `${w.away.short} at ${w.home.short}` });
    }
    if (from != null)
      await pool.query(
        `UPDATE chat_messages c SET created_at = to_timestamp($2::float8 / 1000.0) + ((o.n - 1) * interval '20 minutes')
           FROM (SELECT id, row_number() OVER (ORDER BY created_at) AS n FROM chat_messages WHERE sports_league = $1) o
          WHERE c.id = o.id`,
        [w.league, from]
      );
  };
  const week = (w) => `${BASE}/league/${w.league}/week`;
  const card = (p, w) => p.locator(`[data-game-card="${w.event}"]`).first();
  const openWeek = (w) => (p) => p.goto(week(w), { waitUntil: "load" }).then(() => card(p, w).waitFor({ timeout: 30000 }));
  const cardState = (p, w) => card(p, w).getAttribute("data-card-state").catch(() => null);
  const openSheet = (w) => (p) => card(p, w).locator("[data-card-open]").click({ timeout: 8000 });
  const sheetText = (p) => p.locator("[role=dialog]").last().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");

  // On now, 70 minutes in: Joanna (riley) started her stream 40 minutes late.
  let w = await live.up(pool, { into: 70, reddit: true });
  let r = null, s = null, a = null;
  try {
    await talk(w, null);
    // Round 7 (BACKLOG 306 built): the round 6 walks again, on Watch from, Welcome back, Skip to the end and the recap.
    const held = async (p) => (await p.locator("[data-sport-score]").allTextContents()).every((t) => !/\d/.test(t));
    const clockMode = (p) => p.locator("[data-sport-clock]").first().getAttribute("data-sport-clock").catch(() => null);
    const outOfLive = (x) => !/page=live/.test(x.path);
    const tapAlong = (p) => p.locator("[data-game-live] button").first().click({ timeout: 8000 });
    // Where someone left a game, as the live view keeps it (place.ts) with its clock (live-view.tsx clockKey).
    // On the phone and with the account (slice 2), as the live view leaves it.
    const leaveAt = async (b, w, clock, left, who) => {
      const api = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
      await api.call("POST", "/api/sports/places", { game: w.event, league: w.league, place: left, clock });
      await b.page.context().addInitScript(([k1, v1, k2, v2]) => (localStorage.setItem(k1, v1), localStorage.setItem(k2, v2)), [`gys-sport-clock:${w.league}:${w.event}`, JSON.stringify(clock), `gys-sport-left:${w.event}`, JSON.stringify(left)]);
    };
    r = await as("riley", w);
    await scenario("late-behind", "The game's on; my stream started 40 minutes late", "Joanna wants to watch along from where her stream is, and not see the score first.", r, [
      { you: "Open the app (the hub)", expect: "Nothing gives the score away; the game's there to watch along", do: (p) => p.goto(`${BASE}/`, { waitUntil: "load" }), wait: 4000 },
      { you: "Open the league's This week", expect: "The game's card, its score held until I say how I'm watching", do: openWeek(w), wait: 2500, check: async (x, bf, p) => (await cardState(p, w)) !== "live" },
      { you: "Tap the card's top line", expect: "Its sheet: Watch along, asking where I am before anything shows", do: openSheet(w), wait: 2000, check: async (x, bf, p) => /watch along/i.test(await sheetText(p)) },
      { you: "Tap Watch along", expect: "Watch from: the game clock up front, nothing of the game yet", do: tapAlong, wait: 3500, check: async (x, bf, p) => (await p.locator("[data-watch-from]").count()) > 0 && (await held(p)) },
      { you: "Tap Q2", expect: "Q2 chosen; the button says Watch from the start of the 2nd quarter", do: (p) => p.locator('[data-watch-period="2"]').click({ timeout: 8000 }), wait: 600, check: async (x, bf, p) => (await p.locator('[data-watch-period="2"]').getAttribute("aria-checked")) === "true" },
      { you: "Type her TV's clock, 11:14", expect: "The button says Watch from Q2 11:14", do: (p) => p.locator("[data-watch-clock]").fill("1114"), wait: 600, check: async (x, bf, p) => /Q2 11:14/.test((await p.locator('[data-play="watch-from"]').textContent()) ?? "") },
      { you: "Tap Watch from Q2 11:14", expect: "Her own clock at Q2 11:14: the score as it was then", do: (p) => p.locator('[data-play="watch-from"]').click({ timeout: 8000 }), wait: 2500, check: async (x, bf, p) => (await clockMode(p)) === "synced" && !(await held(p)) },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
    await r.close().catch(() => {});
    r = null;
    // Riley was live, stepped out at Q2 3:00 and came back 34 minutes later (round 2: Welcome back).
    r = await as("riley", w);
    await leaveAt(r, w, { mode: "live" }, { wall: Date.now() - 34 * 60_000, moment: w.first + 50 * 60_000, words: "Q2 3:00", mode: "live", running: true }, "riley");
    await scenario("welcome-back", "I stepped out for 34 minutes while watching live", "Back in the watch along: start where I left off, not forced live.", r, [
      { you: "Open This week, the game's sheet", expect: "The sheet", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 2000, check: dialogOpen },
      { you: "Tap Watch along", expect: "Welcome back: back where I left off, or carry on; nothing new shown", do: tapAlong, wait: 3500, check: async (x, bf, p) => /welcome back/i.test(await sheetText(p)) && (await held(p)) },
      { you: "Tap Back where you left off", expect: "My own clock from Q2 3:00", do: (p) => p.locator('[data-play="welcome-back"]').click({ timeout: 8000 }), wait: 2500, check: async (x, bf, p) => (await clockMode(p)) === "synced" && !x.dialogs.some((d) => /welcome/i.test(d)) },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
    await r.close().catch(() => {});
    r = null;
    // Round 12 (the user, 2026-11-30: "say im watching this game but i have no real allegiance towards either team. i as a user am
    // confused to see that title"): every door to a game Alex plays on Cardinals at 49ers, as a fan of neither side. Where each lands.
    a = await as("alex", w, { follow: false });
    {
      // The Pick'em's season (the 49ers' team season the game is filed under), for the old links.
      const seasonIdOf = (await pool.query("SELECT season_id FROM season_events WHERE league = $1 AND event_id = $2 LIMIT 1", [w.league, w.event])).rows[0]?.season_id;
      const seasonTitle = async (x, bf, p) => !/2026 season/i.test((await p.locator("h1:visible, h2:visible").allTextContents()).join(" "));
      // Round 13 (built): every way in lands on the game; its page is titled by its question, kicked by the game and the league's week.
      const onGame = async (x, bf, p) => (await seasonTitle(x, bf, p)) && /who wins/i.test((await p.locator("[data-game-card-name]").textContent().catch(() => "")) ?? "") && (await p.locator("[data-sport-picks]").count()) > 0;
      await scenario("season-doors", "A game I play, as a fan of neither team: every way in", "Alex made the Pick'em on Cardinals at 49ers; he roots for nobody here.", a, [
        { you: "Open the app (the hub)", expect: "The game's score, with my game on it", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 4000 },
        { you: "Tap the game's score (it has my controller)", expect: "The game's sheet: its score, Watch along, my Pick'em; not a team's season", do: (p) => p.locator(`[data-bug="${w.event}"]`).first().click({ timeout: 8000 }), wait: 4000, check: async (x, bf, p) => dialogOpen(x) && (await seasonTitle(x, bf, p)) && (await p.locator(`[data-game-sheet="${w.event}"]`).count()) > 0 },
        { you: "Escape; open the couch's All games, tap my Pick'em", expect: "My Pick'em: \"Who wins?\", kicked by the game and the week", do: async (p) => (await p.keyboard.press("Escape"), await p.goto(`${BASE}/home?page=break`, { waitUntil: "load" }), await p.locator("[data-playing]").filter({ hasText: /Pick/ }).first().click({ timeout: 8000 })), wait: 5000, check: onGame },
        { you: "Open the league's Games tab, tap my Pick'em", expect: "The same page", do: async (p) => (await p.goto(`${BASE}/league/${w.league}/games`, { waitUntil: "load" }), await p.locator("[data-your-game]").first().click({ timeout: 8000 })), wait: 5000, check: onGame },
        { you: "Phone Back", expect: "The league's Games tab", do: phoneBack, wait: 2500, check: (x) => /\/league\/.+\/games/.test(x.path) },
        { you: "This week: the game's sheet, then my Pick'em in On the couch", expect: "The same page", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p), await p.locator("[data-couch-game]").first().click({ timeout: 8000 })), wait: 5000, check: onGame },
        { you: "Scroll the page", expect: "The couch's picks side by side; How it plays in a game's words", do: (p) => p.mouse.wheel(0, 700), wait: 1200, check: async (x, bf, p) => (await p.locator("[data-sport-how]").count()) > 0 && (await p.getByText(/The season|episode/i).count()) === 0 },
        { you: "Phone Back", expect: "The game's sheet, or This week", do: phoneBack, wait: 2500 },
        { you: "An old link: the team season's Tonight", expect: "The league's This week", do: async (p) => p.goto(`${BASE}/show/${seasonIdOf}/tonight`, { waitUntil: "load" }), wait: 4000, check: (x) => /\/league\/.+\/week/.test(x.path) },
        { you: "An old link: the team season's Games tab", expect: "The league's Games tab", do: async (p) => p.goto(`${BASE}/show/${seasonIdOf}/games`, { waitUntil: "load" }), wait: 4000, check: (x) => /\/league\/.+\/games/.test(x.path) },
      ]);
      // Where the proposal sends those doors (docs/design-round/season-page-proposal.md): the screens that already exist.
      await scenario("season-dest", "The proposal's destinations, as they are today", "The game's sheet for anyone; the team's page for a fan.", a, [
        { you: "This week: the game's sheet", expect: "The game: its score, Watch along, my Pick'em on it", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 3000 },
        { you: "A fan: the team's own page (Schedule, the team)", expect: "The 49ers: Follow, their season, their schedule", do: (p) => p.goto(`${BASE}/league/${w.league}/schedule?team=${w.home.id}`, { waitUntil: "load" }), wait: 4000 },
        { you: "The league's Games tab", expect: "My games in this league", do: (p) => p.goto(`${BASE}/league/${w.league}/games`, { waitUntil: "load" }), wait: 4000 },
      ]);
    }
    await a.close().catch(() => {});
    a = null;

    // The stand-ins closed; the next up() clears the rows (live.down would end the app's pool, which up() needs again).
    await w.espn.close().catch(() => {});
    await w.reddit?.close().catch(() => {});

    // Calls in the chat (Make a game step 5): the game on, replayed 6 times as fast, so a drive plays out in the walk (and Jordan has
    // time to call it before its first snap).
    w = await live.up(pool, { into: 70, speed: 6 });
    a = await as("alex", w);
    const goLive = async (p) => {
      await openWeek(w)(p);
      await openSheet(w)(p);
      await p.waitForTimeout(1500);
      await tapAlong(p);
      await p.locator('[data-watch-other="live"]').click({ timeout: 15000 });
    };
    const callState = (p) => p.locator("[data-call-card]").first().getAttribute("data-call-state").catch(() => null);
    await scenario("call-drive", "A call on the next drive, from the chat's game button", "Alex wants everyone to call how the next drive ends.", a, [
      { you: "Watch along, live", expect: "The live view", do: goLive, wait: 3000, check: async (x, bf, p) => (await clockMode(p)) === "live" },
      { you: "Tap the game button beside Send", expect: "Make a game, Call it there", do: (p) => p.locator("[data-live-calls]").click({ timeout: 8000 }), wait: 2000, check: async (x, bf, p) => (await p.locator('[data-make-square="call-drive"]').count()) > 0 },
      { you: "Tap Call it", expect: "The calls: Next drive, Next score", do: (p) => p.locator('[data-make-chip="call"]').click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator('[data-make-square="call-next"]').count()) > 0 },
      { you: "Tap Next drive", expect: "The question and its four answers; Start it", do: (p) => p.locator('[data-make-square="call-drive"] button').first().click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator('[data-make-call-setup="drive"]').count()) > 0 },
      { you: "Start it", expect: "Made (Undo for 10 s); my call", do: (p) => p.locator("[data-make-start]").click({ timeout: 8000 }), wait: 4000, check: async (x, bf, p) => (await p.locator('[data-make-call="Punt"]').count()) > 0 },
      { you: "Call it: Punt", expect: "Punt chosen", do: (p) => p.locator('[data-make-call="Punt"]').click({ timeout: 8000 }), wait: 1500, check: async (x, bf, p) => (await p.locator('[data-make-call="Punt"]').getAttribute("aria-checked")) === "true" },
      { you: "Close the sheet; wait out the Undo", expect: "The card in the chat: my call, Punt marked", do: async (p) => (await p.keyboard.press("Escape"), await p.waitForTimeout(12000)), wait: 6000, check: async (x, bf, p) => (await p.locator("[data-call-card]").count()) > 0 && (await p.locator('[data-call-card] [data-call-option="Punt"]').getAttribute("aria-checked")) === "true" },
    ]);
    // BACKLOG 308 (round 10): where a call reaches outside the chat. The call's game, as the couch's games read it, and the push a
    // couch member got for it (notifications: what the phone said, and where its tap goes).
    const callGame = async () => {
      const api = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
      const g = await api.call("GET", `/api/couches/${w.couchId}/games`);
      return (g.body?.games ?? []).find((x) => /^Call · /.test(x.name)) ?? null;
    };
    const pushOf = async (who) =>
      (await pool.query("SELECT n.title, n.body, n.link FROM notifications n JOIN \"user\" u ON u.id = n.user_id WHERE u.username = $1 AND n.key LIKE 'started:%' ORDER BY n.created_at DESC LIMIT 1", [fixture.username(who)])).rows[0] ?? null;
    const call = await callGame();
    // Round 11 (BACKLOG 308 built): Riley isn't in the watch along. No push for a call; the game's sheet says Alex's call, just made.
    r = await as("riley", w);
    {
      const told = await pushOf("riley");
      await scenario("call-sheet-fresh", "A call just made, from the game's sheet", "Riley opens This week with the game on: Alex's call is there to answer.", r, [
        { you: `Her phone (a push: ${told ? `"${told.title}"` : "none"})`, expect: "No push for a call: its line in the chat is how the couch hears", do: async () => {}, wait: 200, check: () => !told },
        { you: "Open This week, the game's sheet", expect: "On the couch: Alex's call, 1 min ago, its question: Call it", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 2500, check: async (x, bf, p) => (await p.locator('[data-game-calls][data-calls-state="fresh"]').count()) > 0 },
        { you: "Tap Call it", expect: "The watch along, live (a call's about now), Alex's card in its chat", do: (p) => p.locator("[data-game-calls]").click({ timeout: 8000 }), wait: 5000, check: async (x, bf, p) => /page=live/.test(x.path) && (await clockMode(p)) === "live" && (await p.locator("[data-call-card]").count()) > 0 },
        { you: "Phone Back", expect: "Out of the live view, on This week", do: phoneBack, wait: 2000, check: outOfLive },
      ]);
    }
    await r.close().catch(() => {});
    r = null;
    s = await as("jordan", w);
    await scenario("call-join", "Answering a call on the card, not in it yet", "Jordan sees Alex's call in the chat and calls it in one tap.", s, [
      { you: "Watch along, live", expect: "The live view, Alex's card in the chat", do: goLive, wait: 4000, check: async (x, bf, p) => (await p.locator("[data-call-card]").count()) > 0 },
      { you: "Tap Touchdown on the card", expect: "I'm in, Touchdown marked; 2 in", do: (p) => p.locator('[data-call-card] [data-call-option="Touchdown"]').click({ timeout: 8000 }), wait: 3000, check: async (x, bf, p) => (await p.locator('[data-call-card] [data-call-option="Touchdown"]').getAttribute("aria-checked")) === "true" },
      { you: "Watch the drive play out", expect: "It settles on the card: what happened, and whether I called it", do: async (p) => {
        for (let i = 0; i < 30 && (await callState(p)) !== "settled" && (await callState(p)) !== "off"; i++) await p.waitForTimeout(5000);
      }, wait: 500, check: async (x, bf, p) => ["settled", "off"].includes(await callState(p)) },
      { you: "Look above the chat's input", expect: "Calls tonight: who's got how many", do: async () => {}, wait: 16000, check: async (x, bf, p) => (await p.locator("[data-call-tally]").count()) > 0 },
    ]);
    // After it settled: Jordan's in the call. Every list a game reaches, as he'd come to them later that night (round 11: as designed).
    const noCall = async (x, bf, p) => (await p.getByText(/Call · /).count()) === 0;
    await scenario("call-after", "Later: the call, everywhere else a game shows", "Jordan called a drive; later he looks round the app.", s, [
      { you: "Open the app (the hub)", expect: "Nothing new to play; the call isn't a game of mine", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 4000, check: noCall },
      { you: "Open the couch's All games", expect: "No call among the games", do: (p) => p.goto(`${BASE}/home?page=break`, { waitUntil: "load" }), wait: 4000, check: async (x, bf, p) => (await noCall(x, bf, p)) && (await p.locator(`[data-playing="${call?.leagueId}"]`).count()) === 0 },
      { you: "Open the league's Games tab", expect: "No call among the games", do: (p) => p.goto(`${BASE}/league/${w.league}/games`, { waitUntil: "load" }), wait: 4000, check: noCall },
      { you: "This week: the game's sheet", expect: "On the couch: 1 call tonight, the tally; not a row a call", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 2500, check: async (x, bf, p) => (await p.locator('[data-game-calls="1"]').count()) > 0 && (await noCall(x, bf, p)) },
      { you: "Tap the calls row", expect: "The watch along, at the chat with the card", do: (p) => p.locator("[data-game-calls]").click({ timeout: 8000 }), wait: 4000, check: async (x, bf, p) => /page=live/.test(x.path) && (await p.locator("[data-call-card]").count()) > 0 },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
      { you: "Open the call's page (an old link)", expect: "Alex's call: the card, settled; Open the watch along. Nothing of a season", do: (p) => p.goto(`${BASE}/show/${call?.seasonId}/game/${call?.leagueId}`, { waitUntil: "load" }), wait: 5000, check: async (x, bf, p) => (await p.locator("[data-call-page] [data-call-card]").count()) > 0 && (await p.getByText(/The season|nothing counted/i).count()) === 0 },
      { you: "Tap Open the watch along", expect: "The live view", do: (p) => p.locator('[data-play="call-page-live"]').click({ timeout: 8000 }), wait: 4000, check: async (x) => /page=live/.test(x.path) },
      { you: "Phone Back", expect: "The call's page again", do: phoneBack, wait: 2000, check: async (x, bf, p) => (await p.locator("[data-call-page]").count()) > 0 },
      { you: "Open its season's Tonight", expect: "No call there", do: (p) => p.goto(`${BASE}/show/${call?.seasonId}/tonight`, { waitUntil: "load" }), wait: 5000, check: noCall },
      { you: "Open its season's Games tab", expect: "No call there", do: (p) => p.goto(`${BASE}/show/${call?.seasonId}/games`, { waitUntil: "load" }), wait: 5000, check: noCall },
    ]);
    await s.close().catch(() => {});
    s = null;
    await a.close().catch(() => {});
    a = null;
    await w.espn.close().catch(() => {});
    await w.reddit?.close().catch(() => {});

    // Over an hour ago: the whole game is past. The couch talked through it (stamped during the game).
    w = await live.up(pool, { over: 60, reddit: true });
    await talk(w, w.first + 3 * 60_000);
    s = await as("sam", w);
    await scenario("after-from-start", "It ended an hour ago; I want to watch it from the start", "Riley stayed off her phone all game: she wants it from kickoff, without the score.", s, [
      { you: "Open the app (the hub)", expect: "Nothing gives the final away", do: (p) => p.goto(`${BASE}/`, { waitUntil: "load" }), wait: 4000, check: async (x, bf, p) => (await p.locator(`[data-bug="${w.event}"] [data-bug-ask]`).count()) > 0 },
      // The couch's latest line on a held game is held too (hide.ts lineHeld, tests/sports-couch.test.js): not walked here, since the
      // replay stamps the couch's lines on the recording's clock and the game's kickoff on today's.
      { you: "Open the league's This week", expect: "The game, its final held until I say I've watched it or want it", do: openWeek(w), wait: 2500, check: async (x, bf, p) => (await cardState(p, w)) === "hidden" },
      { you: "Tap the card's eye", expect: "The game's sheet: Watch along, or Show the score", do: (p) => card(p, w).locator("[data-card-eye]").click({ timeout: 8000 }), wait: 2000, check: async (x, bf, p) => dialogOpen(x) && (await p.locator('[data-more="show-score"]').count()) > 0 && !/\b30\b|\b36\b|won/.test(await sheetText(p)) },
      { you: "Tap Watch along", expect: "Watch from, set to kickoff; nothing of the game", do: tapAlong, wait: 3500, check: async (x, bf, p) => /kickoff/i.test((await p.locator('[data-play="watch-from"]').textContent()) ?? "") && (await held(p)) },
      { you: "Tap Watch from kickoff", expect: "My own clock from kickoff: 0 and 0", do: (p) => p.locator('[data-play="watch-from"]').click({ timeout: 8000 }), wait: 2500, check: async (x, bf, p) => (await clockMode(p)) === "synced" && (await p.locator("[data-sport-score]").allTextContents()).every((t) => t.trim() === "0") },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
    await s.close().catch(() => {});
    s = null;
    s = await as("jordan", w);
    await scenario("after-hub-ask", "From the hub: the held game, tapped", "The same sheet as the card's, from the hub's scores.", s, [
      { you: "Open the app (the hub)", expect: "The game held: Final, no score", do: (p) => p.goto(`${BASE}/`, { waitUntil: "load" }), wait: 4000, check: async (x, bf, p) => (await p.locator(`[data-bug="${w.event}"] [data-bug-ask]`).count()) > 0 },
      { you: "Tap the held game", expect: "The game's sheet: Watch along, or Show the score", do: (p) => p.locator(`[data-bug="${w.event}"]`).first().click({ timeout: 8000 }), wait: 2000, check: async (x, bf, p) => (await p.locator("[data-game-live]").count()) > 0 && (await p.locator('[data-more="show-score"]').count()) > 0 },
      { you: "Escape", expect: "Closes; still held", do: (p) => p.keyboard.press("Escape"), wait: 1200, check: async (x, bf, p) => !dialogOpen(x) && (await p.locator(`[data-bug="${w.event}"] [data-bug-ask]`).count()) > 0 },
    ]);
    await s.close().catch(() => {});
    s = null;

    // Slice 2 (BACKLOG 306): Riley's place came with her account. A fresh browser (her tablet), and This week knows where she is.
    s = await as("sam", w);
    await scenario("another-device", "On my tablet after watching from kickoff on my phone", "Where I am comes with my account, not just the phone.", s, [
      { you: "Open the league's This week (a fresh browser)", expect: "The game says where I am, not its final", do: openWeek(w), wait: 4000, check: async (x, bf, p) => (await card(p, w).locator('[data-card-held="place"]').count()) > 0 },
    ]);
    await s.close().catch(() => {});
    s = null;
    // A line said behind live keeps its game moment (slice 2): sam, at Q2 on her own clock, says it now.
    {
      const sam = await signIn({ user: fixture.username("sam"), pass: fixture.PASSWORD, headers: w.headers });
      await sam.call("POST", `/api/sports/league/chat?league=${encodeURIComponent(w.league)}&couch=${w.couchId}`, { text: "Said behind: what a catch", event: w.event, eventName: `${w.away.short} at ${w.home.short}`, moment: w.first + 45 * 60_000 });
    }
    s = await as("jordan", w);
    await scenario("recap-others", "The recap, for someone not in the couch's game", "Jordan wasn't in Alex's Pick'em: the recap still shows it, and Sam's line said behind live sits where she said it.", s, [
      { you: "Open This week, the game's sheet, Watch along", expect: "Watch from", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p), await p.waitForTimeout(1500), await tapAlong(p)), wait: 3500, check: async (x, bf, p) => (await p.locator("[data-watch-from]").count()) > 0 },
      { you: "Skip to the end, Show it", expect: "The recap", do: async (p) => (await p.locator('[data-watch-other="end"]').click({ timeout: 8000 }), await p.locator("[data-watch-show]").click({ timeout: 8000 })), wait: 4000, check: async (x, bf, p) => (await p.locator("[data-recap]").count()) > 0 },
      { you: "Look at the couch's games", expect: "Alex's Pick'em, which I wasn't in, to open", do: async () => {}, wait: 300, check: async (x, bf, p) => (await p.locator("[data-recap-other]").count()) > 0 },
      { you: "Find Sam's line, said behind live", expect: "Stamped in the 2nd quarter, where she said it (not after the final)", do: (p) => p.locator('[data-recap-item="couch"]', { hasText: "Said behind" }).scrollIntoViewIfNeeded({ timeout: 8000 }), wait: 600, check: async (x, bf, p) => /^Q\d/.test(((await p.locator('[data-recap-item="couch"]', { hasText: "Said behind" }).locator("span").first().textContent()) ?? "").trim()) },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
    await s.close().catch(() => {});
    s = null;

    a = await as("alex", w);
    await scenario("after-summary", "It ended an hour ago; what happened in the watch along?", "Andrew drove by: the couch's chat, Reddit's best, how the couch's games went, with their times.", a, [
      { you: "Open This week, the game's sheet", expect: "The sheet, held: Watch along", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 2000, check: async (x, bf, p) => /watch along/i.test(await sheetText(p)) },
      { you: "Tap Watch along", expect: "Watch from", do: tapAlong, wait: 3500, check: async (x, bf, p) => (await p.locator("[data-watch-from]").count()) > 0 },
      { you: "Tap Skip to the end", expect: "It asks first, in its own place: Show it or Not yet", do: (p) => p.locator('[data-watch-other="end"]').click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator('[data-watch-ask="end"]').count()) > 0 && (await held(p)) },
      { you: "Tap Not yet (a mis-tap)", expect: "Skip to the end again; nothing shown", do: (p) => p.locator("[data-watch-not-yet]").click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator('[data-watch-other="end"]').count()) > 0 && (await held(p)) },
      { you: "Skip to the end, Show it", expect: "The recap: the final, the couch's lines, Reddit's best", do: async (p) => (await p.locator('[data-watch-other="end"]').click({ timeout: 8000 }), await p.locator("[data-watch-show]").click({ timeout: 8000 })), wait: 4000, check: async (x, bf, p) => (await p.locator("[data-recap]").count()) > 0 && (await p.locator('[data-recap-item="couch"]').count()) > 0 },
      { you: "Look for Reddit's best", expect: "A comment from each team's subreddit a quarter", do: async () => {}, wait: 6000, check: async (x, bf, p) => (await p.locator('[data-recap-item="reddit"]').count()) > 0 },
      { you: "Tap Reddit", expect: "Only Reddit's lines", do: (p) => p.locator('[data-recap-only="reddit"]').click({ timeout: 8000 }), wait: 600, check: async (x, bf, p) => (await p.locator('[data-recap-item="couch"]').count()) === 0 },
      { you: "Tap Everything, then a couch line", expect: "It opens: Watch from its time", do: async (p) => (await p.locator('[data-recap-only="all"]').click(), await p.locator('[data-recap-item="couch"]').first().click({ timeout: 8000 })), wait: 800, check: async (x, bf, p) => (await p.locator("[data-recap-watch]").count()) === 1 },
      { you: "Tap Watch from", expect: "My own clock from that moment; the recap gone", do: (p) => p.locator("[data-recap-watch]").click({ timeout: 8000 }), wait: 2500, check: async (x, bf, p) => (await clockMode(p)) === "synced" && (await p.locator("[data-recap]").count()) === 0 },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
    // Round 13: the game over and seen (Alex showed the score above): the game's sheet has the couch's GIFs for it (moved from its
    // team season's Tonight), and the Pick'em's page says how it went.
    await scenario("season-final", "The game over: its sheet and my Pick'em's page", "Alex saw how it ended; now the GIFs and his Pick'em.", a, [
      { you: "This week: the game's sheet", expect: "The couch's GIFs for the game, under the watch along", do: async (p) => (await openWeek(w)(p), await openSheet(w)(p)), wait: 3000, check: async (x, bf, p) => (await p.locator("[data-game-gifs]").count()) > 0 },
      { you: "Tap my Pick'em in On the couch", expect: "Who wins?, the final, how it went for me, everyone's picks marked", do: (p) => p.locator("[data-couch-game]").first().click({ timeout: 8000 }), wait: 5000, check: async (x, bf, p) => (await p.locator("[data-sport-game-card]").count()) > 0 },
    ]);
    await a.close().catch(() => {});
    a = null;

    // Riley (Conor tinkering) watched along on her own clock, left at the half; she's back after it ended. Her clock, kept on her
    // phone, is paused at the half (a recorded moment 95 minutes in), and the live view kept where she was (place.ts).
    r = await as("riley", w);
    await leaveAt(r, w, { mode: "synced", at: w.first + 95 * 60_000, wall: Date.now() - 120 * 60_000, running: false }, { wall: Date.now() - 120 * 60_000, moment: w.first + 95 * 60_000, words: "the half", mode: "synced", running: false }, "riley");
    await scenario("after-come-back", "I left at the half; it's over now and I'm back", "Conor watched the first half along, paused at the half, and comes back to finish it.", r, [
      { you: "Open the league's This week", expect: "The game, not its final: I'm at the half", do: openWeek(w), wait: 2500, check: async (x, bf, p) => (await card(p, w).locator('[data-card-held="place"]').count()) > 0 },
      { you: "Tap the card's top line", expect: "Its sheet: Back to where you were (the half)", do: openSheet(w), wait: 2000, check: async (x, bf, p) => /back to where you are/i.test(await sheetText(p)) },
      { you: "Tap Watch along", expect: "Where I left it, paused; no Welcome back (my clock was paused)", do: tapAlong, wait: 3500, check: async (x, bf, p) => (await clockMode(p)) === "synced" && !/welcome back/i.test(await sheetText(p)) },
      { you: "Phone Back", expect: "Out of the live view", do: phoneBack, wait: 2000, check: outOfLive },
    ]);
  } finally {
    for (const b of [r, s, a]) await b?.close().catch(() => {});
    if (!args.includes("--keep")) await live.down(pool, w);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// Round 19 (2026-12-03, the user, after "The season's over" on Make a game in the second quarter of Chiefs at Rams: "an expansive
// walkthrough of a variety of actions during a watch along, all games that can be created from that menu ... guard against double
// clicks, taps and nothing happens, a misclick that should be easily undone ... everything we would expect and want when making
// decisions and picks. Prioritize functionality ... mock game events"). sport-live-fixture's recorded game on now in the 2nd quarter,
// the couch on production's three seasons that night (the game's own, the league's slate, the home team's); the game jumped forward to
// settle what was made. `slow` is production's latency on a phone (home took 6 to 9 s that night; a write a second or more).

async function watchWorld(pool) {
  const live = require("./sport-live-fixture");
  const path2 = require("path");
  const jiti = require("jiti")(__filename, { alias: { "@": path2.join(__dirname, "..", "..", "src"), "@db": path2.join(__dirname, "..", "..", "db") } });
  const { api: signIn } = require("./browser");
  const hide = (b) =>
    b.page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      })
    );
  const as = async (who, w) => {
    const api = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
    await api.call("POST", "/api/sports/follow", { league: w.league, team: w.home.id, follow: true });
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
    await hide(b);
    return b;
  };
  const week = (w) => `${BASE}/league/${w.league}/week`;
  const card = (p, w) => p.locator(`[data-game-card="${w.event}"]`).first();
  const openWeek = (w) => (p) => p.goto(week(w), { waitUntil: "load" }).then(() => card(p, w).waitFor({ timeout: 30000 }));
  const openSheet = (w) => (p) => card(p, w).locator("[data-card-open]").click({ timeout: 8000 });
  const tapAlong = (p) => p.locator("[data-game-live] button").first().click({ timeout: 8000 });
  const goLive = (w) => async (p) => {
    await openWeek(w)(p);
    await openSheet(w)(p);
    await p.waitForTimeout(1500);
    await tapAlong(p);
    await p.locator('[data-watch-other="live"]').click({ timeout: 15000 });
    await p.locator("[data-live-calls]").waitFor({ timeout: 15000 });
  };
  const sheetText = (p) => p.locator("[role=dialog]").last().textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
  const view = (p) => p.locator("[data-make-game]").getAttribute("data-make-view").catch(() => null);
  // The toast as a person sees it: up (not hidden), on screen, and its button the thing a tap there would hit.
  const toastOf = (p) =>
    p
      .locator("[data-toast]")
      .first()
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        const b = el.querySelector("button")?.getBoundingClientRect();
        const hit = b ? document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) : null;
        const onScreen = r.bottom > 0 && r.top < innerHeight;
        return { kind: el.getAttribute("data-toast"), text: (el.textContent || "").replace(/\s+/g, " ").trim(), shown: getComputedStyle(el).visibility === "visible" && onScreen, top: Math.round(r.top), reach: !b || !!hit?.closest("[data-toast]") };
      })
      .catch(() => ({ kind: null, text: "", shown: false, top: null, reach: false }));
  const quietSays = async (p) => {
    const t = await toastOf(p);
    return t.shown && t.kind === "quiet" ? t.text : null;
  };
  // A tap where a finger lands (touch events, as a phone sends them), not a script's click: it can land on whatever's there by then.
  const centre = async (loc) => {
    const bb = await loc.boundingBox({ timeout: 8000 });
    if (!bb) throw new Error("not on screen");
    return [bb.x + bb.width / 2, bb.y + bb.height / 2];
  };
  const tapAt = async (p, xy) => p.touchscreen.tap(xy[0], xy[1]);
  const doubleTap = async (p, loc, gap = 90) => {
    const xy = await centre(loc);
    await tapAt(p, xy);
    await p.waitForTimeout(gap);
    await tapAt(p, xy);
  };
  /** How long until the page answers a tap (`seen` true), in ms; null when nothing shows within `limit`. */
  const timeTo = async (p, tap, seen, limit = 8000) => {
    const t0 = Date.now();
    await tap(p);
    while (Date.now() - t0 < limit) {
      if (await seen(p).catch(() => false)) return Date.now() - t0;
      await p.waitForTimeout(25);
    }
    return null;
  };
  const ms = (x) => (x == null ? "nothing within 8 s" : `${x} ms`);
  // Production's latency, on every API call (a phone on a stadium's or a living room's wifi, the server as it was that night).
  const slow = async (p, delay = 1200) => {
    await p.route("**/api/**", async (route) => {
      await new Promise((r) => setTimeout(r, delay));
      await route.continue().catch(() => {});
    });
  };
  const fast = async (p) => p.unroute("**/api/**").catch(() => {});
  /** The couch's games made since `t` (deleted ones left out): what a tap really made. */
  const madeSince = async (w, t) => (await pool.query("SELECT id, name FROM leagues WHERE couch_id = $1 AND created_at > $2 AND deleted_at IS NULL ORDER BY created_at", [w.couchId, new Date(t)])).rows;
  const closeSheets = async (p) => {
    for (let i = 0; i < 3 && (await p.locator("[role=dialog]").count()) > 0; i++) {
      await p.keyboard.press("Escape");
      await p.waitForTimeout(400);
    }
  };
  // The game button's sheet on its squares: one left open on another view (a pick, a call) is closed first, as a person would.
  const openMake = async (p) => {
    if ((await p.locator("[data-make-game]").count()) > 0 && (await view(p)) !== "menu") await closeSheets(p);
    if ((await p.locator("[data-make-game]").count()) === 0) await p.locator("[data-live-calls]").click({ timeout: 8000 });
    await p.locator("[data-make-square]").first().waitFor({ timeout: 15000 });
  };
  const square = (p, id) => p.locator(`[data-make-square="${id}"] button[aria-label$="set it up"]`);
  // The answer chosen in Your call, or null: counted first, as a locator with nothing to find waits its 30 s before saying so.
  const chosenCall = async (p) => {
    const l = p.locator('[data-make-call][aria-checked="true"]');
    return (await l.count()) ? l.first().getAttribute("data-make-call") : null;
  };
  const undoToast = (p) => p.locator("[data-toast] button").first().click({ timeout: 4000 });
  /** Undo from the toast, and how long until the sheet's back on the setup saying so ({ note }). */
  const undoTimed = async (p) => {
    const t = await timeTo(p, undoToast, async (q) => (await view(q)) === "setup" || (await q.locator("[data-make-game]").count()) === 0, 15000);
    return { note: `back on the setup after ${ms(t)}` };
  };

  // The recording's moments: the end of the 3rd quarter and the game's end, to jump to (the stand-in serves the game as of the replay).
  const SP = live.SPORTS.nfl;
  const sportOf = jiti("../../src/lib/sports/index.ts").sportOf;
  const rec = require(path2.join(__dirname, "..", "..", "tests", "fixtures", "espn", SP.file));
  const jumpTo = async (w, at) => {
    w.replay.set(at);
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  };

  let w = await live.up(pool, { into: 70, seasons: ["matchup", "slate"] });
  const plays = sportOf(w.league).timeline(rec).filter((x) => x.at);
  const q3End = Date.parse(plays.find((x) => x.period >= 4).at) - 2000;
  const t0 = Date.now();
  let a = null;
  let r = null;
  let s = null;
  try {
    // ---- Conor (tinkers): the live view's game button, then every square the menu offers, made and undone one at a time ----
    a = await as("alex", w);
    const chips = ["now", "call", "ou", "players", "score"];
    const found = new Map();
    await scenario("w-door", "The game's on: the game button, and what the menu offers", "Conor's watching live and wants a game on it, as the user did on 2026-12-03 in the 2nd quarter.", a, [
      { you: "This week › the game's sheet › Watch along › Go live", expect: "The live view, live", do: goLive(w), wait: 2500, check: async (x, bf, p) => (await p.locator("[data-live-calls]").count()) > 0 },
      { you: "Tap the game button beside Send", expect: "Make a game, at this moment (the 2nd quarter, not \"Before the start\")", do: async (p) => {
        const t = await timeTo(p, (q) => q.locator("[data-live-calls]").click({ timeout: 8000 }), async (q) => (await q.locator("[data-make-square]").count()) > 0, 15000);
        return { note: `squares in ${ms(t)}` };
      }, wait: 800, check: async (x, bf, p) => /Q\d|Halftime|End of/.test((await p.locator("[data-make-sub]").textContent().catch(() => "")) ?? "") },
      ...chips.map((c) => ({
        you: `Tap the ${c} chip`,
        expect: "Its squares, each a game I can make now",
        do: async (p) => {
          await p.locator(`[data-make-chip="${c}"]`).click({ timeout: 8000 });
          await p.waitForTimeout(500);
          const ids = await p.locator("[data-make-square]").evaluateAll((els) => els.map((e) => e.getAttribute("data-make-square")));
          for (const id of ids) if (!found.has(id)) found.set(id, c);
          return { note: `${ids.length} squares: ${ids.join(", ")}` };
        },
        wait: 300,
        check: async (x, bf, p) => (await p.locator("[data-make-square]").count()) > 0,
      })),
      { you: "Escape", expect: "Make a game closes; the live view", do: (p) => p.keyboard.press("Escape"), wait: 800, check: async (x, bf, p) => (await p.locator("[data-make-game]").count()) === 0 },
    ]);

    // Every square: its setup, Start it, what comes after, then the toast's Undo (nothing made stays).
    for (const [id, chip] of found) {
      let made = 0;
      let at = 0;
      await scenario(`w-square-${id}`, `Make it: ${id}`, "Every game the menu offers, made mid-game, then taken back with the toast's Undo.", a, [
        { you: `Game button › ${chip} › the square`, expect: "Its setup and Start it", do: async (p) => {
          await openMake(p);
          await p.locator(`[data-make-chip="${chip}"]`).click({ timeout: 8000 });
          await square(p, id).click({ timeout: 8000 });
        }, wait: 700, check: async (x, bf, p) => (await view(p)) === "setup" && (await p.locator("[data-make-start]").isEnabled()) },
        { you: "Start it", expect: "Made, with Undo; my pick, my call or the draft room next; no error", do: async (p) => {
          at = Date.now();
          await p.locator("[data-make-start]").click({ timeout: 8000 });
          for (let i = 0; i < 40 && (await view(p)) !== "started" && !(await quietSays(p)); i++) await p.waitForTimeout(150);
          made = (await madeSince(w, at)).length;
          const q = await quietSays(p);
          return { note: q ? `error: "${q}"` : `${(await toastOf(p)).text} (${made} made)` };
        }, wait: 600, check: async (x, bf, p) => (await view(p)) === "started" && !(await quietSays(p)) && made === 1 },
        { you: "Tap Undo on the toast", expect: "Not made; the game's gone; back on its setup", do: async (p) => {
          const u = await undoTimed(p);
          await p.waitForTimeout(800);
          return { note: `${u.note}; ${(await madeSince(w, at)).length} left` };
        }, wait: 600, check: async (x, bf, p) => (await madeSince(w, at)).length === 0 && (await view(p)) === "setup" },
        { you: "Escape", expect: "Make a game closes", do: closeSheets, wait: 500, check: async (x, bf, p) => (await p.locator("[data-make-game]").count()) === 0 },
      ]);
    }

    // ---- Human guards: a double tap, a nervous second tap, a slow network ----
    {
      let at = 0;
      let answered = null;
      // Round 20's story frames (BACKLOG 348): each screen of the sheet as someone meets it, a slow network included. Undone after.
      await scenario("w-story-make", "Make a game, screen by screen (round 20's frames)", "What the menu, a call's setup, a pool's setup, and the first moment after Start look like at 390.", a, [
        { you: "Game button (For now)", expect: "Four squares, nothing past the fold to promise more", do: openMake, wait: 800, check: async (x, bf, p) => (await p.locator("[data-make-square]").count()) <= 4 },
        { you: "Tap Next drive", expect: "The card it makes, previewed; Start it at the bottom", do: (p) => square(p, "call-drive").click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator("[data-call-face=preview]").count()) === 1 && (await p.locator("[data-make-start]").evaluate((el) => el.getBoundingClientRect().bottom > window.innerHeight - 40)) },
        { you: "Back; tap the touchdown pool", expect: "Its setup; Start it at the bottom", do: async (p) => {
          await p.locator("[data-sheet-back]").click({ timeout: 6000 });
          await square(p, "pool-td").click({ timeout: 8000 });
        }, wait: 800, check: async (x, bf, p) => p.locator("[data-make-start]").evaluate((el) => el.getBoundingClientRect().bottom > window.innerHeight - 40) },
        { you: "Back; Next score; slow network; Start it", expect: "The answers drawn at once, while the call's read is on its way", do: async (p) => {
          await p.locator("[data-sheet-back]").click({ timeout: 6000 });
          await p.locator('[data-make-chip="call"]').click();
          await square(p, "call-next").click({ timeout: 8000 });
          await slow(p);
          await p.locator("[data-make-start]").click();
          await p.locator("[data-make-after]").waitFor({ timeout: 15000 });
        }, wait: 250, check: async (x, bf, p) => (await p.locator("[data-make-after=call] [data-make-call]").count()) >= 2 },
        { you: "Undo it", expect: "Not made; the setup again", do: async (p) => {
          await fast(p);
          await undoToast(p);
        }, wait: 1500 },
        { you: "Back; the touchdown pool; slow network; Start it", expect: "The players drawn at once (no empty sheet); the foot says what to do", do: async (p) => {
          await p.locator("[data-sheet-back]").click({ timeout: 6000 });
          await p.locator('[data-make-chip="now"]').click();
          await square(p, "pool-td").click({ timeout: 8000 });
          await slow(p);
          await p.locator("[data-make-start]").click();
          await p.locator("[data-make-after]").waitFor({ timeout: 15000 });
        }, wait: 400, check: async (x, bf, p) => (await p.locator("[data-make-after=pick] [data-ring], [data-make-after=pick] [aria-busy] > span").count()) > 2 },
        { you: "Undo it", expect: "Not made; the setup again", do: async (p) => {
          await fast(p);
          await undoToast(p).catch(() => {});
        }, wait: 1500 },
        { you: "Back; Over/under; tap a player's ▾ (whose number)", expect: "The player picker: faces, the stat's numbers, Pick · Stats", do: async (p) => {
          await p.locator("[data-sheet-back]").click({ timeout: 6000 });
          await p.locator('[data-make-chip="ou"]').click();
          await p.locator('[data-make-square^="ou-"]:not([data-make-square="ou-score"]) [data-make-slot="player"]').first().click({ timeout: 8000 });
          await p.locator("[data-make-players] [data-ring]").first().waitFor({ timeout: 15000 });
        }, wait: 1200, check: async (x, bf, p) => (await p.locator("[data-make-players] [data-pick-row]").count()) > 2 },
        { you: "Pick another player", expect: "Back on the setup with their face and line", do: (p) => p.locator("[data-make-players] [data-ring]").nth(1).click({ timeout: 6000 }), wait: 800, check: async (x, bf, p) => (await view(p)) === "setup" },
        { you: "Back; Players; Most rushing yards; Start it", expect: "Your call: the same picker, a tap is my call", do: async (p) => {
          await p.locator("[data-sheet-back]").click({ timeout: 6000 });
          await p.locator('[data-make-chip="players"]').click();
          await square(p, "most-RYDS").click({ timeout: 8000 });
          await p.locator("[data-make-start]").click();
          await p.locator("[data-make-most] [data-ring]").first().waitFor({ timeout: 20000 });
        }, wait: 1200, check: async (x, bf, p) => (await p.locator("[data-make-most] [data-pick-row]").count()) > 2 },
        { you: "Undo it; Escape", expect: "Not made; closed", do: async (p) => {
          await undoToast(p).catch(() => {});
          await p.waitForTimeout(1500);
          await closeSheets(p);
        }, wait: 800 },
      ]);
      await scenario("w-double-start", "A double tap on Start it", "Fingers land twice: the second must not make a second game, nor answer whatever slides under the finger.", a, [
        { you: "Game button › Call it › Next drive", expect: "Its setup", do: async (p) => {
          await openMake(p);
          await p.locator('[data-make-chip="call"]').click();
          await square(p, "call-drive").click({ timeout: 8000 });
        }, wait: 600, check: async (x, bf, p) => (await view(p)) === "setup" },
        { you: "Double-tap Start it (90 ms apart, a finger's double tap), then a finger on Undo", expect: "One call made, nothing answered by the second tap; Undo takes it back", do: async (p) => {
          at = Date.now();
          await doubleTap(p, p.locator("[data-make-start]"));
          await p.locator("[data-make-call]").first().waitFor({ timeout: 10000 });
          await p.waitForTimeout(1200);
          const made = (await madeSince(w, at)).length;
          answered = await chosenCall(p);
          const t = await toastOf(p);
          // Undo inside its 10 s, as a finger (the toast's floor kept, so it's clear of the answers).
          await tapAt(p, await centre(p.locator("[data-toast] button").first()));
          await p.locator("[data-make-start]").waitFor({ timeout: 8000 }).catch(() => {});
          return { note: `${made} made; answered: ${answered ?? "nothing"}; the toast at ${t.top}${t.reach ? "" : " (covered)"}, ${Math.round((Date.now() - at) / 100) / 10} s after Start; after Undo ${(await madeSince(w, at)).length} left, view ${await view(p)}` };
        }, wait: 300, check: async (x, bf, p) => !answered && (await madeSince(w, at)).length === 0 && (await view(p)) === "setup" },
        { you: "Start it once, then tap again 700 ms later where it was (it seemed slow), then Undo", expect: "Still one; the second tap doesn't answer for me (the answers come up under it)", do: async (p) => {
          at = Date.now();
          const xy = await centre(p.locator("[data-make-start]"));
          await tapAt(p, xy);
          await p.waitForTimeout(700);
          await tapAt(p, xy);
          await p.waitForTimeout(1500);
          const made = (await madeSince(w, at)).length;
          answered = await chosenCall(p);
          await tapAt(p, await centre(p.locator("[data-toast] button").first())).catch(() => {});
          await p.locator("[data-make-start]").waitFor({ timeout: 8000 }).catch(() => {});
          return { note: `${made} made; answered: ${answered ?? "nothing"}; after Undo ${(await madeSince(w, at)).length} left` };
        }, wait: 300, check: async () => !answered && (await madeSince(w, at)).length === 0 },
        { you: "Escape", expect: "Nothing made stays", do: closeSheets, wait: 500, check: async () => (await madeSince(w, at)).length === 0 },
      ]);
    }
    {
      let at = 0;
      await scenario("w-slow-start", "Start it on a slow connection", "Production that night: a write took a second or more. Does the button answer at once, and does a re-tap stay one game?", a, [
        { you: "Game button › the score's over/under", expect: "Its setup", do: async (p) => {
          await openMake(p);
          await p.locator('[data-make-chip="ou"]').click();
          await square(p, "ou-score").click({ timeout: 8000 });
        }, wait: 600, check: async (x, bf, p) => (await view(p)) === "setup" },
        { you: "Slow network (1.2 s a call); tap Start it", expect: "The button says it's starting at once (under 150 ms)", do: async (p) => {
          await slow(p);
          at = Date.now();
          const t = await timeTo(p, (q) => q.locator("[data-make-start]").click({ timeout: 8000 }), async (q) => /starting/i.test((await q.locator("[data-make-start]").textContent()) ?? "") || (await q.locator("[data-make-start]").isDisabled()));
          return { note: `"Starting…" after ${ms(t)}` };
        }, wait: 100 },
        { you: "Tap it again while it's starting", expect: "Nothing more: still one game", do: async (p) => (await tapAt(p, await centre(p.locator("[data-make-start]"))).catch(() => {}), await p.waitForTimeout(4000), { note: `${(await madeSince(w, at)).length} made` }), wait: 300, check: async () => (await madeSince(w, at)).length === 1 },
        { you: "Answer Over (still slow)", expect: "My answer shows at once, saved a moment later", do: async (p) => {
          const t = await timeTo(p, (q) => q.locator('[data-make-call="over"]').click({ timeout: 8000 }), async (q) => (await q.locator('[data-make-call="over"]').getAttribute("aria-checked")) === "true");
          return { note: `Over shown chosen after ${ms(t)}` };
        }, wait: 300, check: async (x, bf, p) => (await p.locator('[data-make-call="over"]').getAttribute("aria-checked")) === "true" },
        { you: "Change my mind: Under, at once (still slow)", expect: "Under shows chosen; Over not", do: async (p) => {
          const t = await timeTo(p, (q) => q.locator('[data-make-call="under"]').click({ timeout: 8000 }), async (q) => (await q.locator('[data-make-call="under"]').getAttribute("aria-checked")) === "true", 5000);
          return { note: `Under shown chosen after ${ms(t)}` };
        }, wait: 2500, check: async (x, bf, p) => (await p.locator('[data-make-call="under"]').getAttribute("aria-checked")) === "true" },
        { you: "Network back; Escape; Undo isn't there any more (the toast passed): the game stays", expect: "The game stays, my answer Under", do: async (p) => (await fast(p), await closeSheets(p)), wait: 500 },
      ]);
    }

    // ---- A call, end to end: Conor makes it and mis-taps his answer; Andrew answers on the card; the drive plays out ----
    let callId = null;
    {
      let at = 0;
      await scenario("w-call", "The next drive: make it, mis-tap, change it", "Conor makes the call and taps Punt by mistake.", a, [
        { you: "Game button › Call it › Next drive › Start it, and call Turnover the moment the answers show", expect: "Made, Turnover mine; nothing in the way of the answers (the Undo toast isn't on Turnover)", do: async (p) => {
          await openMake(p);
          await p.locator('[data-make-chip="call"]').click();
          await square(p, "call-drive").click({ timeout: 8000 });
          at = Date.now();
          await p.locator("[data-make-start]").click();
          const turnover = p.locator('[data-make-call="Turnover"]');
          await turnover.waitFor({ timeout: 15000 });
          await p.waitForTimeout(250);
          await tapAt(p, await centre(turnover));
          await p.waitForTimeout(1500);
          callId = (await madeSince(w, at))[0]?.id ?? null;
          return { note: `${(await madeSince(w, at)).length} made; Turnover ${(await turnover.getAttribute("aria-checked").catch(() => null)) === "true" ? "mine" : "NOT mine"}; ${(await toastOf(p)).text}` };
        }, wait: 500, check: async (x, bf, p) => !!callId && (await p.locator('[data-make-call="Turnover"]').getAttribute("aria-checked")) === "true" },
        { you: "Tap Punt (meant Touchdown)", expect: "Punt chosen", do: (p) => p.locator('[data-make-call="Punt"]').click(), wait: 1200, check: async (x, bf, p) => (await p.locator('[data-make-call="Punt"]').getAttribute("aria-checked")) === "true" },
        { you: "Tap Touchdown", expect: "Touchdown chosen, Punt not, in one tap", do: (p) => p.locator('[data-make-call="Touchdown"]').click(), wait: 1500, check: async (x, bf, p) => (await p.locator('[data-make-call="Touchdown"]').getAttribute("aria-checked")) === "true" && (await p.locator('[data-make-call="Punt"]').getAttribute("aria-checked")) !== "true" },
        { you: "Back to the game; wait out the Undo", expect: "My call in the top, folded to a line saying Touchdown (W2: answered, it waits on nobody; the chat has a line, not a second card)", do: async (p) => {
          await p.getByText("Back to the game").click({ timeout: 4000 }).catch(() => closeSheets(p));
          await p.waitForTimeout(12000);
        }, wait: 4000, check: async (x, bf, p) => (await p.locator(`[data-strip-call="${callId}"]`).getAttribute("data-fold-open")) === "0" && /you said Touchdown/.test((await p.locator(`[data-strip-call="${callId}"] [data-fold-fact]`).textContent()) ?? "") && (await p.locator(`[data-call-chat-line="${callId}"]`).count()) === 1 },
        { you: "Open its line; tap Touchdown on the card again (checking it's in)", expect: "It stays mine; nothing said, nothing taken back", do: async (p) => {
          await p.locator(`[data-strip-call="${callId}"] [data-fold-line]`).click({ timeout: 8000 });
          await p.waitForTimeout(600);
          const opt = p.locator(`[data-call-card="${callId}"] [data-call-option="Touchdown"]`).first();
          await opt.click({ timeout: 8000 });
          await p.waitForTimeout(2500);
          return { note: `said: "${(await toastOf(p)).text}"; then the card: ${(await p.locator(`[data-call-card="${callId}"] [data-call-foot]`).first().textContent()) ?? ""}` };
        }, wait: 300, check: async (x, bf, p) => (await p.locator(`[data-call-card="${callId}"] [data-call-option="Touchdown"]`).first().getAttribute("aria-checked")) === "true" && !/taken back/i.test(x.toasts.join(" ")) },
        { you: "Fold it, scroll the top away, then tap the call's line in the chat", expect: "Its card opens in the top and comes into view", do: async (p) => {
          await p.locator(`[data-strip-call="${callId}"] [data-fold-close]`).click({ timeout: 8000 });
          await p.locator("[data-sport-top]").evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
          await p.waitForTimeout(500);
          await p.locator(`[data-call-chat-line="${callId}"]`).first().click({ timeout: 8000 });
          await p.waitForTimeout(900);
          return { note: `the line said: ${((await p.locator(`[data-call-chat-line="${callId}"]`).first().textContent()) ?? "").replace(/\s+/g, " ")}` };
        }, wait: 300, check: async (x, bf, p) => (await p.locator(`[data-strip-call="${callId}"]`).getAttribute("data-fold-open")) === "1" && p.locator(`[data-strip-call="${callId}"]`).evaluate((el) => { const r = el.getBoundingClientRect(); const t = document.querySelector("[data-sport-top]").getBoundingClientRect(); return r.top >= t.top - 2 && r.top < t.bottom; }) },
      ]);
    }
    s = await as("jordan", w);
    await scenario("w-call-join", "Andrew answers the call on the card, a double tap, on a slow connection", "He drives by, sees the card, taps Field goal twice to be sure.", s, [
      { you: "This week › sheet › Watch along › Go live", expect: "The live view; Conor's call in the strip (or its line in the chat, which opens it)", do: async (p) => {
        await goLive(w)(p);
        await p.waitForTimeout(2500);
        if (!(await p.locator(`[data-call-card="${callId}"]`).count())) await p.locator(`[data-call-chat-line="${callId}"]`).first().click({ timeout: 8000 }).catch(() => {});
      }, wait: 1500, check: async (x, bf, p) => (await p.locator(`[data-call-card="${callId}"]`).count()) > 0 },
      { you: "Slow network; double-tap Field goal", expect: "Field goal chosen and it stays chosen (a double tap isn't a take-back)", do: async (p) => {
        await slow(p);
        const t = await timeTo(p, (q) => doubleTap(q, q.locator(`[data-call-card="${callId}"] [data-call-option="Field goal"]`).first()), async (q) => (await q.locator(`[data-call-card="${callId}"] [data-call-option="Field goal"]`).first().getAttribute("aria-checked")) === "true", 12000);
        await p.waitForTimeout(6000);
        return { note: `chosen shown after ${ms(t)}; then ${(await p.locator(`[data-call-card="${callId}"] [data-call-option="Field goal"]`).first().getAttribute("aria-checked")) === "true" ? "still chosen" : "NOT chosen"}` };
      }, wait: 300, check: async (x, bf, p) => (await p.locator(`[data-call-card="${callId}"] [data-call-option="Field goal"]`).first().getAttribute("aria-checked")) === "true" },
      { you: "Network back", expect: "Nothing moves", do: fast, wait: 500 },
    ]);
    await s.close().catch(() => {});
    s = null;

    // ---- A pick, end to end: the touchdown pool on the 2nd half, picked with a mis-tap, locked, changed ----
    let poolAt = 0;
    await scenario("w-pool", "A touchdown pool on the 2nd half: pick, mis-tap, change my mind", "The menu's first pool; Conor picks fast and changes his mind (a tap is the pick since round 20: no Lock in).", a, [
      { you: "Game button › the touchdown pool › When: 2nd half (or the next) › Start it", expect: "My pick: the two teams' players", do: async (p) => {
        await openMake(p);
        await p.locator('[data-make-chip="players"]').click();
        await p.locator('[data-make-square^="pool-"] button[aria-label$="set it up"]').first().click({ timeout: 8000 });
        await p.locator("[data-make-part]").first().click().catch(() => {});
        poolAt = Date.now();
        await p.locator("[data-make-start]").click();
        await p.locator("[data-ring]").first().waitFor({ timeout: 20000 });
      }, wait: 1500, check: async (x, bf, p) => (await p.locator("[data-ring]").count()) > 2 },
      { you: "Tap the first player", expect: "Picked and in: the foot names them, \"Yours · changes until …\"", do: (p) => p.locator("[data-ring]").first().click(), wait: 2000, check: async (x, bf, p) => /yours/i.test((await p.locator("[data-make-pick-foot]").textContent()) ?? "") },
      { you: "Tap the second player (meant to swap)", expect: "Swapped, saying whom, with Undo", do: (p) => p.locator("[data-ring]").nth(1).click(), wait: 600, check: async (x) => /your pick: .+\(was/i.test(x.toasts.join(" ")) },
      { you: "Undo the swap", expect: "The first again, still in", do: undoToast, wait: 2500, check: async (x, bf, p) => (await p.locator('[data-ring][aria-pressed="true"], [data-ring][aria-checked="true"]').count()) <= 1 },
      { you: "Tap my own pick again (checking it's in)", expect: "Still mine; nothing changes", do: (p) => p.locator("[data-ring]").first().click(), wait: 1500, check: async (x, bf, p) => /yours/i.test((await p.locator("[data-make-pick-foot]").textContent()) ?? "") && !(await quietSays(p)) },
      { you: "Change my mind, on a slow network: double-tap a third player", expect: "The third, at once; one swap, no error", do: async (p) => {
        await slow(p);
        await doubleTap(p, p.locator("[data-ring]").nth(2));
        await p.waitForTimeout(6000);
        await fast(p);
        return { note: `foot: ${((await p.locator("[data-make-pick-foot]").textContent()) ?? "").replace(/\s+/g, " ").slice(0, 80)}` };
      }, wait: 300, check: async (x, bf, p) => /yours/i.test((await p.locator("[data-make-pick-foot]").textContent()) ?? "") && !(await quietSays(p)) },
      { you: "Done", expect: "Closes; the pool stays, my pick locked", do: (p) => p.locator("[data-make-done]").click({ timeout: 6000 }), wait: 800, check: async (x, bf, p) => (await p.locator("[data-make-game]").count()) === 0 && (await madeSince(w, poolAt)).length === 1 },
    ]);
    // Andrew comes to the pool after Conor locked in (it used to be revealed then, and nobody could join it).
    {
      const poolId = (await madeSince(w, poolAt))[0]?.id ?? null;
      const s2 = await as("jordan", w);
      const jordan = await signIn({ user: fixture.username("jordan"), pass: fixture.PASSWORD, headers: w.headers });
      await scenario("w-pool-join", "Andrew joins Conor's pool after Conor locked in", "The couch can still get in and pick until the 2nd half kicks off.", s2, [
        { you: "Join the pool (the couch's game) and open it", expect: "In; the pick open to me", do: async () => {
          const j = await jordan.call("POST", `/api/couches/${w.couchId}/games/${poolId}`, { action: "join" });
          return { note: `join: ${j.status}${j.status === 200 ? "" : ` ${JSON.stringify(j.body).slice(0, 100)}`}` };
        }, wait: 300, check: async () => !!poolId && (await pool.query("SELECT 1 FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2", [poolId, fixture.username("jordan")])).rows.length === 1 },
      ]);
      await s2.close().catch(() => {});
    }

    // ---- Made by mistake, noticed once the Undo's gone (a show's call card has ⋯ › End it / Delete since 2026-12-02) ----
    {
      let at = 0;
      let made = null;
      await scenario("w-undo-late", "Made by mistake, noticed after the 10 s Undo", "Conor tapped Start it on the wrong square and only noticed later.", a, [
        { you: "Game button › Call it › Next score › Start it; close; wait 12 s", expect: "Made; the Undo has gone", do: async (p) => {
          await openMake(p);
          await p.locator('[data-make-chip="call"]').click();
          await square(p, "call-next").click({ timeout: 8000 });
          at = Date.now();
          await p.locator("[data-make-start]").click();
          await p.locator("[data-make-call]").first().waitFor({ timeout: 15000 });
          await closeSheets(p);
          await p.waitForTimeout(12000);
          made = (await madeSince(w, at))[0] ?? null;
          return { note: made ? `made "${made.name}"` : "nothing made" };
        }, wait: 500, check: async () => !!made },
        { you: "Open its line; tap ⋯ on its card", expect: "Delete this call? with Keep it and Delete, asked in place", do: async (p) => {
          const line = p.locator(`[data-strip-call="${made?.id}"]`);
          if ((await line.getAttribute("data-fold-open", { timeout: 8000 })) !== "1") await line.locator("[data-fold-line]").click({ timeout: 8000 });
          await p.waitForTimeout(600);
          await p.locator(`[data-call-card="${made?.id}"] [data-call-more-menu]`).first().click({ timeout: 8000 });
        }, wait: 600, check: async (x, bf, p) => (await p.locator(`[data-call-card="${made?.id}"] [data-call-delete-ask]`).count()) > 0 },
        { you: "Keep it (a mis-tap)", expect: "The ask goes; the call's still there", do: (p) => p.locator(`[data-call-card="${made?.id}"] [data-call-delete-ask] button`, { hasText: "Keep it" }).first().click({ timeout: 6000 }), wait: 600, check: async (x, bf, p) => (await p.locator(`[data-call-card="${made?.id}"] [data-call-delete-ask]`).count()) === 0 && (await madeSince(w, at)).length === 1 },
        { you: "⋯ › Delete", expect: "Deleted · gone for everyone; its card leaves the strip and the chat", do: async (p) => {
          await p.locator(`[data-call-card="${made?.id}"] [data-call-more-menu]`).first().click({ timeout: 8000 });
          await p.locator(`[data-call-card="${made?.id}"] [data-call-delete]`).first().click({ timeout: 6000 });
          await p.waitForTimeout(7000);
          return { note: `${(await madeSince(w, at)).length} left; ${await p.locator(`[data-call-card="${made?.id}"]`).count()} cards on screen` };
        }, wait: 300, check: async (x, bf, p) => /deleted/i.test(x.toasts.join(" ")) && (await madeSince(w, at)).length === 0 && (await p.locator(`[data-call-card="${made?.id}"]`).count()) === 0 },
      ]);
    }

    await scenario("w-strip-open", "Open the pool's line in the live view's top, tap its card, then Back", "Conor wants his pool's table, or to change his pick.", a, [
      { you: "Open the pool's line and tap its card", expect: "The pool's own page", do: async (p) => {
        await closeSheets(p);
        const line = p.locator("[data-sport-line]").first();
        if ((await line.getAttribute("data-fold-open", { timeout: 8000 })) !== "1") await line.locator("[data-fold-line]").click({ timeout: 8000 });
        await p.waitForTimeout(600);
        // The opened line's own card (a folded one stays drawn, hidden).
        const open = line.locator("[data-sport-card-open]");
        await open.scrollIntoViewIfNeeded({ timeout: 8000 });
        await open.click({ timeout: 8000 });
      }, wait: 3000, check: (x) => /\/game\//.test(x.path) },
      { you: "Phone Back", expect: "The live view again", do: phoneBack, wait: 3000, check: (x) => /page=live/.test(x.path) },
    ]);

    // ---- The draft in turns: made mid-game, the room, and Back ----
    await scenario("w-draft", "A draft in turns mid-game, then Back", "Conor makes a quick draft; the room opens as a page; does Back bring the game back?", a, [
      { you: "Game button › the pool › Draft in turns › Start it", expect: "Made; the draft room's door", do: async (p) => {
        await openMake(p);
        await p.locator('[data-make-chip="players"]').click();
        await p.locator('[data-make-square^="pool-"] button[aria-label$="set it up"]').first().click({ timeout: 8000 });
        await p.locator('[data-make-how="draft"]').click();
        await p.locator("[data-make-start]").click();
        await p.locator("[data-make-room]").waitFor({ timeout: 15000 });
      }, wait: 500, check: async (x, bf, p) => (await p.locator("[data-make-room]").count()) > 0 },
      { you: "Open the draft room", expect: "The draft room page", do: (p) => p.locator("[data-make-room]").click(), wait: 3000, check: (x) => /\/draft/.test(x.path) },
      { you: "Phone Back", expect: "The live view, where I was", do: phoneBack, wait: 3000, check: (x) => /page=live/.test(x.path) },
    ]);

    // ---- Back, outside taps and a setup left part-way ----
    await scenario("w-back", "Back, a tap outside, and a setup left part-way", "Conor changes the line, gets distracted, closes the sheet, comes back.", a, [
      { you: "Game button › Over/under › the score's over/under", expect: "Its setup", do: async (p) => {
        await openMake(p);
        await p.locator('[data-make-chip="ou"]').click();
        await square(p, "ou-score").click({ timeout: 8000 });
      }, wait: 600, check: async (x, bf, p) => (await view(p)) === "setup" },
      { you: "Raise the line twice", expect: "The line goes up 2", do: async (p) => {
        const was = await p.locator("[data-make-line]").textContent();
        await p.getByRole("button", { name: "Raise the line" }).click();
        await p.getByRole("button", { name: "Raise the line" }).click();
        return { note: `${was} → ${await p.locator("[data-make-line]").textContent()}` };
      }, wait: 400 },
      { you: "Phone Back", expect: "The squares (one step back), the sheet still open", do: phoneBack, wait: 1200, check: async (x, bf, p) => (await view(p)) === "menu" },
      { you: "Tap outside the sheet", expect: "It closes; the live view as it was", do: tapOutside, wait: 1200, check: async (x, bf, p) => (await p.locator("[data-make-game]").count()) === 0 && /page=live/.test(x.path) },
      { you: "Game button again", expect: "Where I left off (the setup, my line), or the squares fresh: either says so", do: (p) => openMake(p).catch(() => p.locator("[data-live-calls]").click()), wait: 1200, check: async (x, bf, p) => (await view(p)) !== null },
      { you: "Escape", expect: "Closes", do: closeSheets, wait: 500 },
    ]);

    // ---- The chat while it's on: a double-tapped Send, the filter ----
    await scenario("w-chat", "Chat: a double-tapped Send, the filter", "Andrew types fast and taps Send twice.", a, [
      { you: "Type a line; double-tap Send", expect: "Sent once", do: async (p) => {
        await closeSheets(p);
        await p.locator("[data-sport-chat-input]").fill("ZT round 19: double send");
        await doubleTap(p, p.locator("[data-sport-chat-send]"), 60);
        await p.waitForTimeout(3000);
        const n = (await pool.query("SELECT count(*)::int AS n FROM chat_messages WHERE text = $1", ["ZT round 19: double send"]).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n;
        return { note: `${n} sent` };
      }, wait: 300, check: async () => (await pool.query("SELECT count(*)::int AS n FROM chat_messages WHERE text = $1", ["ZT round 19: double send"]).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n === 1 },
      { you: "Open the filter; turn Reddit off; tap outside", expect: "Reddit's lines go; the filter shows a dot", do: async (p) => {
        await p.locator("[data-chat-filter]").click();
        await p.locator('[data-chat-filter-panel] button[role="switch"]').last().click({ timeout: 4000 }).catch(() => {});
        await tapOutside(p);
      }, wait: 800 },
    ]);

    // ---- Joanna behind live: her own clock, a game made at her moment ----
    r = await as("riley", w);
    await scenario("w-behind", "Joanna is 20 minutes behind: a game on her clock", "She started late; she wants a call at her moment, and nothing ahead of her.", r, [
      { you: "This week › sheet › Watch along › Q2, 1:00", expect: "Her own clock at Q2 1:00", do: async (p) => {
        await openWeek(w)(p);
        await openSheet(w)(p);
        await p.waitForTimeout(1500);
        await tapAlong(p);
        await p.locator('[data-watch-period="2"]').click({ timeout: 8000 });
        await p.locator("[data-watch-clock]").fill("100");
        await p.locator('[data-play="watch-from"]').click({ timeout: 8000 });
      }, wait: 3000, check: async (x, bf, p) => (await p.locator("[data-sport-clock]").first().getAttribute("data-sport-clock")) === "synced" },
      { you: "Game button", expect: "Make a game \"on your clock\", at Q2 1:00", do: openMake, wait: 1000, check: async (x, bf, p) => /on your clock/i.test((await p.locator("[data-make-sub]").textContent()) ?? "") },
      { you: "Call it › Next drive › Start it › Turnover", expect: "Made at her moment; her call in", do: async (p) => {
        await p.locator('[data-make-chip="call"]').click();
        await square(p, "call-drive").click({ timeout: 8000 });
        await p.locator("[data-make-start]").click();
        await p.locator('[data-make-call="Turnover"]').click({ timeout: 15000 });
        await p.waitForTimeout(1500);
        return { note: (await quietSays(p)) ?? (await toastOf(p)).text };
      }, wait: 300, check: async (x, bf, p) => !(await quietSays(p)) },
      { you: "Escape; look at the chat", expect: "Conor's live call from earlier waits (it's ahead of her), or shows closed with nothing given away", do: closeSheets, wait: 2500 },
    ]);
    const momentNow = (p) => p.locator("[data-sport-live-top]").first().getAttribute("data-sport-moment").then((x) => Number(x), () => NaN);
    await scenario("w-clock", "Joanna's clock: pause for the door, play, a mis-tap on Skip to live, the plays", "She's behind on her own clock; the doorbell rings.", r, [
      { you: "Tap the clock button (where you are)", expect: "Where you are: Pause, Skip to live", do: (p) => p.locator("[data-sport-sync]").click({ timeout: 8000 }), wait: 800, check: async (x, bf, p) => (await p.locator("[data-sport-pause]").count()) === 1 },
      { you: "Tap Pause; wait 5 s", expect: "Her clock stops: the game doesn't move on", do: async (p) => {
        await p.locator("[data-sport-pause]").click({ timeout: 6000 });
        const t1 = await momentNow(p);
        await p.waitForTimeout(5000);
        const t2 = await momentNow(p);
        return { note: `moved ${Math.round((t2 - t1) / 1000)} s in 5 s` };
      }, wait: 300, check: async (x, bf, p) => /play/i.test((await p.locator("[data-sport-pause]").textContent()) ?? "") },
      { you: "Tap Play", expect: "It runs again from where she paused", do: (p) => p.locator("[data-sport-pause]").click({ timeout: 6000 }), wait: 3000, check: async (x, bf, p) => /pause/i.test((await p.locator("[data-sport-pause]").textContent()) ?? "") },
      { you: "Mis-tap Skip to live", expect: "It asks first, in place (Skip to live? · Stay), nothing shown yet", do: (p) => p.locator("[data-sport-live]").click({ timeout: 6000 }), wait: 800, check: async (x, bf, p) => (await p.locator("[data-sport-live-ask]").count()) === 1 && (await p.locator("[data-sport-clock]").first().getAttribute("data-sport-clock")) === "synced" },
      { you: "Tap Stay", expect: "Her own clock, where she was", do: (p) => p.locator("[data-sport-live-stay]").click({ timeout: 6000 }), wait: 800, check: async (x, bf, p) => (await p.locator("[data-sport-live-ask]").count()) === 0 && (await p.locator("[data-sport-clock]").first().getAttribute("data-sport-clock")) === "synced" },
      { you: "Escape; tap Just the scores, then Every play", expect: "The plays narrow to the scores, then all again", do: async (p) => {
        await closeSheets(p);
        const all = await p.locator("[data-sport-play]").count();
        await p.locator("[data-sport-all]").click({ timeout: 6000 });
        await p.waitForTimeout(600);
        const few = await p.locator("[data-sport-play]").count();
        await p.locator("[data-sport-all]").click({ timeout: 6000 });
        await p.waitForTimeout(600);
        return { note: `${all} plays, ${few} with just the scores, ${await p.locator("[data-sport-play]").count()} after` };
      }, wait: 300 },
    ]);
    await r.close().catch(() => {});
    r = null;

    // ---- The rest of the game: the 3rd quarter ends, then the game. What was made settles ----
    // Past the drive for sure: into the 4th quarter (late in a half, 12 minutes of play can be two of the clock).
    await jumpTo(w, q3End + 60_000);
    await scenario("w-call-settles", "The drive plays out (the game moved on to the 4th quarter)", "The card says what happened and who called it, within its read's 15 s and the server's 15 s.", a, [
      { you: "Wait for the call's card", expect: "Settled: what the drive did; my call marked right or wrong", do: async (p) => {
        const t0 = Date.now();
        for (let i = 0; i < 30 && !["settled", "off"].includes((await p.locator(`[data-call-card="${callId}"]`).first().getAttribute("data-call-state").catch(() => "")) ?? ""); i++) await p.waitForTimeout(2500);
        return { note: `after ${Math.round((Date.now() - t0) / 1000)} s the card: ${(await p.locator(`[data-call-card="${callId}"] [data-call-foot]`).first().textContent().catch(() => "")) ?? ""}` };
      }, wait: 300, check: async (x, bf, p) => ["settled", "off"].includes((await p.locator(`[data-call-card="${callId}"]`).first().getAttribute("data-call-state")) ?? "") },
      { you: "Look above the input", expect: "Calls tonight: who's got how many", do: async () => {}, wait: 18000, check: async (x, bf, p) => (await p.locator("[data-call-tally]").count()) > 0 },
    ]);
    await scenario("w-q3", "The 3rd quarter ends", "Anything on the 3rd quarter settles; the strip and the cards say how it went.", a, [
      { you: "Wait on the live view", expect: "The over/under on the score settles where it covered the quarter; the strip moves", do: async (p) => (await p.waitForTimeout(20000), { note: `strip: ${((await p.locator("[data-sport-cards]").textContent().catch(() => "")) ?? "").replace(/\s+/g, " ").slice(0, 160)}` }), wait: 300 },
    ]);
    await jumpTo(w, w.last + 60_000);
    await scenario("w-final", "The game ends", "Every made game is decided: the pool, the calls, the over/under.", a, [
      { you: "Wait on the live view", expect: "Final; every card says how it went", do: async (p) => (await p.waitForTimeout(25000), { note: `strip: ${((await p.locator("[data-sport-cards]").textContent().catch(() => "")) ?? "").replace(/\s+/g, " ").slice(0, 200)}` }), wait: 300 },
      { you: "Open the pool's page (This week › sheet › On the couch)", expect: "Who won the pool, my pick marked", do: async (p) => {
        await openWeek(w)(p);
        await openSheet(w)(p);
        await p.waitForTimeout(1500);
        await p.locator("[data-couch-game]").filter({ hasText: /touchdown/i }).first().click({ timeout: 8000 });
      }, wait: 4000 },
    ]);
  } finally {
    for (const b of [a, r, s]) await b?.close().catch(() => {});
    console.log(`\n(round 19's world up ${Math.round((Date.now() - t0) / 60000)} min)`);
    if (!args.includes("--keep")) await live.down(pool, w);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The pickem world (round 21, not in the default; BACKLOG 422, the user 2026-12-06: "approachable and intuitive for casual users ...
// informed picks ... expandable stats; their record, past games, anyone hurt"): pickem-week-world.js's week Pick'em, alex's, with
// two of the league's games later today. Joanna gets the week done from a reminder, Andrew picks tonight's game from This week,
// Conor wants to know who's hot and who's hurt before he picks.

async function pickemWorld(pool) {
  const pickem = require("./pickem-week-world");
  const w = await pickem.up(pool, { pictures: true });
  const FB = pickem.FB;
  const form = `${BASE}${w.formPath}`;
  const week = `${BASE}/league/${FB}/week`;
  const me = await w.call("alex");
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  // The games (pickem-week-world.js): Bills at Chiefs and Bengals at Ravens today, Eagles at Jets on Tuesday.
  const [BUF, KC, E, J] = ["9307", "9308", "9301", "9304"];
  const [BK, EJ] = ["96281", "96250"];
  /** alex's saved picks, by game (the server's). */
  const saved = async () => {
    const r = await me.call("GET", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`);
    const q = (r.body?.questions ?? []).find((x) => x.each === "game");
    const v = q?.mine && typeof q.mine === "object" ? q.mine : {};
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x && typeof x === "object" ? x.answer : x]));
  };
  const side = (p, game, team) => p.locator(`[data-answer-game="${game}"] [data-answer-side="${team}"]`).first();
  const pressed = async (p, game, team) => (await side(p, game, team).getAttribute("aria-pressed").catch(() => null)) === "true";
  const openForm = (p) => p.goto(form, { waitUntil: "load" }).then(() => p.locator("[data-answer-each]").first().waitFor({ timeout: 30000 }));
  const openWeek = (p) => p.goto(week, { waitUntil: "load" }).then(() => p.locator("[data-game-card]").first().waitFor({ timeout: 30000 }));
  const card = (p, game, team) => p.locator(`[data-game-card="${game}"] [data-card-side="${team}"]`).first();
  const bodyHas = async (p, re) => re.test(await p.evaluate(() => document.body.innerText).catch(() => ""));
  try {
    await scenario("pk-joanna", "Sunday morning, a reminder: get the week's picks in", "Joanna forgets and isn't a football fan: one place, one sitting, nothing lost on the way.", b, [
      { you: "Open the app", expect: "The hub says there's one thing to do: the week's picks", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => bodyHas(p, /make your picks/i) },
      { you: "Tap Make your picks", expect: "Every game of the week, in one place, to pick", do: (p) => p.getByText(/make your picks/i).first().click({ timeout: 8000 }), wait: 4000, check: async (a, bf, p) => (await p.locator("[data-answer-each]").count()) > 0 },
      { you: "Not the picks yet? Tap Make your picks again", expect: "The picks (one tap should have done it)", do: async (p) => {
        if (await p.locator("[data-answer-each]").count()) return { note: "already on the picks" };
        await p.getByText(/make your picks/i).first().click({ timeout: 8000 });
        await p.locator("[data-answer-each]").first().waitFor({ timeout: 20000 });
      }, wait: 1500, check: async (a, bf, p) => (await p.locator("[data-answer-each]").count()) > 0 },
      { you: "Look at the first screen", expect: "The games to pick, not a page about the game", do: (p) => p.evaluate(() => scrollTo(0, 0)), wait: 600, check: async (a, bf, p) => (await p.locator("[data-answer-game]").first().evaluate((el) => el.getBoundingClientRect().top < innerHeight).catch(() => false)) },
      { you: "Look at the first game", expect: "Who's playing, when, and who's favored, without reading much", do: (p) => p.locator("[data-answer-game]").first().scrollIntoViewIfNeeded().catch(() => {}), wait: 600 },
      { you: "Tap the Chiefs", expect: "The Chiefs picked; it says 1 of 7", do: (p) => side(p, BK, KC).click({ timeout: 8000 }), wait: 700, check: async (a, bf, p) => (await pressed(p, BK, KC)) && (await bodyHas(p, /1 of 7 picked/)) },
      { you: "Tap the Chiefs again (a mis-tap)", expect: "Taken back, 0 of 7", do: (p) => side(p, BK, KC).click({ timeout: 8000 }), wait: 700, check: async (a, bf, p) => !(await pressed(p, BK, KC)) },
      { you: "Tap the Bills, then the Chiefs (changed my mind)", expect: "The Chiefs picked, the Bills not", do: async (p) => {
        await side(p, BK, BUF).click({ timeout: 8000 });
        await p.waitForTimeout(300);
        await side(p, BK, KC).click({ timeout: 8000 });
      }, wait: 700, check: async (a, bf, p) => (await pressed(p, BK, KC)) && !(await pressed(p, BK, BUF)) },
      { you: "Phone Back, without tapping Save", expect: "My Chiefs pick kept, or I'm asked before it's lost", do: phoneBack, wait: 2500 },
      { you: "Open the picks again", expect: "The Chiefs still picked", do: openForm, wait: 2500, check: async (a, bf, p) => pressed(p, BK, KC) },
      { you: "Tap Go with the favorites", expect: "Every game the odds lean on picked, a way to undo it", do: (p) => p.locator("[data-take-favorites]").click({ timeout: 8000 }), wait: 1200, check: async (a) => a.toasts.some((t) => /undo/i.test(t)) },
      { you: "Undo (the toast's)", expect: "Back to how it was", do: (p) => p.getByRole("button", { name: /undo/i }).first().click({ timeout: 6000 }), wait: 900, check: async (a, bf, p) => !(await pressed(p, EJ, E)) },
      // Round 21b: the picks save on the tap (the journey), so there's no Save to press; before, this step pressed Save your picks.
      { you: "Go with the favorites again", expect: "Saved (each pick saves on its tap), with an Undo for a moment", do: (p) => p.locator("[data-take-favorites]").click({ timeout: 8000 }), wait: 2500, check: async () => Object.keys(await saved()).length >= 5 },
      { you: "Put the phone away; open the app later", expect: "The hub says what's left (2 to go), not 'make your picks' again", do: (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => bodyHas(p, /2 to go/) },
    ]);
    // The rest start from nothing picked.
    const clearPicks = async () =>
      me.call("POST", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`, { answers: { [(await me.call("GET", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`)).body.questions.find((x) => x.each === "game").id]: null } });
    await clearPicks();
    await scenario("pk-andrew", "Thursday night: just tonight's game, from This week", "Andrew drives by: one tap on the card, gone; the rest another day.", b, [
      { you: "Open the league's This week", expect: "The week's move at the top, my Eagles' game first", do: openWeek, wait: 2000 },
      { you: "Tap the Eagles on my team's card", expect: "The Eagles picked in the week's Pick'em, and it says so", do: (p) => card(p, EJ, E).click({ timeout: 8000 }), wait: 2000, check: async (a, bf, p) => (await saved())[EJ] === E && (await bodyHas(p, /picked/i)) },
      { you: "Tap the Jets (changed my mind)", expect: "Switched to the Jets", do: (p) => card(p, EJ, J).click({ timeout: 8000 }), wait: 2000, check: async () => (await saved())[EJ] === J },
      { you: "Tap the Jets again", expect: "Taken back", do: (p) => card(p, EJ, J).click({ timeout: 8000 }), wait: 2000, check: async () => !(await saved())[EJ] },
      { you: "Double-tap the Eagles", expect: "One pick: the Eagles (not picked and taken back)", do: async (p) => {
        await card(p, EJ, E).dblclick({ timeout: 8000 });
      }, wait: 2500, check: async () => (await saved())[EJ] === E },
      { you: "Open the game (its top line)", expect: "The game's sheet: my pick, and the way to the whole week", do: (p) => p.locator(`[data-game-card="${EJ}"] [data-card-open]`).first().click({ timeout: 8000 }), wait: 2500 },
      { you: "Tap Make your picks / Finish your picks", expect: "The whole week, my Eagles pick on it", do: (p) => p.locator('[data-play="game-move"], [data-plate="game-move"]').first().click({ timeout: 4000 }).catch(() => p.getByText(/(make|finish) your picks/i).first().click({ timeout: 6000 })), wait: 3500, check: async (a, bf, p) => pressed(p, EJ, E) },
      { you: "Phone Back", expect: "The game's sheet, or This week where I was", do: phoneBack, wait: 2500, check: async (a) => /\/league\//.test(a.path) },
    ]);
    await scenario("pk-conor", "Saturday: who's hot, who's hurt, then pick", "Conor tinkers: records, the last few games and injuries before he picks. The brief: how far does today get him?", b, [
      { you: "Open the picks", expect: "Each game's records and recent form, or a way to see them", do: openForm, wait: 2500, check: async (a, bf, p) => bodyHas(p, /\b\d+-\d+\b/) },
      { you: "Tap the Bills' name, to read about them", expect: "The Bills' details (record, last games, who's hurt), not a pick", do: (p) => side(p, BK, BUF).locator("b").first().click({ timeout: 8000 }), wait: 900, check: async (a, bf, p) => !(await pressed(p, BK, BUF)) },
      { you: "Tap the game's time line", expect: "The matchup's details open", do: (p) => p.locator(`[data-answer-game="${BK}"] > :first-child`).first().click({ timeout: 8000 }), wait: 2000, check: async (a, bf, p) => (await p.locator(`[data-matchup="${BK}"]`).count()) === 1 },
      { you: "Go and look: the league's This week, the game's sheet", expect: "Somewhere: records, last games, injuries", do: async (p) => {
        await openWeek(p);
        await p.locator(`[data-game-card="${EJ}"] [data-card-open]`).first().click({ timeout: 8000 });
      }, wait: 2500 },
      { you: "Tap a team in the sheet", expect: "The team's last games and who's hurt", do: (p) => p.locator("[role=dialog] [data-team-open], [role=dialog] a[href*='team=']").first().click({ timeout: 4000 }), wait: 2500, optional: true },
      { you: "Phone Back twice, then open the picks", expect: "My Bills pick from before still there (I never saved it)", do: async (p) => {
        await phoneBack(p);
        await p.waitForTimeout(1200);
        await phoneBack(p);
        await p.waitForTimeout(1200);
        await openForm(p);
      }, wait: 2000, check: async (a, bf, p) => pressed(p, BK, BUF) },
      { you: "The league's Players tab, for who's hurt", expect: "Injuries I can read before picking", do: (p) => p.goto(`${BASE}/league/${FB}/players`, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => bodyHas(p, /\b(OUT|Questionable|Doubtful|IR)\b/) },
    ]);
    // Round 21b: the journey's paths (docs/design-round/week-pickem-journey.md), played on what was built. Each from nothing picked.
    await clearPicks();
    await scenario("pk-matchup", "Conor reads a matchup, picks, and goes back", "The journey's path 5 and Back: Matchup opens in place, never picks, and Back keeps the picks.", b, [
      { you: "Open the picks", expect: "The week's head (how many picked, the next lock), each game's records", do: openForm, wait: 2500, check: async (a, bf, p) => (await bodyHas(p, /of \d+ picked/)) && (await bodyHas(p, /\b\d+-\d+\b/)) },
      { you: "Tap Bills at Chiefs' time line (Matchup)", expect: "The matchup opens under the row: the odds, records side by side, the last five, who's hurt", do: (p) => p.locator(`[data-matchup-open="${BK}"]`).click({ timeout: 8000 }), wait: 2500, check: async (a, bf, p) => (await p.locator(`[data-matchup="${BK}"] [data-matchup-line]`).count()) === 1 && (await bodyHas(p, /Who.s hurt/)) && !(await pressed(p, BK, BUF)) && !(await pressed(p, BK, KC)) },
      { you: "Tap Last 5", expect: "Each of the last five's score and opponent", do: (p) => p.locator(`[data-matchup="${BK}"] [data-matchup-last]`).click({ timeout: 8000 }), wait: 700, check: async (a, bf, p) => (await p.locator(`[data-matchup="${BK}"] [data-matchup-last-games]`).count()) === 1 },
      { you: "Tap the Bills", expect: "The Bills picked; the matchup stays open; nothing above moves", do: async (p) => {
        const y0 = await p.locator(`[data-answer-game="${BK}"]`).evaluate((el) => el.getBoundingClientRect().top);
        await side(p, BK, BUF).click({ timeout: 8000 });
        await p.waitForTimeout(900);
        const y1 = await p.locator(`[data-answer-game="${BK}"]`).evaluate((el) => el.getBoundingClientRect().top);
        return { note: `the row moved ${Math.round(y1 - y0)} px` };
      }, wait: 1500, check: async (a, bf, p) => (await pressed(p, BK, BUF)) && (await p.locator(`[data-matchup="${BK}"]`).count()) === 1 && (await saved())[BK] === BUF },
      { you: "Tap Matchup again", expect: "It closes; the Bills still picked", do: (p) => p.locator(`[data-matchup-open="${BK}"]`).click({ timeout: 8000 }), wait: 700, check: async (a, bf, p) => (await p.locator(`[data-matchup="${BK}"]`).count()) === 0 && (await pressed(p, BK, BUF)) },
      { you: "Open another matchup, then the phone's Back", expect: "Back leaves the page, the Bills pick kept", do: async (p) => {
        await p.locator(`[data-matchup-open="${EJ}"]`).click({ timeout: 8000 });
        await p.waitForTimeout(1200);
        await phoneBack(p);
      }, wait: 2500, check: async () => (await saved())[BK] === BUF },
    ]);
    // Hide sports scores: records and results wait; the line and who's hurt don't.
    await pool.query(`INSERT INTO user_settings (user_id) SELECT id FROM "user" WHERE username = $1 ON CONFLICT (user_id) DO NOTHING`, [fixture.username("alex")]);
    await pool.query(`UPDATE user_settings SET hide_sports_scores = true WHERE user_id = (SELECT id FROM "user" WHERE username = $1)`, [fixture.username("alex")]);
    try {
      await scenario("pk-hidden", "Hiding sports scores: the picks and a matchup", "Records and results are scores: held until asked, the odds and who's hurt still there.", b, [
        { you: "Open the picks", expect: "No records under the teams; the favorites still say so", do: openForm, wait: 3000, check: async (a, bf, p) => !(await p.locator(`[data-answer-game="${BK}"]`).evaluate((el) => /\b\d+-\d+\b/.test(el.textContent || ""))) && (await bodyHas(p, /Favored by/)) },
        { you: "Open Bills at Chiefs' matchup", expect: "The odds and who's hurt; records and results held, with Show records", do: (p) => p.locator(`[data-matchup-open="${BK}"]`).click({ timeout: 8000 }), wait: 2500, check: async (a, bf, p) => (await p.locator("[data-matchup-held]").count()) === 1 && (await bodyHas(p, /Who.s hurt/)) && (await p.locator("[data-matchup-compare]").count()) === 0 },
        { you: "Tap Show records", expect: "Records and results show here and in the rows", do: (p) => p.locator("[data-matchup-show]").click({ timeout: 8000 }), wait: 900, check: async (a, bf, p) => (await p.locator("[data-matchup-compare]").count()) === 1 },
      ]);
    } finally {
      await pool.query(`UPDATE user_settings SET hide_sports_scores = false WHERE user_id = (SELECT id FROM "user" WHERE username = $1)`, [fixture.username("alex")]);
    }
    // No connection: a pick's write fails.
    await clearPicks();
    await scenario("pk-offline", "A pick with no connection", "The journey's path 8: the ring fills at once, then goes back with a word, nothing half-saved.", b, [
      { you: "Open the picks", expect: "The picks", do: openForm, wait: 2500 },
      { you: "Lose the connection, tap the Ravens", expect: "The ring fills, then goes back, and it says the pick didn't save", do: async (p) => {
        await p.route("**/api/seasons/*/answers*", (r) => (r.request().method() === "POST" ? r.abort("internetdisconnected") : r.continue()));
        await side(p, "96282", "9309").click({ timeout: 8000 });
      }, wait: 2500, check: async (a, bf, p) => !(await pressed(p, "96282", "9309")) && a.toasts.some((t) => /didn.t save/i.test(t)) },
      { you: "Connection back, tap the Ravens again", expect: "Picked and saved", do: async (p) => {
        await p.unroute("**/api/seasons/*/answers*");
        await side(p, "96282", "9309").click({ timeout: 8000 });
      }, wait: 2500, check: async () => (await saved())["96282"] === "9309" },
    ]);
  } finally {
    await b.close().catch(() => {});
    await w.down({ keep: args.includes("--keep") });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The busy world (2026-12-06, a human walkthrough design session: sports quieter on the couch, a league's front page): busy-couch-world.js,
// the couch on Survivor with seven football games piled up (four shared, three meant solo), chats in them, Bills at Chiefs on now and
// riley watching it. Joanna (casey) plays only Survivor; Andrew (riley) drives by on game night; Conor (alex) made a pile of games.

async function busyWorld(pool) {
  const busy = require("./busy-couch-world");
  const w = await busy.up(pool, { fixture: false });
  const FB = busy.FB;
  const week = `${BASE}/league/${FB}/week`;
  const gamesTab = `${BASE}/league/${FB}/games`;
  const SPORTY = /Squares|Pick'em|Pick a few|A draft|Rivalry|Bills|Chiefs|Eagles|Jets|Cowboys|Giants|Football|ZTCF/i;
  /** The words a person sees without scrolling (the first phone view), in reading order. */
  const firstView = (p) =>
    p.evaluate(() => {
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.textContent.replace(/\s+/g, " ").trim();
        if (!t) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        const b = r.getBoundingClientRect();
        const cs = n.parentElement && getComputedStyle(n.parentElement);
        if (b.width && b.height && b.bottom > 0 && b.top < innerHeight && cs && cs.visibility !== "hidden" && cs.opacity !== "0") out.push(t);
      }
      return out.join(" · ");
    });
  const feedRows = (p) => p.locator("[data-feed-list] [data-feed]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-feed")}: ${e.textContent.replace(/\s+/g, " ").trim().slice(0, 90)}`));
  const headings = (p) =>
    p.evaluate(() =>
      [...document.querySelectorAll("h2, h3, [data-sports-label], section > header")]
        .map((h) => h.textContent.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 24)
    );
  const pageScreens = (p) => p.evaluate(() => Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10);
  const bodyHas = async (p, re) => re.test(await p.evaluate(() => document.body.innerText).catch(() => ""));
  const openAs = async (who) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
    await b.page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
        try {
          localStorage.setItem("gys_tour", "off");
        } catch {
          /* the tour shows: the shot says so */
        }
      })
    );
    return b;
  };
  const home = (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }).then(() => p.locator("[data-hub]").first().waitFor({ timeout: 30000 }));
  try {
    // Joanna: Survivor only. Football isn't hers.
    let b = await openAs("casey");
    await scenario("bz-joanna", "Wednesday before Survivor: what's the couch up to?", "Joanna forgets and only watches Survivor; four friends have made seven football games. Does the hub still feel like her couch?", b, [
      { you: "Open the app", expect: "Survivor's next episode first; no football in the first view", do: home, wait: 5000, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { ok: !SPORTY.test(v), note: v.slice(0, 400) };
      } },
      { you: "Scroll to On the couch", expect: "The couch's Survivor talk and what friends are watching; football a line at most", do: (p) => p.locator("[data-feed-list]").scrollIntoViewIfNeeded(), wait: 1200, check: async (a, bf, p) => {
        const rows = await feedRows(p);
        return { ok: rows.filter((r) => SPORTY.test(r)).length <= 1, note: rows.join(" ‖ ") };
      } },
      { you: "Tap Show more", expect: "More of the couch, still mostly the show", optional: true, do: async (p) => {
        // A short feed has no Show more (the shield leaves fewer rows): nothing to open is as expected.
        if (await p.locator("[data-feed-more]").count()) await p.locator("[data-feed-more]").click({ timeout: 6000 });
        else return { note: "no Show more: the feed is short" };
      }, wait: 1200, check: async (a, bf, p) => {
        const rows = await feedRows(p);
        const sporty = rows.filter((r) => SPORTY.test(r)).length;
        return { ok: sporty <= rows.length / 3, note: `${sporty} of ${rows.length} rows about football: ${rows.join(" ‖ ")}` };
      } },
      { you: "Look for who's watching something right now", expect: "Riley is watching Bills at Chiefs, said once, somewhere on the hub", do: (p) => p.evaluate(() => scrollTo(0, 0)), wait: 800, check: async (a, bf, p) => bodyHas(p, /riley[^.\n]{0,40}watching/i) },
      { you: "Look at the scores strip", expect: "No football scores: I follow no team and play no sports game", do: async () => {}, wait: 300, check: async (a, bf, p) => (await p.locator("[data-scores-strip]").count()) === 0 },
      { you: "Tap a football row in the feed by mistake", expect: "The game's own sheet over the hub (since 22d), nothing joined", optional: true, check: async (a) => ({ ok: a.dialogs.length > 0 && a.path === "/home", note: `${a.dialogs.length} sheet(s) on ${a.path}` }), do: async (p) => {
        if ((await p.locator("[data-feed-more]").getAttribute("aria-expanded").catch(() => "true")) !== "true") await p.locator("[data-feed-more]").click({ timeout: 4000 }).catch(() => {});
        const row = p.locator("[data-feed-list] [data-feed]").filter({ hasText: SPORTY }).first();
        await row.scrollIntoViewIfNeeded();
        await row.click({ timeout: 6000 });
      }, wait: 3000 },
      { you: "Phone Back", expect: "The sheet closes; the hub, where I was", do: phoneBack, wait: 3000, check: async (a) => a.path === "/home" && a.dialogs.length === 0 },
    ]);
    await b.close().catch(() => {});

    // Andrew: game night, the Jets fan watching Bills at Chiefs with a Pick'em on it and Squares on Tuesday.
    b = await openAs("riley");
    await scenario("bz-andrew", "Sunday night: Bills at Chiefs on, how am I doing?", "Andrew drives by: he's watching the game, has a Pick'em on it and Squares on Tuesday's Jets game. One look, then off.", b, [
      { you: "Open the app", expect: "The game on now (Bills at Chiefs) and how my Pick'em on it stands, near the top", do: home, wait: 5000, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { ok: /Bills|Chiefs/.test(v), note: v.slice(0, 400) };
      } },
      { you: "Scroll the hub once", expect: "The league as one place to go (its card), not a row per game", do: (p) => p.mouse.wheel(0, 700), wait: 1200, check: async (a, bf, p) => (await p.locator("[data-league-card]").count()) >= 1 },
      { you: "Tap the league's card", expect: "The league's front page", do: (p) => p.locator("[data-league-card]").first().click({ timeout: 8000 }), wait: 4000, check: async (a) => /\/league\//.test(a.path) },
      { you: "Look at the first view", expect: "What's on now (Bills at Chiefs, my Pick'em on it), then my games this week", do: (p) => p.evaluate(() => scrollTo(0, 0)), wait: 2500, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { ok: /Bills|Chiefs/.test(v), note: v.slice(0, 500) };
      } },
      { you: "Find how my Pick'em on Bills at Chiefs is going", expect: "A row for it in the first view, my standing on it", do: async () => {}, wait: 300, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { ok: /Pick'em/i.test(v), note: `sections: ${(await headings(p)).join(" / ")}` };
      } },
      { you: "Find my Squares on Eagles at Jets", expect: "In my games on this page", do: async (p) => {
        const t = p.getByText(/Squares/i).first();
        await t.scrollIntoViewIfNeeded({ timeout: 4000 });
      }, wait: 900, check: async (a, bf, p) => bodyHas(p, /Squares/i) },
      { you: "Scroll the whole page", expect: "Two or three screens at most, each section saying what it is", do: (p) => p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)), wait: 1200, check: async (a, bf, p) => {
        const n = await pageScreens(p);
        return { ok: n <= 3.5, note: `${n} screens; sections: ${(await headings(p)).join(" / ")}` };
      } },
      { you: "Tap the Games tab", expect: "My games here, grouped (on now, this week, later), the couch's to join after", do: (p) => p.locator('nav[aria-label="League"] a').filter({ hasText: "Games" }).click({ timeout: 6000 }), wait: 4000, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { ok: /Squares/i.test(v) && /Pick'em/i.test(v), note: `${v.slice(0, 500)} ‖ ${await pageScreens(p)} screens` };
      } },
      { you: "Phone Back", expect: "Out of the league, back where I came from (the hub)", do: phoneBack, wait: 3000, check: async (a) => a.path === "/home" },
    ]);
    await b.close().catch(() => {});

    // Conor: made a pile, some meant only for himself.
    b = await openAs("alex");
    await scenario("bz-conor", "Conor's pile: which of my games is on now, and where's the rivalry?", "Conor tinkers: a week's Pick'em and a draft on tonight's game alone, the couch's Squares and a Pick'em, a rivalry with Jordan.", b, [
      { you: "Open the app", expect: "My one move (the week's picks) once; tonight's game on now with my draft on it", do: home, wait: 5000, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { note: v.slice(0, 500), ok: /pick/i.test(v) };
      } },
      { you: "Read Up next", expect: "My moves named by their games, never a team's season (\"Cowboys, 2026 season\")", do: (p) => p.evaluate(() => scrollTo(0, 0)), wait: 600, check: async (a, bf, p) => ({ ok: !/2026 season/i.test(await p.locator("[data-upnext]").first().innerText().catch(() => "")), note: (await p.locator("[data-upnext]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 160) }) },
      { you: "Read On the couch", expect: "My friends' doings, not a line for each game I or they started", do: (p) => p.locator("[data-feed-list]").scrollIntoViewIfNeeded(), wait: 1200, check: async (a, bf, p) => {
        const rows = await feedRows(p);
        const started = rows.filter((r) => r.startsWith("started")).length;
        return { ok: started <= 1, note: `${started} started rows of ${rows.length}: ${rows.join(" ‖ ")}` };
      } },
      { you: "Open the league's This week", expect: "My games in one clear list, the live one first; the ones only I play not crowding the couch's", do: (p) => p.goto(week, { waitUntil: "load" }).then(() => p.locator("[data-this-week]").waitFor({ timeout: 30000 })), wait: 3500, check: async (a, bf, p) => {
        const v = await firstView(p);
        return { note: `${v.slice(0, 500)} ‖ sections: ${(await headings(p)).join(" / ")} ‖ ${await pageScreens(p)} screens`, ok: /draft/i.test(v) };
      } },
      { you: "Find the rivalry with Jordan (Giants at Eagles next week)", expect: "On This week or the Games tab, named as Jordan's and mine", do: async (p) => {
        if (!(await bodyHas(p, /rival/i))) {
          await p.goto(gamesTab, { waitUntil: "load" });
          await p.locator("[data-league-games-tab]:not([data-loading])").waitFor({ timeout: 30000 });
          if (await p.locator("[data-games-alone]").count()) await p.locator("[data-games-alone]").click({ timeout: 4000 });
        }
        await p.getByText(/rival/i).first().scrollIntoViewIfNeeded({ timeout: 4000 });
      }, wait: 900, check: async (a, bf, p) => ({ ok: await bodyHas(p, /rival/i), note: a.path }) },
      { you: "Look at Rivals: Giants at Eagles, Jordan's rivalry already on the couch", expect: "Join (or Open), not Start a second one", do: async (p) => {
        await p.locator("[data-games-rivals]").scrollIntoViewIfNeeded({ timeout: 8000 });
      }, wait: 900, check: async (a, bf, p) => ({ ok: (await p.locator(`[data-games-rival-open="${busy.GE}"]`).count()) === 1, note: (await p.locator("[data-games-rivals]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200) }) },
      { you: "Open the Games tab", expect: "My games grouped by when they're played; the solo ones marked or folded", do: (p) => p.goto(gamesTab, { waitUntil: "load" }), wait: 4000, check: async (a, bf, p) => {
        // Your games' rows (data-your-game since 2026-12-06; data-games-yours-row before).
        const rows = await p.locator("[data-your-game], [data-games-yours-row]").evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim().slice(0, 60)));
        return { note: `${rows.length} rows of yours: ${rows.join(" ‖ ")}; sections: ${(await headings(p)).join(" / ")}; ${await pageScreens(p)} screens`, ok: rows.length > 0 };
      } },
      { you: "Look at Longer games", expect: "The week's Pick'em named by its week (Week 12), not the league's season", do: (p) => p.locator("[data-longer-games]").scrollIntoViewIfNeeded({ timeout: 8000 }), wait: 700, check: async (a, bf, p) => {
        const t = await p.locator("[data-longer-games]").innerText().catch(() => "");
        return { ok: /week 12/i.test(t) && !/ZTCF 2026/i.test(t), note: t.replace(/\s+/g, " ").slice(0, 160) };
      } },
      { you: "Tap my draft on Bills at Chiefs", expect: "Its page, the game on now", do: (p) => p.locator("[data-your-game], [data-games-yours-row]").filter({ hasText: /draft/i }).first().click({ timeout: 6000 }), wait: 4000, check: async (a) => /\/game\//.test(a.path) },
      { you: "Phone Back", expect: "The Games tab where I was", do: phoneBack, wait: 3000, check: async (a) => /\/league\/.*\/games/.test(a.path) },
      { you: "Tap the Jets on Eagles at Jets's card (This week) by mistake", expect: "A pick with a way back (the same tap, or Undo)", do: async (p) => {
        await p.goto(week, { waitUntil: "load" });
        await p.locator(`[data-game-card="${busy.EJ}"] [data-card-side="${w.teams.J}"]`).first().click({ timeout: 8000 });
      }, wait: 1500 },
      { you: "Tap the Jets again", expect: "Taken back", do: (p) => p.locator(`[data-game-card="${busy.EJ}"] [data-card-side="${w.teams.J}"]`).first().click({ timeout: 8000 }), wait: 1500 },
    ]);
    await b.close().catch(() => {});
    // The journey's paths (docs/design-round/couch-quiet-journey.md), as built: folds open below themselves, Back keeps the place.
    b = await openAs("alex");
    const headY = (p, sel) => p.locator(sel).first().evaluate((el) => Math.round(el.getBoundingClientRect().top)).catch(() => null);
    // A tap where the thing is, as a thumb does it: a locator's click scrolls first when the tab bar covers it, and the page seems to jump.
    const tapAt = async (p, sel) => {
      const box = await p.locator(sel).first().boundingBox();
      if (!box) throw new Error(`${sel} isn't on screen`);
      if (box.y + box.height > 844 - 80) await p.evaluate((d) => scrollBy(0, d), box.y + box.height - (844 - 120));
      const b2 = await p.locator(sel).first().boundingBox();
      await p.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);
    };
    let y0 = null;
    let scrolled = 0;
    await scenario("bz-paths", "Conor's folds and Backs on the front page", "The journey's paths (round 22c, by matchup): Show more games, a game from its card and Back, All standings, Playing alone. Nothing above the thumb moves; Back keeps the place.", b, [
      { you: "Open This week, look at Coming up", expect: "Three game cards, then Show 1 more game", do: async (p) => {
        await p.goto(week, { waitUntil: "load" });
        await p.locator("[data-coming-up] [data-matchup-card]").first().waitFor({ timeout: 30000 });
        // The fold's button in view first (a tap scrolls to it otherwise, and the head would seem to move): where the thumb is.
        await p.locator("[data-coming-more]").evaluate((el) => el.scrollIntoView({ block: "end" }));
        // Clear of the tab bar (66 px and the safe area), where a thumb would tap it.
        await p.evaluate(() => scrollBy(0, 140));
        await p.waitForTimeout(800);
        y0 = await headY(p, "[data-coming-up]");
      }, wait: 800, check: async (a, bf, p) => ({ ok: (await p.locator("[data-coming-up] [data-matchup-card]").count()) === 3 && (await p.locator("[data-coming-more]").count()) === 1, note: `${await p.locator("[data-coming-up] [data-matchup-card]").count()} cards` }) },
      { you: "Tap Show more", expect: "The fourth game opens below; Coming up's head doesn't move", do: (p) => tapAt(p, "[data-coming-more]"), wait: 800, check: async (a, bf, p) => {
        const y = await headY(p, "[data-coming-up]");
        return { ok: y !== null && Math.abs(y - y0) <= 2 && (await p.locator("[data-coming-up] [data-matchup-card]").count()) === 4, note: `head ${y0} → ${y}; ${await p.locator("[data-coming-up] [data-matchup-card]").count()} cards` };
      } },
      { you: "Tap Show less (changed my mind)", expect: "Back to three, the head still where it was", do: async (p) => {
        // A thumb that scrolled to reach it (the open card pushed it down): the head is measured from there.
        const box = await p.locator("[data-coming-more]").boundingBox();
        if (box && box.y + box.height > 844 - 80) await p.evaluate((d) => scrollBy(0, d), box.y + box.height - (844 - 120));
        y0 = await headY(p, "[data-coming-up]");
        await tapAt(p, "[data-coming-more]");
      }, wait: 800, check: async (a, bf, p) => ({ ok: (await p.locator("[data-coming-up] [data-matchup-card]").count()) === 3 && Math.abs((await headY(p, "[data-coming-up]")) - y0) <= 2 }) },
      { you: "Tap Squares on Eagles at Jets's card", expect: "Its game page", do: async (p) => {
        const link = p.locator(`[data-matchup-card="${busy.EJ}"] [data-stake-game]`).filter({ hasText: /Squares/i }).first();
        await link.scrollIntoViewIfNeeded();
        await p.evaluate(() => scrollBy(0, 120));
        scrolled = await p.evaluate(() => Math.round(scrollY));
        await link.click({ timeout: 6000 });
      }, wait: 3500, check: async (a) => /\/game\//.test(a.path) },
      { you: "Phone Back", expect: "This week, where I was", do: phoneBack, wait: 3500, check: async (a, bf, p) => {
        const y = await p.evaluate(() => Math.round(scrollY));
        return { ok: /\/week/.test(a.path) && Math.abs(y - scrolled) < 120, note: `scroll ${scrolled} → ${y}` };
      } },
      { you: "Scroll to Standings, tap All standings", expect: "Every division, opening below", do: async (p) => {
        await p.locator("[data-standings-all]").scrollIntoViewIfNeeded({ timeout: 8000 });
        await p.locator("[data-standings-all]").click({ timeout: 6000 });
      }, wait: 1000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-standings-compact]").count()) === 0, note: `${await p.locator("[data-standing-row]").count()} rows` }) },
      { you: "Tap Fewer standings", expect: "The couch's divisions again, the Standings head in view", do: (p) => p.locator("[data-standings-all]").click({ timeout: 6000 }), wait: 1200, check: async (a, bf, p) => {
        const y = await headY(p, "[data-standings]");
        return { ok: (await p.locator("[data-standings-compact]").count()) === 1 && y !== null && y >= 0 && y < 844, note: `head at ${y}` };
      } },
      { you: "Open the Games tab, tap Playing alone", expect: "The games only one person plays, each joinable", do: async (p) => {
        await p.locator('nav[aria-label="League"] a').filter({ hasText: "Games" }).click({ timeout: 6000 });
        await p.locator("[data-games-alone]").waitFor({ timeout: 20000 });
        await p.locator("[data-games-alone]").click({ timeout: 6000 });
      }, wait: 900, check: async (a, bf, p) => ({ ok: (await p.locator("[data-games-alone]").getAttribute("aria-expanded")) === "true", note: (await p.locator("[data-join-row]").evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim().slice(0, 50)))).join(" ‖ ") }) },
      { you: "Tap Playing alone again", expect: "Folded", do: (p) => p.locator("[data-games-alone]").click({ timeout: 6000 }), wait: 700, check: async (a, bf, p) => (await p.locator("[data-games-alone]").getAttribute("aria-expanded")) === "false" },
    ]);
    await b.close().catch(() => {});
  } finally {
    await w.down({ keep: args.includes("--keep") });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The spoil world (2026-12-07, a human walkthrough design session: no scores spoiled walking into the hub or a league's page; BACKLOG
// 427). On results-world.js (--clinch): tonight's Bills at Chiefs and Bengals at Ravens finished a few hours ago (alex has Pick'ems and
// an Over/under on them), past weeks played, standings with clinches; then Eagles at Jets put on now (30 minutes in). Conor (alex,
// the Eagles) recorded Bills at Chiefs; Andrew (riley, the Jets) is 20 minutes behind his Jets game. Round 23 walked it before the
// shield; since the build (round 23b) it walks the shield as built: held by default, a short tap's hint, a hold to show one, Hide
// again, a reveal kept with the account (a fresh visit), last week shown by its age, Show all, Watch along in one tap. `clean` reads
// the first view for anything that gives a result: a card's score or record, a standings or playoff row, a result row not held, the
// hub strip's game clock.

/**
 * The matchup screen's round 2 (docs/design-round/matchup-r2-spec.md; the user, 2026-12-19: "one tap is fine if the undo or deselect is
 * intuitive"): Casey (in no game, scores held) on tomorrow's Cowboys at Giants and the couch's questions on it, as a thumb does it:
 * a double tap on a team, a double tap on Take back, a mis-tap and a change, an answer kept across Back, a slow network and a change
 * before the first save lands, and a tap on a question while a game's on. Needs redesign-map-world.js up (its world file: the
 * stand-in's header, the events); everything she does is taken back by the end.
 */
async function matchupWorld() {
  const W0 = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "redesign-map", "world.json"), "utf8"));
  const FB = "football/zt-scf";
  const game = (e) => `${BASE}/league/${FB}/game/${e}`;
  const b = await open({ user: fixture.username("casey"), pass: fixture.PASSWORD, width: W, height: 844, headers: W0.headers });
  const p = b.page;
  await p.context().addInitScript(() => {
    try {
      localStorage.setItem("gys_tour", "off");
    } catch {
      /* the tour shows: the shot says so */
    }
  });
  const centre = async (loc) => {
    const bb = await loc.boundingBox({ timeout: 8000 });
    if (!bb) throw new Error("not on screen");
    return [bb.x + bb.width / 2, bb.y + bb.height / 2];
  };
  const tap = async (loc) => {
    const [x, y] = await centre(loc);
    await p.touchscreen.tap(x, y);
  };
  const doubleTap = async (loc, gap = 90) => {
    const [x, y] = await centre(loc);
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(gap);
    await p.touchscreen.tap(x, y);
  };
  const toCG = async () => {
    await p.goto(game(W0.events.CG), { waitUntil: "load" });
    await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
  };
  const team = (i) => p.locator("[data-matchup-pick]").nth(i);
  const youNamed = () => p.locator("[data-matchup-names]").evaluateAll((els) => els.filter((e) => /\bYou\b/.test(e.textContent || "")).length);
  const toastText = () => p.locator("[data-toast]").first().textContent({ timeout: 500 }).catch(() => null);
  const where = () => p.locator("[data-matchup-where]").first().getAttribute("data-matchup-where", { timeout: 4000 }).catch(() => null);
  const mineOn = (sel) => p.locator(sel).first().getAttribute("data-ask-mine", { timeout: 2000 }).catch(() => null);
  const half = '[data-ask-row^="part."]';
  const slow = (delay = 1200) =>
    p.route("**/api/sports/**", async (route) => {
      await new Promise((r) => setTimeout(r, delay));
      await route.continue().catch(() => {});
    });

  await scenario("mu-double", "A double tap on a team (a second tap to be sure)", "Two taps 90 ms apart are one pick, never a pick and a take-back", b, [
    { you: "Open Cowboys at Giants", expect: "Two teams, Tap who wins", do: toCG, check: async () => (await team(0).count()) === 1 },
    { you: "Double-tap the Cowboys", expect: "Her pick once: Saved in Call it, Take back, her face once", do: () => doubleTap(team(0)), wait: 3500, check: async () => ({ ok: (await where()) === "saved" && (await youNamed()) === 1, note: `where: ${await where()}` }) },
  ]);
  await scenario("mu-takeback-double", "A double tap on Take back", "One take-back: no error, the line back to Tap who wins, out of the Call it", b, [
    { you: "Double-tap Take back", expect: "Taken back once, no \"didn't go through\"", do: () => doubleTap(p.locator("[data-matchup-takeback]").first()), wait: 3500, check: async () => ({ ok: (await p.locator("[data-matchup-payoff]").count()) === 1 && !/didn't go through/i.test((await toastText()) || ""), note: `toast: ${(await toastText()) ?? "none"}` }) },
    { you: "Reload: is she out?", expect: "No Your pick, no You anywhere on the teams", do: toCG, check: async () => (await p.locator("[data-matchup-yours]").count()) === 0 && (await youNamed()) === 0 },
  ]);
  await scenario("mu-mistap", "A mis-tap on the wrong team, then the right one", "One tap changes sides; a first pick has no toast (Take back is its undo); a change has Undo", b, [
    { you: "Tap the Giants (meant the Cowboys)", expect: "Giants picked, no toast", do: () => tap(team(1)), wait: 3000, check: async () => ({ ok: (await team(1).getAttribute("aria-pressed")) === "true" && !(await toastText()), note: `toast: ${(await toastText()) ?? "none"}` }) },
    { you: "Tap the Cowboys", expect: "Now the Cowboys · Back to the Giants", do: () => tap(team(0)), wait: 3000, check: async () => ({ ok: (await team(0).getAttribute("aria-pressed")) === "true" && /Cowboys/.test((await toastText()) || ""), note: `toast: ${(await toastText()) ?? "none"}` }) },
    { you: "Take back", expect: "Pick taken back · Put it back; Tap who wins again", do: () => tap(p.locator("[data-matchup-takeback]").first()), wait: 3500, check: async () => (await p.locator("[data-matchup-payoff]").count()) === 1 },
  ]);
  await scenario("mu-back", "An answer kept across Back", "A saved answer is still there when she comes back", b, [
    { you: "Tap Yes on More than … in all?", expect: "Her face on Yes, Take back on the row", do: () => tap(p.locator('[data-ask-row="total"] [data-ask-answer="over"]').first()), wait: 3500, check: async () => (await mineOn('[data-ask-row="total"]')) === "over" },
    { you: "The phone's Back", expect: "Where she came from", do: () => p.goBack({ waitUntil: "load" }), wait: 1500 },
    { you: "Open the game again", expect: "Yes still hers", do: toCG, check: async () => (await mineOn('[data-ask-row="total"]')) === "over" },
    { you: "Tap Yes again", expect: "Pick taken back · Undo; her face gone", do: () => tap(p.locator('[data-ask-row="total"] [data-ask-answer="over"]').first()), wait: 3500, check: async () => !(await mineOn('[data-ask-row="total"]')) },
  ]);
  await scenario("mu-slow", "A slow network (1.2 s a call)", "The tap shows at once; Saving… until it lands; a quick change ends where the thumb did", b, [
    { you: "Slow the network", expect: "", do: () => slow(), wait: 100 },
    { you: "Tap the Giants", expect: "Lifted within a beat, Saving…, then Saved in Call it", do: async () => { const t0 = Date.now(); await tap(team(1)); await p.locator('[data-matchup-pick][aria-pressed="true"]').first().waitFor({ timeout: 3000 }); return { note: `lifted in ${Date.now() - t0} ms` }; }, wait: 5000, check: async () => (await where()) === "saved" },
    { you: "On the 1st half, tap the Cowboys then the Giants 150 ms apart", expect: "The second tap waits for the first (one move at a time): ends on the Cowboys or the Giants, never an error", do: async () => { await tap(p.locator(`${half} [data-ask-answer]`).nth(0)); await p.waitForTimeout(150); await tap(p.locator(`${half} [data-ask-answer]`).nth(1)); }, wait: 6000, check: async () => ({ ok: !/didn't go through/i.test((await toastText()) || ""), note: `ends on: ${await mineOn(half)}` }) },
    { you: "Back to speed; take everything back", expect: "Tap who wins, no answers of hers", do: async () => { await p.unroute("**/api/sports/**"); await toCG(); for (const sel of [`${half} [data-ask-takeback]`, "[data-matchup-takeback]"]) { const l = p.locator(sel).first(); if (await l.count()) { await tap(l); await p.waitForTimeout(3000); } } }, wait: 1500, check: async () => (await p.locator("[data-matchup-payoff]").count()) === 1 && !(await mineOn(half)) },
  ]);
  await scenario("mu-locked", "A tap on a question while a game's on", "Held for her: faces only, nothing to change; shown: Locked at kickoff", b, [
    { you: "Open Eagles at Jets (on now)", expect: "Held: Started, the couch's answers, no progress", do: async () => { await p.goto(game(W0.events.EJ), { waitUntil: "load" }); await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 }); await p.waitForTimeout(1500); } },
    { you: "Tap an answer", expect: "Nothing changes (or Locked at kickoff)", do: async () => { const a = p.locator("[data-ask-answer]").first(); if (await a.count()) await tap(a); }, wait: 800, check: async () => ({ ok: (await p.locator("[data-ask-takeback]").count()) === 0, note: `toast: ${(await toastText()) ?? "none"}` }) },
  ]);
  await b.close();
}

async function spoilWorld(pool) {
  const rw = require("./results-world");
  const w = await rw.up(pool, { clinch: true, fixture: false });
  const FB = require("./pickem-week-world").FB;
  const EJ = "96250";
  const BK = "96281";
  const CB = "96282";
  await w.kickoff(EJ, 30);
  const league = `${BASE}/league/${FB}`;
  const clean = (p) =>
    p.evaluate(() => {
      const vis = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== "hidden" && cs.opacity !== "0";
      };
      const sel = { score: "[data-card-score]", record: "[data-card-record]", standing: "[data-standing-row]", picture: "[data-picture-row]", result: "[data-result-row]:not([data-result-held])" };
      const hits = Object.entries(sel)
        .map(([k, q]) => [k, [...document.querySelectorAll(q)].filter(vis).length])
        .filter(([, n]) => n);
      const strip = document.querySelector("[data-scores-strip]");
      const clock = strip && vis(strip) ? /\bQ[1-4]\b|\b\d{1,2}:\d{2}\b(?!\s?[AP]M)/.exec(strip.textContent || "") : null;
      if (clock) hits.push(["strip clock", clock[0]]);
      return { ok: hits.length === 0, note: hits.length ? `would read: ${hits.map(([k, n]) => `${k} ${n}`).join(", ")}` : "nothing that reads as a result" };
    });
  const cardScores = (p, id) => p.locator(`[data-game-card="${id}"] [data-card-score]`).count();
  const openAs = async (who) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
    await b.page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
        try {
          localStorage.setItem("gys_tour", "off");
        } catch {
          /* the tour shows: the shot says so */
        }
      })
    );
    return b;
  };
  const home = (p) => p.goto(`${BASE}/home`, { waitUntil: "load" }).then(() => p.locator("[data-hub]").first().waitFor({ timeout: 30000 }));
  const toLeague = (p) => p.goto(league, { waitUntil: "load" }).then(() => p.locator("[data-scores-list]").first().waitFor({ timeout: 30000 }));
  const cover = (p, id) => p.locator(`[data-game-card="${id}"] [data-held-cover]`).first();
  /** Press on a game's cover for `ms` and let go, as a thumb does. */
  const press = async (p, id, ms) => {
    const c = cover(p, id);
    await c.scrollIntoViewIfNeeded({ timeout: 8000 });
    const box = await c.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(ms);
    await p.mouse.up();
  };
  try {
    // Conor: recorded Bills at Chiefs (his Pick'em and Over/under on it); it ended a few hours ago.
    let b = await openAs("alex");
    await scenario("sp-conor", "Sunday, late: I recorded Bills at Chiefs. Open the app without learning who won", "Conor tinkers: Pick'ems on both of tonight's games, an Over/under, the week's Pick'em. He hasn't watched; he wants his watch along from kickoff and nothing else spoiled on the way.", b, [
      { you: "Open the app (the hub)", expect: "Nothing that reads as a result: the live game and tonight's finals held", do: home, wait: 5000, check: (a, bf, p) => clean(p) },
      { you: "Open the league", expect: "Scores hidden, how many held, Show all; every begun game this week covered", do: toLeague, wait: 4000, check: async (a, bf, p) => {
        const c = await clean(p);
        const shield = (await p.locator("[data-shield]").innerText().catch(() => "")).replace(/\s+/g, " ");
        return { ok: c.ok && /held/.test(shield), note: `${shield} ‖ ${c.note}` };
      } },
      { you: "Scroll Schedule", expect: "Tonight's two games covered, Watch along on each", do: (p) => p.mouse.wheel(0, 700), wait: 1500, check: async (a, bf, p) => {
        const c = await clean(p);
        const watch = await p.locator("[data-card-watch]").count();
        return { ok: c.ok && watch >= 2, note: `${watch} Watch along on cards ‖ ${c.note}` };
      } },
      { you: "Tap Standings", expect: "Held, naming the games it would give away, with Show them", do: async (p) => {
        await p.evaluate(() => scrollTo(0, 0));
        await p.waitForTimeout(600);
        await p.locator("[data-schedule-views]").getByText("Standings", { exact: true }).first().click({ timeout: 6000 });
      }, wait: 2500, check: async (a, bf, p) => {
        const c = await clean(p);
        const line = (await p.locator("[data-standings-hidden]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 140);
        return { ok: c.ok && !!line, note: `${line} ‖ ${c.note}` };
      } },
      { you: "Back to Scores; tap Watch along on Bills at Chiefs", expect: "One tap to Watch from (kickoff or my TV's clock), no score", do: async (p) => {
        await p.locator("[data-schedule-views]").getByText("Scores", { exact: true }).first().click({ timeout: 6000 });
        await p.waitForTimeout(1500);
        const btn = p.locator(`[data-game-card="${BK}"] [data-card-watch]`);
        await btn.scrollIntoViewIfNeeded({ timeout: 8000 });
        await btn.click({ timeout: 6000 });
      }, wait: 4000, check: async (a, bf, p) => ({ ...(await clean(p)), ok: /page=live/.test(a.path) && (await clean(p)).ok, note: `${a.path} ‖ ${(await clean(p)).note}` }) },
      { you: "Phone Back", expect: "The schedule, still held", do: phoneBack, wait: 3000, check: (a, bf, p) => clean(p) },
      { you: "Mis-tap: a quick tap on Bengals at Ravens's cover", expect: "\"Hold to show\", nothing shown", do: (p) => press(p, CB, 120), wait: 400, check: async (a, bf, p) => ({ ok: (await p.locator("[data-hold-hint]").count()) === 1 && (await cardScores(p, CB)) === 0, note: `hint ${await p.locator("[data-hold-hint]").count()}, scores ${await cardScores(p, CB)}` }) },
      { you: "Hold its cover", expect: "The ring fills; Bengals at Ravens's score shows; Hide again offered", do: (p) => press(p, CB, 750), wait: 900, check: async (a, bf, p) => ({ ok: (await cardScores(p, CB)) === 2 && a.toasts.some((t) => /Hide again/.test(t)), note: `scores ${await cardScores(p, CB)}; ${a.toasts.join(" / ")}` }) },
      { you: "Tap Hide again (that was a mistake)", expect: "Covered again", do: (p) => p.getByRole("button", { name: "Hide again" }).click({ timeout: 4000 }), wait: 900, check: async (a, bf, p) => ({ ok: (await cardScores(p, CB)) === 0, note: `scores ${await cardScores(p, CB)}` }) },
      { you: "Hold it again, for real", expect: "Shown", do: (p) => press(p, CB, 750), wait: 1500, check: async (a, bf, p) => (await cardScores(p, CB)) === 2 },
      { you: "Come back tomorrow on another phone (a fresh visit: this phone's memory cleared)", expect: "Bengals at Ravens still shown (kept with my account); Bills at Chiefs still held", do: async (p) => {
        await p.evaluate(() => {
          sessionStorage.clear();
          localStorage.removeItem("gys-seen-games");
        });
        await toLeague(p);
        await p.locator(`[data-game-card="${CB}"]`).first().scrollIntoViewIfNeeded({ timeout: 8000 });
      }, wait: 3500, check: async (a, bf, p) => ({ ok: (await cardScores(p, CB)) === 2 && (await cardScores(p, BK)) === 0, note: `Bengals at Ravens scores ${await cardScores(p, CB)}, Bills at Chiefs ${await cardScores(p, BK)}` }) },
      { you: "Look at last week (Week 11)", expect: "Its games show: last week's are seen by their age", do: async (p) => {
        await p.evaluate(() => scrollTo(0, 0));
        await p.locator("[data-step]").filter({ hasText: /Week 11/ }).first().click({ timeout: 8000 });
      }, wait: 3500, check: async (a, bf, p) => {
        const n = await p.locator("[data-card-score]").count();
        return { ok: n > 0, note: `${n} scores on last week's cards` };
      } },
      { you: "Back to this week; Show all", expect: "It asks first, naming the games", do: async (p) => {
        await p.locator("[data-step]").filter({ hasText: /Week 12/ }).first().click({ timeout: 8000 });
        await p.waitForTimeout(2000);
        await p.locator("[data-shield-all]").click({ timeout: 6000 });
      }, wait: 1200, check: async (a, bf, p) => ({ ok: (await p.locator("[data-show-all-ask]").count()) === 1, note: (await p.locator("[data-show-all-ask]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 140) }) },
      { you: "Keep hiding (changed my mind)", expect: "Nothing shown", do: (p) => p.locator("[data-show-all-no]").click({ timeout: 6000 }), wait: 900, check: async (a, bf, p) => (await cardScores(p, BK)) === 0 },
      { you: "Show all, Show them", expect: "Every game this week shows; the shield says nothing's held", do: async (p) => {
        await p.locator("[data-shield-all]").click({ timeout: 6000 });
        await p.waitForTimeout(900);
        await p.locator("[data-show-all-yes]").click({ timeout: 6000 });
      }, wait: 2000, check: async (a, bf, p) => {
        const shield = (await p.locator("[data-shield]").innerText().catch(() => "")).replace(/\s+/g, " ");
        return { ok: (await cardScores(p, BK)) === 2 && /Nothing hidden/.test(shield), note: shield };
      } },
    ]);
    await b.close().catch(() => {});

    // Andrew: the Jets fan, 20 minutes behind his Jets game (Eagles at Jets, 30 minutes in). Drives by.
    b = await openAs("riley");
    await scenario("sp-andrew", "Jets on, I'm 20 minutes behind: get to the watch along without seeing the score", "Andrew drives by: he follows the Jets, started the game late on his DVR, and wants the watch along at his moment, quickly.", b, [
      { you: "Open the app (the hub)", expect: "The Jets game on now, held (no score, no clock)", do: home, wait: 5000, check: (a, bf, p) => clean(p) },
      { you: "Open the league", expect: "Your team's game first, covered, a yellow Watch along on it", do: toLeague, wait: 4000, check: async (a, bf, p) => ({ ...(await clean(p)), note: `${await p.locator(`[data-game-card="${EJ}"] [data-card-watch]`).count()} Watch along on the Jets game ‖ ${(await clean(p)).note}` }) },
      { you: "Tap Watch along", expect: "Watch from: kickoff, or my TV's clock (one tap)", do: (p) => p.locator(`[data-game-card="${EJ}"] [data-card-watch]`).first().click({ timeout: 8000 }), wait: 4000, check: async (a, bf, p) => ({ ok: /page=live/.test(a.path) && (await clean(p)).ok, note: a.path }) },
    ]);
    await b.close().catch(() => {});
  } finally {
    await w.down({ keep: args.includes("--keep") });
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The create world (2026-12-07, a human walkthrough design session on the ways to create a game; the user: "make sure it is
// intuitive ... how to make modifications, add moments and set parameters they'd easily understand (users don't know our full
// catalogue) ... an over/under question, I didn't see how to set the actual question ... 'next vote out has 5.5 votes against
// them' ... 'the endurance challenge lasts over 45 minutes' ... the create via our gpt bot is buried at the end of the page").
// Three doors, as people try them: a show's Games tab (Start a game), a show's watch along (Make a game, Episode 6 on air) and a
// sports league (Start a game, then Make a game on its game on now). Expectations are each person's, written before the walk.
// new-fixture's couch and sport-week-world's leagues; the season's air time is put back after.

async function createWorld(pool, fx) {
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const hideOverlay = (b) =>
    b.page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      })
    );
  const games = `${BASE}/show/${sid}/games`;
  const sheet = (p) => p.locator("[role=dialog]").last();
  const sheetText = (p) => sheet(p).textContent().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
  /** Where a text first sits in the sheet, in px from the top of the page (null when it isn't there at all). */
  const yOf = async (p, re) => {
    const box = await sheet(p).getByText(re).first().boundingBox().catch(() => null);
    return box ? Math.round(box.y) : null;
  };
  const inView = async (p, re) => {
    const y = await yOf(p, re);
    return y !== null && y >= 0 && y < 844;
  };
  /** The sheet's scroll height: how far down its content runs. */
  const sheetLength = (p) =>
    p.evaluate(() => {
      const d = [...document.querySelectorAll("[role=dialog]")].pop();
      if (!d) return 0;
      const sc = [d, ...d.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));
      return Math.max(0, ...sc.map((e) => e.scrollHeight));
    });
  const openStart = async (p) => {
    await p.goto(games, { waitUntil: "load" });
    await p.waitForTimeout(2500);
    await p.locator('[data-start-row="start"]').first().click({ timeout: 8000 });
  };
  const seen = (label, re) => async (a, bf, p) => {
    const y = await yOf(p, re);
    return { ok: y !== null && y < 844, note: `${label} ${y === null ? "not on the sheet" : `at ${y} px`}; the sheet runs ${await sheetLength(p)} px` };
  };

  // Part 1: a show's Games tab, midweek (nothing on air).
  const a = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  await hideOverlay(a);
  try {
    await scenario("cr-ou-votes", "An over/under for the couch: the next one voted out gets more than 5.5 votes against them", "Conor tinkers, Sunday, Survivor 51: he has the exact question and number in his head and wants the couch on it for Wednesday.", a, [
      { you: "Games tab, Start a game", expect: "A place to make games; somewhere obvious to make a question or a bet", do: openStart, wait: 3000, check: dialogOpen },
      { you: "Look for over/under in the first view", expect: "An Over/under square or chip, or a way to say it", do: async () => {}, wait: 300, check: seen("over/under", /over\/under|over or under/i) },
      { you: "Look for a way to just say it (the AI)", expect: "\"Describe your game\" near the top", do: async () => {}, wait: 300, check: seen("Describe", /Describe your game/i) },
      { you: "Type \"over under\" into the search", expect: "An over/under game first", do: (p) => p.locator("[role=dialog] input[data-gallery-find]").first().fill("over under", { timeout: 8000 }), wait: 1800, check: async (a2, bf, p) => ({ ok: /over\/under|over or under/i.test(await sheetText(p)), note: (await sheetText(p)).slice(0, 200) }) },
      { you: "Tap the first game the search gives", expect: "Its setup: the question itself (what's counted, about whom) and the line, 5.5, both mine to set", do: (p) => p.locator("[role=dialog] [data-gallery-base-open], [role=dialog] [data-gallery] button").first().click({ timeout: 8000 }), wait: 2500, optional: true },
      { you: "Look for the question and the line", expect: "\"Votes against the next one out\" and a number I can move", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: /votes/i.test(await sheetText(p)) && /\d+\.5/.test(await sheetText(p)), note: (await sheetText(p)).slice(0, 260) }) },
      { you: "Look for Add a question / write my own", expect: "A plain \"Add your own\" in reach", do: async () => {}, wait: 300, check: seen("own", /your own|add a question|write/i) },
      { you: "Tap Add a question", expect: "Kinds of question, over/under among them, and the words mine to write", do: (p) => p.locator("[role=dialog] [data-gallery-add-question]").first().click({ timeout: 6000 }), wait: 1500, optional: true },
      { you: "Look for an over/under kind", expect: "\"Over/under\" or \"How many\"", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: /over\/under|how many/i.test(await sheetText(p)), note: ((await p.locator("[role=dialog] [data-gallery-question-kinds]").textContent().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 300) }) },
      { you: "Phone Back", expect: "One step back, nothing lost", do: phoneBack, wait: 1800, check: dialogOpen },
      { you: "Escape", expect: "Closes, nothing started", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);

    await scenario("cr-own-moment", "A yes or no every week: does someone cry?", "Joanna forgets the games' names; she wants one fun question the couch answers each episode, in her own words.", a, [
      { you: "Games tab, Start a game", expect: "Somewhere to make my own question", do: openStart, wait: 3000, check: dialogOpen },
      { you: "Look for \"my own\" in the first view", expect: "\"Your own question\" or a place to type", do: async () => {}, wait: 300, check: seen("own question", /your own|own question|ask your own|write your own/i) },
      { you: "Tap the Predictions chip (it sounds right)", expect: "Question games", do: (p) => p.locator("[role=dialog] [data-gallery-chip]").filter({ hasText: /predict/i }).first().click({ timeout: 6000 }), wait: 1500, optional: true },
      { you: "Tap Prediction sheet", expect: "Its questions, and Add a question", do: (p) => p.locator("[role=dialog]").getByText("Prediction sheet", { exact: true }).first().click({ timeout: 8000 }), wait: 2500, optional: true },
      { you: "Tap the questions' row", expect: "The questions, and a way to add mine", do: (p) => p.locator("[role=dialog] button", { hasText: /what everyone answers|questions/i }).first().click({ timeout: 8000 }), wait: 1800, optional: true },
      { you: "Tap Add a question", expect: "Type it, or a kind with Yes/No", do: (p) => p.locator("[role=dialog] [data-gallery-add-question]").first().click({ timeout: 6000 }), wait: 1500, optional: true },
      { you: "Look for a place to type \"Does someone cry?\"", expect: "A text field", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: (await sheet(p).locator("input[type=text], input:not([type]), textarea").count()) > 0, note: ((await p.locator("[role=dialog] [data-gallery-question-kinds]").textContent().catch(() => "")) || (await sheetText(p))).replace(/\s+/g, " ").slice(0, 300) }) },
      { you: "Tap the first kind offered", expect: "Its setup, the words mine", do: (p) => p.locator("[role=dialog] [data-gallery-question-kind]").first().click({ timeout: 6000 }), wait: 1500, optional: true },
      { you: "Phone Back twice", expect: "The game's setup, then the gallery; nothing lost", do: async (p) => { await phoneBack(p); await p.waitForTimeout(900); await phoneBack(p); }, wait: 1500, check: dialogOpen },
      { you: "Escape", expect: "Closes", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);

    await scenario("cr-describe", "Just say it: \"over/under on votes against the next boot, 5.5\"", "Andrew drives by: he doesn't know the games, he'd rather type it like a text.", a, [
      { you: "Games tab, Start a game", expect: "A box to type what I want, near the top", do: openStart, wait: 3000, check: seen("Describe", /Describe your game/i) },
      { you: "Scroll to Describe your game", expect: "(If it's not in view) not far", do: (p) => sheet(p).locator("[data-gallery-describe], [data-gallery-build]").first().scrollIntoViewIfNeeded({ timeout: 6000 }), wait: 1200, check: async (a2, bf, p) => ({ ok: true, note: `scrolled to ${a2.scrollY}; the sheet runs ${await sheetLength(p)} px` }) },
      { you: "Tap it", expect: "A field, examples, the AI's promise", do: (p) => sheet(p).locator("[data-gallery-describe], [data-gallery-build]").first().click({ timeout: 6000 }), wait: 2000 },
      { you: "Type the game", expect: "Typing works", do: (p) => sheet(p).locator("textarea, input").first().fill("over under on how many votes the next person voted out gets, 5.5", { timeout: 6000 }), wait: 800 },
      { you: "Phone Back (changed my mind)", expect: "The gallery; my words kept if I come back", do: phoneBack, wait: 1500, check: dialogOpen },
      { you: "Describe again", expect: "My words still there", do: (p) => sheet(p).locator("[data-gallery-describe], [data-gallery-build]").first().click({ timeout: 6000 }), wait: 1500, optional: true, check: async (a2, bf, p) => /5\.5/.test(await sheet(p).locator("textarea, input").first().inputValue().catch(() => "")) },
      { you: "Escape", expect: "Closes", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);

    await scenario("cr-tinker", "A fantasy league, then change how it scores and add a moment", "Conor tinkers: he knows a fantasy league; he wants a confessional worth a point and to see what else he can change.", a, [
      { you: "Games tab, Start a game", expect: "Fantasy league in the first view", do: openStart, wait: 3000, check: seen("Fantasy league", /^Fantasy league$/) },
      { you: "Tap Fantasy league", expect: "Its setup: team size, how long, scoring in reach", do: (p) => p.locator("[role=dialog]").getByText("Fantasy league", { exact: true }).first().click({ timeout: 8000 }), wait: 2500 },
      { you: "Look for scoring (what's worth points)", expect: "\"Scoring\" or \"Points\" in the first view", do: async () => {}, wait: 300, check: seen("scoring", /scoring|points/i) },
      { you: "Scroll the setup to its end", expect: "Every change listed, plainly; add a moment near scoring", do: (p) => sheet(p).locator("[data-gallery-start]").first().scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => p.mouse.wheel(0, 3000)), wait: 1200, check: async (a2, bf, p) => ({ ok: /own moment|add a moment|your own/i.test(await sheetText(p)), note: `the sheet runs ${await sheetLength(p)} px; ${(await sheetText(p)).slice(0, 400)}` }) },
      { you: "Tap the scoring row", expect: "The moments and their points; a way to add mine", do: (p) => p.locator("[role=dialog] button", { hasText: /scoring|points/i }).first().click({ timeout: 8000 }), wait: 1800, optional: true },
      { you: "Look for add my own moment", expect: "\"Add a moment\"", do: async () => {}, wait: 300, check: seen("own moment", /own moment|add a moment|your own/i) },
      { you: "Phone Back", expect: "The setup", do: phoneBack, wait: 1500, check: dialogOpen },
      { you: "Escape", expect: "Closes", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
  } finally {
    await a.close().catch(() => {});
  }

  // Part 2: the watch along, Episode 6 on air 30 minutes.
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  await fixture.oftenIdols(pool, sid);
  await ensureSeasonRulebook(pool, sid);
  await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
  await pool.query(
    `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '30 minutes')::time WHERE id = $1`,
    [sid]
  );
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  await hideOverlay(b);
  const watch = `${BASE}/show/${sid}/tonight?page=watch&ep=6`;
  const watching = async (p) => {
    await p.goto(watch, { waitUntil: "load" });
    await p.waitForTimeout(2500);
    const st = p.locator("[data-watch-start] [data-start]").first();
    if (await st.isVisible().catch(() => false)) {
      await st.click();
      await p.waitForTimeout(11000);
    }
  };
  try {
    await scenario("cr-live-endurance", "Live: does the endurance challenge last over 45 minutes?", "Conor, on the sofa with the couch, the challenge just starting: he wants a quick over/under on a number nobody's counting.", b, [
      { you: "Start watching, tap the game button", expect: "Make a game", do: async (p) => { await watching(p); await p.locator("[data-call-game]").click({ timeout: 8000 }); }, wait: 1500 },
      { you: "Look at the first view", expect: "Over/under in reach, and \"your own\"", do: async () => {}, wait: 300, check: seen("over/under", /over\/under/i) },
      { you: "Tap the Over/under chip", expect: "Over/unders the show counts, and a way to make my own number", do: (p) => p.locator('[data-call-chip="ou"]').click({ timeout: 6000 }), wait: 1000, optional: true, check: async (a2, bf, p) => ({ ok: /your own|own/i.test(await sheetText(p)), note: (await sheetText(p)).slice(0, 300) }) },
      { you: "Tap Your own", expect: "My question and a line I can set (45 minutes)", do: (p) => p.locator('[data-call-chip="own"]').click({ timeout: 6000 }), wait: 900 },
      { you: "Tap Your own question", expect: "Its setup: the words, then the answers: yes/no, choices, people, or over/under a number", do: (p) => p.getByRole("button", { name: /Your own question: set it up/ }).first().click({ timeout: 6000 }), wait: 1000 },
      { you: "Look for an over/under answer kind", expect: "\"Over/under\" or a number", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: (await p.locator("[data-call-own-kind]").filter({ hasText: /over|number/i }).count()) > 0, note: ((await p.locator("[data-call-own-kind]").allTextContents().catch(() => [])) || []).join(" · ") }) },
      { you: "Type the question and choose Choices: Under 45 min, Over 45 min", expect: "The nearest I can do", do: async (p) => {
        await sheet(p).locator("input, textarea").first().fill("Does the endurance challenge last over 45 minutes?");
        await p.locator('[data-call-own-kind="choices"]').click({ timeout: 4000 });
        const f = sheet(p).locator("input");
        await f.nth(1).fill("Under 45 min");
        await f.nth(2).fill("Over 45 min");
      }, wait: 800, optional: true },
      { you: "Phone Back", expect: "The squares; my words kept if I go back in", do: phoneBack, wait: 1200 },
      { you: "Escape", expect: "The watch along", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
    await scenario("cr-live-votes", "Live: the next one out gets over 5.5 votes", "Riley's sure Tribal will be a blowout: an over/under on the votes.", b, [
      { you: "Game button, Over/under", expect: "\"Votes against whoever leaves\" drawn with its line", do: async (p) => { await p.locator("[data-call-game]").click({ timeout: 8000 }); await p.waitForTimeout(1200); await p.locator('[data-call-chip="ou"]').click({ timeout: 6000 }); }, wait: 1000, check: async (a2, bf, p) => ({ ok: /votes/i.test(await sheetText(p)), note: (await sheetText(p)).slice(0, 300) }) },
      { you: "Tap the votes square", expect: "The line, moved to 5.5 in a few taps", do: (p) => p.locator('[data-call-square^="ou:"]').filter({ hasText: /vote/i }).locator("button").first().click({ timeout: 6000 }), wait: 900, optional: true, check: async (a2, bf, p) => ({ ok: (await p.locator("[data-call-setup] [data-call-line]").count()) === 1, note: (await sheetText(p)).slice(0, 200) }) },
      { you: "Escape", expect: "The watch along", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
  } finally {
    await b.close().catch(() => {});
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]).catch(() => {});
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
  }

  // Part 3: a sports league (the stand-in NFL; Eagles at Jets on now).
  const w = await world.up(pool, fixture);
  const c = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  await hideOverlay(c);
  const league = `${BASE}/league/${world.FB}`;
  try {
    await scenario("cr-sport-start", "A pick'em on every Eagles game, and a player over/under", "Conor follows the Eagles: \"a pick'em for the rest of the season\", then \"Hurts over 250.5 passing yards on Sunday\".", c, [
      { you: "Open the league", expect: "Somewhere to start a game, not hunting", do: (p) => p.goto(league, { waitUntil: "load" }), wait: 4000, check: async (a2, bf, p) => ({ ok: (await p.getByText(/start a game|make a game/i).count()) > 0, note: `${await p.getByText(/start a game|make a game/i).count()} start/make on the page` }) },
      { you: "Tap the Games tab", expect: "Start a game at its top", do: (p) => p.getByRole("tab", { name: /^Games$/ }).or(p.getByRole("link", { name: /^Games$/ })).first().click({ timeout: 6000 }), wait: 3000, optional: true, check: async (a2, bf, p) => ({ ok: (await p.getByText(/start a game/i).count()) > 0, note: a2.path }) },
      { you: "Tap Start a game", expect: "Sports games, the Eagles' season easy to pick", do: (p) => p.getByText(/^Start a game/i).first().click({ timeout: 6000 }), wait: 3000, optional: true },
      { you: "Look at the first view", expect: "Pick'em, Over/under and Describe in reach", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: /pick.?em/i.test(await sheetText(p)), note: `Describe ${await yOf(p, /Describe your game/i)} px; over/under ${await yOf(p, /over\/under/i)} px; the sheet runs ${await sheetLength(p)} px` }) },
      { you: "Type \"hurts passing yards\" into the search", expect: "A player over/under", do: (p) => p.locator("[role=dialog] input[data-gallery-find]").first().fill("hurts passing yards over under", { timeout: 6000 }), wait: 1800, optional: true, check: async (a2, bf, p) => ({ ok: /over\/under|yards/i.test(await sheetText(p)), note: (await sheetText(p)).slice(0, 260) }) },
      { you: "Escape", expect: "Closes", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
    await scenario("cr-sport-live", "Live, Eagles at Jets: Hurts over 250.5 passing yards", "Conor, the game on, wants the line on a player's stat; then \"a pick-six happens\", which nobody counts.", c, [
      { you: "Open the league, the game's card, Watch along, Live", expect: "The watch along", do: async (p) => {
        await p.goto(`${league}/week`, { waitUntil: "load" });
        const cardEl = p.locator('[data-game-card="93202"]').first();
        await cardEl.waitFor({ timeout: 30000 });
        await cardEl.locator("[data-card-watch]").first().click({ timeout: 8000 }).catch(async () => { await cardEl.locator("[data-card-open]").click(); await p.waitForTimeout(1500); await p.locator("[data-game-live] button").first().click(); });
        await p.locator('[data-watch-other="live"]').click({ timeout: 15000 }).catch(() => {});
        await p.locator("[data-live-calls]").waitFor({ timeout: 15000 }).catch(() => {});
      }, wait: 2500 },
      { you: "Tap the game button", expect: "Make a game: chips and squares", do: (p) => p.locator("[data-call-game], [data-live-game-button], button[aria-label*='Make a game' i]").first().click({ timeout: 8000 }), wait: 1500 },
      { you: "Look at the first view", expect: "A player over/under in reach, and my own", do: async () => {}, wait: 300, check: async (a2, bf, p) => ({ ok: /over\/under/i.test(await sheetText(p)), note: ((await p.locator("[data-make-chip]").allTextContents().catch(() => [])) || []).join(" · ") }) },
      { you: "Tap the Over/under chip", expect: "Players' lines; Hurts's passing yards", do: (p) => p.locator("[data-make-chip]").filter({ hasText: /over/i }).first().click({ timeout: 6000 }), wait: 1200, optional: true },
      { you: "Look for my own question", expect: "\"Your own\" somewhere", do: async () => {}, wait: 300, check: seen("own", /your own|own question|write/i) },
      { you: "Escape", expect: "The watch along", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
    ]);
  } finally {
    await c.close().catch(() => {});
    await w.close().catch(() => {});
    await world.cleanup(pool).catch(() => {});
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The diy world (2026-12-13, the DIY round's baseline: docs/WALKTHROUGH.md "The DIY baseline"). Everything a person has to do
// for themselves when nobody's automation is there: our bot away (run it against a dev server started with LLM_BROWSER_API_URL
// blank), whoever runs the games away, Episode 6 aired last night with nothing in. The chat itself isn't ours to walk: "Open in
// ChatGPT" opens a stand-in page, the walk comes back by itself, and the clipboard is a stand-in in the page (the real one is the
// machine's own). The answers pasted are made from each question's own skeleton, the way the checks' stand-in bot makes them.

async function diyWorld(pool, fx) {
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const fakeListings = require("./fake-listings");
  const { LIBRARY } = require("../../src/lib/game/formats/library/index.js");
  const A = `couch=${couch}`;
  await pool.query(`INSERT INTO user_settings (user_id, ui) SELECT unnest($1::text[]), 'new' ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [Object.values(fx.users)]);
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  // Thursday morning: Episode 6 (weekly from the premiere) started 14 hours ago.
  await pool.query(
    `UPDATE show_seasons SET air_time = ((now() - interval '14 hours') AT TIME ZONE air_tz)::time,
            premiere_date = ((now() - interval '14 hours') AT TIME ZONE air_tz)::date - 35 WHERE id = $1`,
    [sid]
  );
  const tv = await fakeListings.start();
  const headers = { "x-gys-listings": tv.url };

  const OUT6 = "Cristian Chavez";
  const clone = (v) => JSON.parse(JSON.stringify(v));
  /** A full answer from the question's own skeleton (check-new-results-ways.js): Cristian voted out, Danny's immunity. */
  const fullAnswer = (prompt) => {
    const at = prompt.indexOf("Start from this skeleton");
    const a = JSON.parse(prompt.slice(prompt.indexOf("{", at), prompt.lastIndexOf("}") + 1));
    a.summary = "Episode six.";
    a.tribalCouncilHeld = "yes";
    for (const c of a.castaways) {
      for (const k of Object.keys(c)) if (c[k] === "unknown") c[k] = "no";
      Object.assign(c, { sources: ["https://example.com/recap"], confidence: "high" });
    }
    const who = (name) => a.castaways.find((c) => c.name === name);
    Object.assign(who(OUT6), { leftTheGame: "yes", exitMethod: "Voted Out", attendedTribal: "yes", votesReceived: 5 });
    Object.assign(who("Danny Kilby"), { wonIndividualImmunity: "yes" });
    return "Here's what I found for Episode 6:\n```json\n" + JSON.stringify(a, null, 1) + "\n```\nLet me know if you'd like sources for any of these.";
  };
  const quickAnswer = () => "```json\n" + JSON.stringify({ found: true, episodeTitle: null, left: [{ name: OUT6, how: "Voted Out" }], headline: "A blindside.", sources: ["https://a.example/6", "https://b.example/6"] }) + "\n```";
  const rulesAnswer = (id, show) => `Here's the rulebook:\n\`\`\`json\n${JSON.stringify({ ...clone(LIBRARY[id].blocks), show }, null, 1)}\n\`\`\``;
  const scoresAnswer = (prompt) =>
    JSON.stringify({
      schema: 1,
      scores: Object.fromEntries([...prompt.matchAll(/^- "([A-Za-z0-9]+)": /gm)].map((m) => [m[1], { rung: "edge", rarity: "mostEpisodes", why: "the stand-in says so" }])),
      add: [],
      leftOut: [],
    });
  const castAnswer = (people) => `\`\`\`json\n${JSON.stringify({ castaways: people.map((name) => ({ name, photoUrl: "", startingGroup: null })), sources: ["https://example.invalid/cast"] })}\n\`\`\``;
  const recapAnswer = (prompt) => JSON.stringify({ episodes: [...prompt.matchAll(/^- \w+ (\d+)/gm)].map((m) => ({ number: Number(m[1]), summary: `In episode ${m[1]} things happened and someone left.` })) });

  const ep6 = async () => {
    const out = [];
    for (const key of ["outlast", "lineup", "pool", "extra"]) {
      const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [fx.leagues[key]]);
      const ep = ((rows[0]?.state.episodes || []).find((e) => e.number === 6)) || { events: [], scoringEvents: [] };
      out.push(`${key === "extra" ? "another couch's game" : key}: ${ep.events.length} out, ${(ep.scoringEvents || []).length} scored${ep.resultsStage ? ` (${ep.resultsStage})` : ""}`);
    }
    return out.join(" · ");
  };
  const sources = async () =>
    (await pool.query(`SELECT er.source, u.username AS by, er.withdrawn_at IS NOT NULL AS withdrawn FROM episode_research er JOIN shows s ON s.id = er.show_id LEFT JOIN "user" u ON u.id = er.submitted_by WHERE s.slug = 'zt-nd-survivor' AND er.episode_number = 6 AND er.source <> 'combined' ORDER BY er.researched_at`)).rows
      .map((r) => `${r.source} by ${(r.by || "nobody").replace("zt_nd_", "")}${r.withdrawn ? " (taken back)" : ""}`).join(", ") || "no answers kept";

  /** A phone for someone: the overlay hidden, a stand-in clipboard, and chatgpt.com a stand-in page. */
  const phone = async (who, extra) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: extra });
    await b.page.context().addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      });
      try {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { readText: async () => sessionStorage.getItem("zt-clip") || "", writeText: async (t) => sessionStorage.setItem("zt-clip", String(t)) } });
      } catch {
        /* the page's own clipboard stays */
      }
    });
    await b.page.context().route(/chatgpt\.com|chat\.openai\.com/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>ChatGPT (a stand-in)</title><p>ChatGPT would be answering here.</p>" }));
    return b;
  };
  const copied = (p, text) => p.evaluate((t) => sessionStorage.setItem("zt-clip", t), text);
  const clip = (p) => p.evaluate(() => sessionStorage.getItem("zt-clip") || "");
  /** The words a person reads: the top sheet's, else the page's. */
  const says = (p, n = 340) =>
    p
      .evaluate(() => {
        const d = [...document.querySelectorAll("[role=dialog]")].filter((e) => e.getBoundingClientRect().height > 0 && (e.innerText || "").trim()).pop();
        return ((d || document.body).innerText || "").replace(/\s+/g, " ").trim();
      })
      .then((t) => t.slice(0, n), () => "");
  const pageSays = (p) => p.locator("body").innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
  /** The page has stopped filling in (a dev server compiles each page on its first visit). */
  const settled = async (p, ms = 25000) => {
    let last = -1;
    let same = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const n = await p.evaluate(() => document.body.innerText.length + document.querySelectorAll("[aria-busy]").length * 100000).catch(() => 0);
      if (n > 150 && n < 100000 && n === last) {
        if (++same >= 2) return;
      } else same = 0;
      last = n;
      await p.waitForTimeout(500);
    }
  };
  const go = (url) => async (p) => {
    await p.goto(url, { waitUntil: "load" });
    await settled(p);
  };
  const noted = (n = 340) => async (a, bf, p) => ({ ok: true, note: `reads: "${await says(p, n)}"` });
  const fetchAs = (p, method, url, body) =>
    p.evaluate(async ([m, u, b2]) => {
      const r = await fetch(u, { method: m, headers: b2 ? { "content-type": "application/json" } : {}, body: b2 ? JSON.stringify(b2) : undefined });
      const t = await r.text();
      let j = null;
      try { j = JSON.parse(t); } catch { /* text */ }
      return { status: r.status, body: j, text: t.slice(0, 300) };
    }, [method, url, body ?? null]);
  /** Tap "Open in ChatGPT": the chat opens in another tab (a stand-in), then the person comes back to the app. */
  const openChat = async (p) => {
    const link = p.locator("[data-ai-open]").first();
    await p.waitForFunction(() => !!document.querySelector("[data-ai-open]")?.getAttribute("href"), null, { timeout: 30000 });
    const href = await link.getAttribute("href");
    const [pop] = await Promise.all([p.context().waitForEvent("page", { timeout: 8000 }).catch(() => null), link.click({ timeout: 6000 })]);
    await p.waitForTimeout(600);
    if (pop) await pop.close().catch(() => {});
    const line = decodeURIComponent((href.match(/[?&]q=([^&]*)/) || [])[1] || "").replace(/\+/g, " ");
    const brief = (line.match(/https?:\/\/\S+\/b\/[\w-]+/) || [])[0];
    const text = brief ? await fetch(brief, { headers: { "user-agent": "Mozilla/5.0; compatible; ChatGPT-User/1.0; +https://openai.com/bot" } }).then((r) => r.text(), () => "") : "";
    return { note: `a new tab on ${href.split("?")[0]}; the message typed for her is ${line.length} characters ("${line.slice(0, 110)}…"); the question it points at is ${text.length.toLocaleString("en-US")} characters` };
  };
  const comeBack = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const tapPaste = (p) => p.locator("[role=dialog] button", { hasText: /^\s*Paste the answer\s*$/ }).first().click({ timeout: 6000 });
  const verdictOf = async (p) => ((await p.locator("[data-ai-check]").first().innerText().catch(() => "")) || "no verdict line").trim();
  const useOn = async (p) => !(await p.locator("[data-ai-use]").first().isDisabled().catch(() => true));
  const tonight = `${BASE}/show/${sid}/tonight`;
  const results6 = `${BASE}/show/${sid}/backstage/results?ep=6`;

  try {
    // ---- 1a. Joanna, nothing in ----
    const j = await phone("jordan");
    try {
      await scenario("diy-joanna-nothing", "Joanna, Thursday morning: \"I want to see how I did last night\"", "A plain player (not a runner). Episode 6 aired last night; whoever runs the games is away, our bot is away, nothing is in.", j, [
        { you: "Open the app (Home)", expect: "Something about last night's Survivor: how I did, or what it's waiting on", do: go(`${BASE}/home`), wait: 1500, check: async (a, bf, p) => ({ ok: /results|last night|episode 6|ep 6/i.test(await pageSays(p)), note: `reads: "${await says(p, 520)}"` }) },
        { you: "Tap the show", expect: "Tonight: my result from last night, or one clear thing to tap to get it", do: async (p) => { await p.locator(`a[href*="/show/${sid}"]`).first().click({ timeout: 8000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, check: async (a, bf, p) => ({ ok: /fill it in|ask an ai|get (the )?results|bring in/i.test(await pageSays(p)), note: `reads: "${await says(p, 420)}"` }) },
        { you: "Tap \"Through Ep 5 · 1 behind\" (I watched it on TV last night: tell it so)", expect: "A way to say I've seen Episode 6, and then my result", do: (p) => p.locator('button[aria-label*="change where you are" i], a[aria-label*="change where you are" i]').first().click({ timeout: 6000 }), wait: 2500, optional: true, check: noted(520) },
        { you: "Phone Back (not what I wanted)", expect: "Tonight again, nothing changed", do: phoneBack, wait: 1500, check: (a) => /\/tonight/.test(a.path) && !dialogOpen(a) },
        { you: "Scroll down to Episode 6's block", expect: "Why nothing's in, and what I can do about it", do: async (p) => { await p.locator("[data-waiting]").first().scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => p.mouse.wheel(0, 900)); }, wait: 1000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-fill-it]").count()) > 0 || /ask an ai|enter who went home|copy and paste|you can/i.test(await pageSays(p)), note: `the waiting card: "${((await p.locator("[data-waiting]").first().innerText().catch(() => "")) || "none").replace(/\s+/g, " ")}"; Fill it in: ${await p.locator("[data-fill-it]").count()}; any way to bring results in on Tonight: ${/ask an ai|enter who went home|copy and paste|fill it in/i.test(await pageSays(p))}` }) },
        { you: "Open the Episodes tab, tap Episode 6", expect: "Episode 6, aired, with a way to get what happened", do: async (p) => { await go(`${BASE}/show/${sid}/episodes`)(p); await p.locator('[data-strip-ep="6"]').first().click({ timeout: 8000 }); await p.waitForTimeout(1000); await settled(p); }, wait: 1500, check: async (a, bf, p) => ({ ok: /fill it in|ask an ai|get (the )?results|get them/i.test(await pageSays(p)), note: `reads: "${await says(p, 300)}"` }) },
        { you: "Open the show's ⋯ (maybe it's in a menu)", expect: "Something about results", do: (p) => p.locator('button[aria-label="Show menu"]').first().click({ timeout: 6000 }), wait: 1800, optional: true, check: async (a, bf, p) => ({ ok: /results/i.test(await says(p, 900)), note: `reads: "${await says(p, 420)}"` }) },
        { you: "Escape", expect: "The menu closes", do: (p) => p.keyboard.press("Escape"), wait: 1000 },
        { you: "(What the server would say, if a screen had asked for her)", expect: "Who went home is hers to bring in too: she watched it", do: async (p) => {
          const quick = await fetchAs(p, "POST", `/api/seasons/${sid}/backstage/results?${A}`, { episode: 6, kind: "quick", answer: quickAnswer() });
          const prompt = await fetchAs(p, "GET", `/api/seasons/${sid}/backstage/prompt?${A}&episode=6&kind=full`);
          const hand = await fetchAs(p, "POST", `/api/seasons/${sid}/backstage/apply?${A}`, { episode: 6, quick: true, items: [{ castawayName: OUT6, method: "Voted Out" }] });
          return { note: `pasting who went home: ${quick.status} "${quick.body?.error ?? quick.text}"; the full question: ${prompt.status} "${prompt.body?.error ?? (prompt.body?.prompt ? "a question" : prompt.text)}"; entering who went home by hand: ${hand.status} "${hand.body?.error ?? hand.text}"; in the games: ${await ep6()}` };
        }, wait: 300 },
      ]);
    } finally {
      await j.close().catch(() => {});
    }

    // ---- 2a. Sam, behind, nothing in ----
    const s = await phone("sam");
    try {
      await scenario("diy-sam-nothing", "Sam hasn't watched since Episode 3", "Behind by three: he opens the app the same morning.", s, [
        { you: "Open Tonight", expect: "Where I am (Episode 4 next), nothing about Episode 6 given away", do: go(tonight), wait: 1500, check: async (a, bf, p) => ({ ok: !/cristian out|cristian chavez (was |is )?(out|voted)/i.test(await pageSays(p)), note: `reads: "${await says(p, 420)}"` }) },
        { you: "Look for anything asking me to get results", expect: "Nothing: I haven't watched, so it isn't mine to do (and I'm told that if it's waiting on someone)", do: async () => {}, wait: 300, check: async (a, bf, p) => ({ ok: (await p.locator("[data-fill-it]").count()) === 0, note: `Fill it in: ${await p.locator("[data-fill-it]").count()}; "results" on the page: ${((await pageSays(p)).match(/[^.·]*results[^.·]*/gi) || []).slice(0, 3).join(" / ") || "nowhere"}` }) },
      ]);
    } finally {
      await s.close().catch(() => {});
    }

    // ---- 3. Riley, a Game admin: who went home, the bot away ----
    const r = await phone("riley");
    try {
      await scenario("diy-riley-who", "Riley runs one of the games: who went home, with our bot away", "A Game admin, watched it live. She knows who left; she'd rather not type.", r, [
        { you: "Open Tonight", expect: "Since I run a game: told Episode 6 needs who went home, with one tap to do it", do: go(tonight), wait: 1500, check: async (a, bf, p) => ({ ok: (await p.locator(`a[href*="/backstage"]`).count()) > 0 || /needs you|enter who went home|ask an ai/i.test(await pageSays(p)), note: `links to Games you run on Tonight: ${await p.locator(`a[href*="/backstage"]`).count()}; the waiting card: "${((await p.locator("[data-waiting]").first().innerText().catch(() => "")) || "none").replace(/\s+/g, " ")}"` }) },
        { you: "Tap the show's ⋯", expect: "Games you run, or Results", do: (p) => p.locator('button[aria-label="Show menu"]').first().click({ timeout: 6000 }), wait: 1800, optional: true, check: async (a, bf, p) => ({ ok: /games you run/i.test(await says(p, 900)), note: `reads: "${await says(p, 420)}"` }) },
        { you: "Tap Games you run here", expect: "The games I run; Episode 6 needing who went home", do: async (p) => { await p.getByText(/Games you run/i).first().click({ timeout: 6000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, optional: true, check: async (a, bf, p) => ({ ok: /who went home|results/i.test(await pageSays(p)), note: `reads: "${await says(p, 620)}"` }) },
        { you: "Tap the only row there (Lineup League)", expect: "That game's jobs: results first, since Episode 6 has aired", do: async (p) => { await p.locator("a, button").filter({ hasText: /lineups locked|Weekly Lineup ·/i }).last().click({ timeout: 6000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, optional: true, check: async (a, bf, p) => ({ ok: /results|who went home/i.test(await pageSays(p)), note: `reads: "${await says(p, 620)}"` }) },
        { you: "Tap Results (wherever it is)", expect: "Who went home: ask an AI, or enter it", do: async (p) => { const row = p.locator('a[href*="backstage/results"]').first(); if (await row.count()) { const said = ((await row.innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 80); await row.scrollIntoViewIfNeeded().catch(() => {}); await row.click({ timeout: 6000 }); await p.waitForTimeout(1500); await settled(p); return { note: `tapped "${said}"` }; } await go(results6)(p); return { note: "found no tap to Results from here: opened by its address" }; }, wait: 1500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-quick="ask"]').count()) === 1, note: `reads: "${await says(p, 520)}"` }) },
        { you: "Tap Ask an AI", expect: "Our bot's away, so: open ChatGPT and paste its answer", do: (p) => p.locator('[data-ask="quick"]').click({ timeout: 8000 }), wait: 3500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-ask-ai="quick"]').count()) === 1, note: `reads: "${await says(p, 560)}"` }) },
        { you: "Tap outside the sheet (a mis-tap)", expect: "It closes; nothing asked, nothing changed", do: tapOutside, wait: 1200, check: async (a) => ({ ok: !dialogOpen(a), note: `in the games: ${await ep6()}` }) },
        { you: "Tap \"Watched it? Enter who went home yourself\"", expect: "The cast's faces: tap who left", do: (p) => p.locator("[data-by-hand]").click({ timeout: 8000 }), wait: 3000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-by-hand-sheet] [data-out]").count()) > 0, note: `${await p.locator("[data-by-hand-sheet] [data-out]").count()} faces; reads: "${await says(p, 200)}"` }) },
        { you: "Tap the wrong person (the first face)", expect: "They're picked, with how they left; nothing saved", do: (p) => p.locator("[data-by-hand-sheet] [data-out]").first().click({ timeout: 6000 }), wait: 600, check: async (a, bf, p) => ({ ok: (await p.locator('[data-by-hand-sheet] [data-out][aria-pressed="true"]').count()) === 1, note: `in the games: ${await ep6()}` }) },
        { you: "Tap them again", expect: "Unpicked: the same tap takes it back", do: (p) => p.locator('[data-by-hand-sheet] [data-out][aria-pressed="true"]').first().click({ timeout: 6000 }), wait: 600, check: async (a, bf, p) => (await p.locator('[data-by-hand-sheet] [data-out][aria-pressed="true"]').count()) === 0 },
        { you: "Tap Cristian, then See what changes", expect: "What this does to the games, before it does it", do: async (p) => { await p.locator(`[data-by-hand-sheet] [data-out="${OUT6}"]`).click({ timeout: 6000 }); await p.waitForTimeout(400); await p.locator("[role=dialog] button", { hasText: "See what changes" }).click({ timeout: 6000 }); }, wait: 2500, check: noted(520) },
        { you: "Confirm", expect: "It's in, with an Undo", do: (p) => p.locator("[data-guard-confirm]:not([disabled])").click({ timeout: 8000 }), wait: 3500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-quick="in"], [data-quick="own"]').count()) === 1 && (await p.locator("[data-quick] [data-undo]").count()) === 1, note: `in the games: ${await ep6()}; kept: ${await sources()}; the card: "${((await p.locator("[data-quick]").first().innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 260)}"` }) },
        { you: "Tap Undo (I tapped the wrong one after all)", expect: "Back to nothing in, said plainly", do: (p) => p.locator("[data-quick] [data-undo]").first().click({ timeout: 6000 }), wait: 3000, check: async (a, bf, p) => ({ ok: (await p.locator('[data-quick="ask"]').count()) === 1, note: `in the games: ${await ep6()}` }) },
        { you: "Enter Cristian again and confirm", expect: "In, in every game", do: async (p) => { await p.locator("[data-by-hand]").click({ timeout: 8000 }); await p.locator(`[data-by-hand-sheet] [data-out="${OUT6}"]`).click({ timeout: 8000 }); await p.locator("[role=dialog] button", { hasText: "See what changes" }).click({ timeout: 6000 }); await p.locator("[data-guard-confirm]:not([disabled])").click({ timeout: 8000 }); }, wait: 3500, check: async () => ({ ok: /1 out/.test(await ep6()), note: `in the games (the last is another couch's): ${await ep6()}` }) },
      ]);
    } finally {
      await r.close().catch(() => {});
    }

    // ---- 1b. Joanna again: the full results, by copy and paste ----
    const j2 = await phone("jordan");
    let fullPrompt = "";
    try {
      const seenThrough = async () => (await pool.query(`SELECT max(results_seen_through) AS n FROM league_memberships WHERE user_id = $1`, [fx.users.jordan])).rows[0].n;
      await scenario("diy-joanna-seen", "Joanna, later: who went home is in", "Riley entered who left. Joanna opens the app again: taps counted from here to her points.", j2, [
        { you: "Open Tonight", expect: "Episode 6 is ready for me to see", do: go(tonight), wait: 1500, check: async (a, bf, p) => ({ ok: /results are in/i.test(await pageSays(p)), note: `reads: "${await says(p, 420)}"; Fill it in: ${await p.locator("[data-fill-it]").count()}` }) },
        { you: "Tap \"Seen it, show me\" (tap 1)", expect: "Last night plays: who left, how I did so far", do: (p) => p.locator("button", { hasText: /Seen it, show me/ }).first().click({ timeout: 8000 }), wait: 4500, optional: true, check: noted(360) },
        { you: "Tap through the reveal to its end (taps 2 and up)", expect: "Back on Tonight, Episode 6 seen, my points so far", do: async (p) => {
          let taps = 0;
          for (let i = 0; i < 16 && /page=reveal/.test(p.url()) && (await p.locator("button", { hasText: /^\s*Skip\s*$/ }).count()); i++) {
            await p.mouse.click(W / 2, 520);
            taps++;
            await p.waitForTimeout(1500);
          }
          let how = `${taps} taps through its beats ("Tap anywhere to go on"; Skip is one)`;
          if (/page=reveal/.test(p.url())) {
            // Its last beat is a card with buttons of its own.
            const end = await says(p, 260);
            await p.locator("[role=dialog] button").filter({ hasText: /done|tonight|close|continue|see/i }).last().click({ timeout: 4000 }).catch(() => p.keyboard.press("Escape"));
            taps++;
            await p.waitForTimeout(1500);
            how = `${taps} taps: "Tap anywhere to go on" through its beats (Skip is one), then its last card ("${end}")`;
          }
          if ((await seenThrough()) < 6) { await fetchAs(p, "POST", `/api/seasons/${sid}/reveal`, { episode: 6, couch }); how = "the walk couldn't finish the reveal by taps: revealed through the route"; }
          await go(tonight)(p);
          return { note: how };
        }, wait: 1500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-fill-it="6"]').count()) === 1, note: `reads: "${await says(p, 420)}"` }) },
      ]);

      // ---- 7. Write-ups (before the full results: their answer carries a summary of its own) ----
      await pool.query("UPDATE season_episodes SET summary = NULL, headline = NULL WHERE season_id = $1 AND number = 6", [sid]);
      await scenario("diy-writeups", "Episode 6 has no write-up", "Joanna's seen it; \"What happened\" has no write-up. Our bot's away, and the clock that writes them isn't running.", j2, [
        { you: "Open the Episodes tab", expect: "Episode 6's write-up, or a way to get one", do: go(`${BASE}/show/${sid}/episodes`), wait: 2000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-recaps]").count()) > 0, note: `"Fill in what happened" card: ${await p.locator("[data-recaps]").count()} (it's drawn only for an episode that has aired, is marked watched and has no results revealed: a game's episode, once revealed, never gets one)` }) },
        { you: "Tap Episode 6, then What happened at its foot", expect: "What happened, in words, or a way to ask for it", do: async (p) => { await p.locator('[data-strip-ep="6"]').first().click({ timeout: 8000 }); await p.locator('[data-record="6"] [data-foot-story]').first().click({ timeout: 8000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, optional: true, check: async (a, bf, p) => { const st = await fetchAs(p, "GET", `/api/seasons/${sid}/recaps`); return { ok: /ask|write-up|fill in what happened/i.test(await says(p, 3000)), note: `the server's own count of episodes with no write-up: ${JSON.stringify(st.body?.missing ?? st.text).slice(0, 80)}; our bot available: ${st.body?.available}; reads: "${await says(p, 300)}"` }; } },
        { you: "Phone Back", expect: "Episode 6 again, still on Episodes", do: phoneBack, wait: 1500 },
      ]);

      await scenario("diy-joanna-fill", "Joanna: the scores aren't in", "She's seen who left. Her points need the full results. Counted: every tap and every switch of app.", j2, [
        { you: "Open Tonight, find the card", expect: "What's missing and what I can do, near the top", do: async (p) => { await go(tonight)(p); await p.locator('[data-fill-it="6"]').scrollIntoViewIfNeeded().catch(() => {}); }, wait: 1000, check: async (a, bf, p) => ({ ok: (await p.locator('[data-fill-it="6"]').count()) === 1, note: `the card: "${((await p.locator('[data-fill-it="6"]').innerText().catch(() => "")) || "not there").replace(/\s+/g, " ")}"; it sits ${Math.round(((await p.locator('[data-fill-it="6"]').boundingBox().catch(() => null))?.y ?? -1) + a.scrollY)} px down a page 844 px tall` }) },
        { you: "Tap Fill it in (tap 1)", expect: "One clear thing to do next", do: (p) => p.locator('[data-fill-it="6"]').click({ timeout: 8000 }), wait: 3500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-ask-ai="full"]').count()) === 1, note: `reads: "${await says(p, 640)}"` }) },
        { you: "Tap outside the sheet (a mis-tap)", expect: "It closes, nothing lost", do: tapOutside, wait: 1200, check: (a) => !dialogOpen(a) },
        { you: "Tap Fill it in again", expect: "The same sheet, where I was", do: (p) => p.locator('[data-fill-it="6"]').click({ timeout: 8000 }), wait: 2500, check: async (a, bf, p) => (await p.locator('[data-ask-ai="full"]').count()) === 1 },
        { you: "Tap Open in ChatGPT (tap 2; app switch 1)", expect: "ChatGPT opens with the question already asked", do: async (p) => { fullPrompt = (await fetchAs(p, "GET", `/api/seasons/${sid}/backstage/prompt?${A}&episode=6&kind=full`)).body?.prompt || ""; return openChat(p); }, wait: 800 },
        { you: "(In ChatGPT, not ours to walk: maybe sign in, send if it didn't send itself, wait a minute or two, find Copy under a long answer: tap 3 at least)", expect: "The app told me what to do over there before I left", do: async () => {}, wait: 300, check: async (a, bf, p) => ({ ok: /copy/i.test(await says(p, 900)), note: `the sheet behind, as I left it: "${await says(p, 420)}"` }) },
        { you: "Phone Back while ChatGPT answers (I came back and pressed Back)", expect: "Still on the sheet, or it comes back where I was", do: phoneBack, wait: 1500, check: async (a, bf, p) => ({ ok: dialogOpen(a), note: `Tonight ${/\/tonight/.test(a.path) ? "still" : "left"}; sheet ${dialogOpen(a) ? "open" : "closed"}` }) },
        { you: "Open Fill it in again if it closed, and come back from ChatGPT (app switch 2)", expect: "\"Paste the answer\", waiting for me", do: async (p) => { if (!(await p.locator('[data-ask-ai="full"]').count())) { await p.locator('[data-fill-it="6"]').click({ timeout: 8000 }); await p.waitForTimeout(2000); const step = await says(p, 200); if (await p.locator("[data-ai-open]").count()) { await openChat(p); await comeBack(p); return { note: `the sheet had forgotten I'd asked (it read: "${step}"): Open in ChatGPT tapped again` }; } } await comeBack(p); }, wait: 1200, check: async (a, bf, p) => ({ ok: /Paste the answer/.test(await says(p, 900)), note: `reads: "${await says(p, 420)}"` }) },
        { you: "Tap Paste the answer with nothing copied", expect: "It says nothing's copied yet, and what to copy", do: async (p) => { await copied(p, ""); await tapPaste(p); }, wait: 1500, check: (a) => a.toasts.some((t) => /nothing copied/i.test(t)) },
        { you: "Paste the wrong thing (ChatGPT's first sentence, copied by a long-press on the text)", expect: "It says that isn't the answer and what to copy instead", do: async (p) => { await copied(p, "Here's what I found for Episode 6 of Survivor. Cristian was voted out at Tribal Council after a 5-2 vote."); await tapPaste(p); }, wait: 1200, check: async (a, bf, p) => ({ ok: !(await useOn(p)), note: `it says: "${await verdictOf(p)}"; Use this answer ${(await useOn(p)) ? "on" : "off"}; the box now shows the words she pasted (who went home, in plain sight)` }) },
        { you: "Paste half the answer (copied before it finished)", expect: "It says it's cut off", do: async (p) => { const whole = fullAnswer(fullPrompt); await copied(p, whole.slice(0, Math.floor(whole.length / 2))); await tapPaste(p); }, wait: 1200, check: async (a, bf, p) => ({ ok: !(await useOn(p)), note: `it says: "${await verdictOf(p)}"` }) },
        { you: "Paste last week's kind of answer (the who-went-home one)", expect: "It says it's the answer to a different question", do: async (p) => { await copied(p, quickAnswer()); await tapPaste(p); }, wait: 1200, check: async (a, bf, p) => ({ ok: !(await useOn(p)), note: `it says: "${await verdictOf(p)}"` }) },
        { you: "Paste the whole answer (tap 4 in the app: Paste)", expect: "\"Looks right\", and Use this answer wakes up", do: async (p) => { const whole = fullAnswer(fullPrompt); await copied(p, whole); await tapPaste(p); return { note: `the answer is ${whole.length.toLocaleString("en-US")} characters of JSON, hand-made from the question's own skeleton (no AI wrote it)` }; }, wait: 1200, check: async (a, bf, p) => ({ ok: await useOn(p), note: `it says: "${await verdictOf(p)}"` }) },
        { you: "Tap Use this answer (tap 5)", expect: "Thanks; the games are scored; I can see how I did", do: (p) => p.locator("[data-ai-use]").click({ timeout: 6000 }), wait: 5000, check: async (a, bf, p) => ({ ok: a.toasts.some((t) => /thanks/i.test(t)) || /scored/.test(await ep6()), note: `in the games (the last is another couch's): ${await ep6()}; kept: ${await sources()}` }) },
        { you: "Look at Tonight now", expect: "How I did last night", do: go(tonight), wait: 1500, check: noted(460) },
        { you: "Look for an Undo (say I'd pasted the wrong episode)", expect: "An Undo I can find: on the toast, on Tonight, or under the episode", do: async (p) => { await p.mouse.wheel(0, 2400); }, wait: 1000, check: async (a, bf, p) => ({ ok: (await p.getByText(/^\s*Undo\s*$/).count()) > 0, note: `"Undo" on Tonight: ${await p.getByText(/^\s*Undo\s*$/).count()}` }) },
        { you: "Open Episode 6's page and look there", expect: "Who filled it in, and a way to take it back", do: async (p) => { await go(`${BASE}/show/${sid}/episodes`)(p); await p.locator('[data-strip-ep="6"]').first().click({ timeout: 6000 }).catch(() => {}); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, check: async (a, bf, p) => ({ ok: (await p.getByText(/^\s*Undo\s*$/).count()) > 0 || /jordan|you filled/i.test(await says(p, 3000)), note: `"Undo": ${await p.getByText(/^\s*Undo\s*$/).count()}; who filled it in named: ${/jordan|you filled/i.test(await says(p, 3000))}; reads: "${await says(p, 460)}"` }) },
        { you: "Look in the show's ⋯, Recent changes (where the runner's preview said Undo lives)", expect: "My paste, with Undo", do: async (p) => { await p.keyboard.press("Escape").catch(() => {}); await p.waitForTimeout(600); await p.locator('button[aria-label="Show menu"]').first().click({ timeout: 6000 }); await p.waitForTimeout(1200); await p.getByText(/Recent changes/i).first().click({ timeout: 6000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, optional: true, check: async (a, bf, p) => ({ ok: (await p.getByText(/^\s*Undo\s*$/).count()) > 0, note: `"Undo": ${await p.getByText(/^\s*Undo\s*$/).count()}; reads: "${await says(p, 520)}"` }) },
        { you: "(What the server allows: her own answer taken back, then put in again for the rest of the walk)", expect: "Her own paste is hers to undo", do: async (p) => {
          const batch = (await pool.query("SELECT batch FROM league_changes WHERE league_id = $1 AND kind = 'results.full' AND undone_at IS NULL ORDER BY created_at DESC LIMIT 1", [fx.leagues.lineup])).rows[0]?.batch;
          const u = batch ? await fetchAs(p, "POST", `/api/seasons/${sid}/changes/${encodeURIComponent(batch)}/undo?${A}`) : { status: 0, text: "no batch found" };
          const after = await ep6();
          const again = await fetchAs(p, "POST", `/api/seasons/${sid}/backstage/results?${A}`, { episode: 6, kind: "full", answer: fullAnswer(fullPrompt) });
          return { note: `undo by the route: ${u.status} ${u.body?.error ?? ""}; then: ${after}; pasted again: ${again.status}` };
        }, wait: 500 },
      ]);
    } finally {
      await j2.close().catch(() => {});
    }

    // ---- 2b. Sam, behind, results in ----
    const s2 = await phone("sam");
    try {
      await scenario("diy-sam-after", "Sam again, with Episode 6 in", "Still on Episode 3. Is he asked to do anything; is anything given away?", s2, [
        { you: "Open Tonight", expect: "My own next episode; nothing of Episode 6", do: go(tonight), wait: 1500, check: async (a, bf, p) => ({ ok: !/cristian out|cristian chavez (was |is )?(out|voted)/i.test(await pageSays(p)) && (await p.locator("[data-fill-it]").count()) === 0, note: `who left Episode 6 named: ${/cristian out|cristian chavez (was |is )?(out|voted)/i.test(await pageSays(p))}; Fill it in: ${await p.locator("[data-fill-it]").count()}; reads: "${await says(p, 360)}"` }) },
        { you: "(What the server says if he tried to bring in Episode 6)", expect: "Not yet, and why, in plain words", do: async (p) => { const x = await fetchAs(p, "GET", `/api/seasons/${sid}/backstage/prompt?${A}&episode=6&kind=full`); const y = await fetchAs(p, "POST", `/api/seasons/${sid}/backstage/results?${A}`, { episode: 6, kind: "full", answer: "{}" }); return { note: `the question: ${x.status} "${x.body?.error ?? "given"}"; a paste: ${y.status} "${y.body?.error ?? y.text}"` }; }, wait: 300 },
      ]);
    } finally {
      await s2.close().catch(() => {});
    }

    // ---- 6. A wrong result, nobody in charge ----
    const j3 = await phone("jordan");
    try {
      const disputes = async () => (await pool.query("SELECT count(*)::int AS n FROM result_fixes d WHERE d.created_at > now() - interval '10 minutes'").catch(() => ({ rows: [{ n: "?" }] }))).rows[0].n;
      await scenario("diy-wrong", "Joanna: \"That's wrong, Danny didn't win immunity\"", "Results are in. The runner's away, our bot's away, no site admin is looking.", j3, [
        { you: "Open Episodes, tap Episode 6", expect: "What happened, and a way to say something's wrong", do: async (p) => { await go(`${BASE}/show/${sid}/episodes`)(p); await p.locator('[data-strip-ep="6"]').first().click({ timeout: 8000 }); await p.waitForTimeout(1500); await settled(p); }, wait: 1500, check: async (a, bf, p) => ({ ok: (await p.locator("[data-fix-something]").count()) > 0, note: `reads: "${await says(p, 520)}"` }) },
        { you: "Tap Fix, beside the episode's date", expect: "What to tap", do: (p) => p.locator("[data-fix-something]").first().click({ timeout: 6000 }), wait: 2500, check: async (a, bf, p) => ({ ok: (await p.locator("[data-fixing]").count()) > 0, note: `reads: "${await says(p, 420)}"` }) },
        { you: "Tap Danny's card", expect: "His night, a line for each thing down for him", do: (p) => p.locator('[data-everyone] [data-person^="Danny"]').first().click({ timeout: 6000 }).catch(() => p.locator("[data-everyone] [data-person]").first().click({ timeout: 6000 })), wait: 1800, check: noted(520) },
        { you: "Phone Back (I meant someone else)", expect: "The episode again, still on it", do: phoneBack, wait: 1500, check: async (a, bf, p) => ({ ok: (await p.locator('[data-record="6"]').count()) > 0 && (await p.locator("[data-record-night]").count()) === 0, note: `reads: "${await says(p, 160)}"` }) },
        { you: "Tap Danny again, then his immunity win", expect: "Who says so, what it was worth, and what's wrong with it", do: async (p) => { if (!(await p.locator("[data-record-night]").count())) { await p.locator('[data-everyone] [data-person^="Danny"]').first().click({ timeout: 6000 }).catch(() => p.locator("[data-everyone] [data-person]").first().click({ timeout: 6000 })); await p.waitForTimeout(1200); } await p.locator("[data-record-night] [data-moment]").first().click({ timeout: 6000 }); }, wait: 1800, optional: true, check: noted(520) },
        { you: "Tap It didn't happen, then Send it to be checked", expect: "It's sent, and I'm told who looks at it and when", do: async (p) => { await p.locator('[data-moment-sheet] [data-fix="remove"]').first().click({ timeout: 6000 }); await p.locator("[data-send-fix]").first().waitFor({ timeout: 8000 }); await p.waitForTimeout(1200); await p.locator("[data-send-fix]").first().click({ timeout: 6000 }); }, wait: 3500, optional: true, check: async (a, bf, p) => ({ ok: (await p.locator("[data-lower-third]").count()) > 0, note: `the bar over the tabs: "${((await p.locator("[data-lower-third]").first().innerText().catch(() => "")) || "nothing").replace(/\s+/g, " ")}"; reads: "${await says(p, 420)}"` }) },
        { you: "Look at the episode again", expect: "My fix showing, and what happens next", do: async (p) => { if (!(await p.locator('[data-record="6"]').count())) { await p.locator('[data-strip-ep="6"]').first().click({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(1500); } await settled(p); await p.locator("[data-foot-changes]").first().scrollIntoViewIfNeeded().catch(() => {}); }, wait: 1500, check: async (a, bf, p) => { const tb = (await pool.query("SELECT value FROM app_settings WHERE key = 'tiebreak'").catch(() => ({ rows: [] }))).rows[0]?.value; return { ok: (await p.locator("[data-foot-changes]").count()) > 0, note: `fixes kept in the last 10 minutes: ${await disputes()}; the tie-break run that would settle it: ${JSON.stringify(tb ?? "not set (off)")}; in the games: ${await ep6()}; the page: "${((await p.locator("[data-lower-third], [data-foot-changes]").first().innerText().catch(() => "")) || "no line about a fix").replace(/\s+/g, " ").slice(0, 220)}"` }; } },
      ]);
    } finally {
      await j3.close().catch(() => {});
    }

    // ---- 5. Describe a game, the bot away ----
    const a5 = await phone("alex");
    try {
      await scenario("diy-describe", "Describe a game with our bot away", "Conor types the game he wants, as he would any night.", a5, [
        { you: "Games tab, Start a game", expect: "Start a game, a place to say it at the top", do: async (p) => { await go(`${BASE}/show/${sid}/games`)(p); await p.locator('[data-start-row="start"], [data-start-row], [data-play-start]').first().click({ timeout: 10000 }); await p.locator("[data-gallery-say]").waitFor({ timeout: 30000 }).catch(() => {}); }, wait: 2000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-gallery-say]").count()) === 1, note: `reads: "${await says(p, 220)}"` }) },
        { you: "Type the game into \"Say the game you want\"", expect: "Typing works; a button to make it (or a word that the AI's away today)", do: (p) => p.locator("[data-gallery-say]").fill("everyone picks who they think goes home each week, 5 points if you're right"), wait: 800, check: async (a, bf, p) => ({ ok: (await p.locator("[data-gallery-say-go]").count()) === 1, note: `away said before I typed: ${/away|isn.t answering/i.test(await says(p, 1200))}` }) },
        { you: "Tap Make it", expect: "It builds, or says plainly that it can't right now", do: async (p) => { const t0 = Date.now(); await p.locator("[data-gallery-say-go]").click({ timeout: 6000 }); await p.locator("[data-gallery-describe=away], [data-gallery-describe=other], [data-gallery-describe=result]").first().waitFor({ timeout: 60000 }).catch(() => {}); return { note: `an answer on screen after ${Math.round((Date.now() - t0) / 1000)} s` }; }, wait: 1500, check: async (a, bf, p) => ({ ok: /away|isn.t answering|can.t/i.test(await says(p, 1200)), note: `reads: "${await says(p, 620)}"` }) },
        { you: "Look for what to do instead", expect: "My words kept, and a way on: the gallery, or ask ChatGPT myself", do: async () => {}, wait: 400, check: async (a, bf, p) => ({ ok: /chatgpt|yourself/i.test(await says(p, 1500)), note: `my words kept: ${((await p.locator("[data-gallery-describe-words], [data-gallery-say]").first().inputValue().catch(() => "")) || "").length > 0}; Ask ChatGPT yourself offered: ${/chatgpt|yourself/i.test(await says(p, 1500))}; buttons: ${(await p.locator("[role=dialog] [data-gallery-describe] button").allInnerTexts().catch(() => [])).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 6).join(" · ")}` }) },
        { you: "Phone Back", expect: "The gallery of games", do: phoneBack, wait: 1800, check: dialogOpen },
        { you: "Escape", expect: "Closes, nothing started", do: (p) => p.keyboard.press("Escape"), wait: 1200 },
      ]);
    } finally {
      await a5.close().catch(() => {});
    }

    // ---- 4. A brand-new show, the bot away ----
    const a4 = await phone("alex", headers);
    let shack = null;
    try {
      const shackId = async () => (shack = shack || (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.tvmaze_id = 990001 ORDER BY ss.season_number DESC LIMIT 1")).rows[0]?.id);
      const fill = async (p) => (await fetchAs(p, "GET", `/api/seasons/${await shackId()}/fill`)).body || {};
      /** The job once it has stopped moving (two reads the same, a second and a half apart). */
      const steady = async (p) => {
        let was = "";
        let f = {};
        for (let i = 0; i < 14; i++) {
          f = await fill(p);
          const now = JSON.stringify([f.status, f.step, f.away, (f.steps || []).map((x) => x.state)]);
          if (now === was) return f;
          was = now;
          await p.waitForTimeout(1500);
        }
        return f;
      };
      const stepsOf = (f) => (f.steps || []).map((x) => `${x.key} ${x.state}`).join(", ") + (f.away ? " · our bot away" : "") + ` · ${f.status}`;
      /** One round trip: the step's question, Open in ChatGPT, back, paste, Use. */
      const trip = (answerOf) => async (p) => {
        const q = (await fetchAs(p, "GET", `/api/seasons/${await shackId()}/fill?prompt=1`)).body || {};
        if (!(await p.locator("[data-ask-ai]").count())) {
          await p.locator("[data-fill-paste], [data-cast-coming-paste], [data-episodes-coming-paste]").first().click({ timeout: 10000 });
          await p.waitForTimeout(2000);
        }
        const asks = await says(p, 300);
        // Already back from the chat on this question (a paste that couldn't be read): the same trip, another copy.
        const opened = (await p.locator("[data-ai-open]").count()) ? await openChat(p) : { note: "the same trip: copied again in ChatGPT, back here" };
        await comeBack(p);
        await p.waitForTimeout(600);
        await copied(p, answerOf(q.prompt || ""));
        await tapPaste(p);
        await p.waitForTimeout(700);
        const v = await verdictOf(p);
        await p.locator("[data-ai-use]").click({ timeout: 6000 });
        return { note: `the step: ${q.step}; the sheet: "${asks}"; ${opened.note}; the check said "${v}"` };
      };
      await scenario("diy-new-show", "Add a show nobody here has, our bot away", "Conor wants the couch on ZT Love Shack (3 of 8 episodes out). Counted: the trips to ChatGPT before anyone can play.", a4, [
        { you: "Home, tap Add a show", expect: "A search", do: async (p) => { await go(`${BASE}/home`)(p); await p.locator("[data-add-show-poster]").first().click({ timeout: 10000 }); }, wait: 2000, check: dialogOpen },
        { you: "Type ZT Love Shack, tap it", expect: "It's found, then asks where I am in it", do: async (p) => { await p.locator("[data-add-input]").fill("ZT Love Shack"); await p.locator('[data-hit="ZT Love Shack"]').first().click({ timeout: 20000 }); }, wait: 4000, check: noted(520) },
        { you: "Tap Add", expect: "It starts getting ready, and says what it needs from me with our bot away", do: (p) => p.locator("[data-where-save]").click({ timeout: 8000 }), wait: 8000, check: async (a, bf, p) => ({ ok: /bot/i.test(await says(p, 900)) && /yourself/i.test(await says(p, 900)), note: `reads: "${await says(p, 620)}"; the job: ${stepsOf(await fill(p))}` }) },
        { you: "Tap Ask ChatGPT yourself (trip 1), open it, come back, paste an answer that can't be read", expect: "It says what's wrong, and my place is kept", do: async (p) => {
          await p.locator("[data-fill-paste]").first().click({ timeout: 10000 });
          await p.waitForTimeout(2000);
          const asks = await says(p, 420);
          const opened = await openChat(p);
          await comeBack(p);
          await copied(p, "I couldn't find anything about ZT Love Shack. Could you tell me more about it?");
          await tapPaste(p);
          await p.waitForTimeout(700);
          const v = await verdictOf(p);
          const on = await useOn(p);
          if (on) { await p.locator("[data-ai-use]").click({ timeout: 6000 }); await p.waitForTimeout(2500); }
          return { note: `the sheet: "${asks}"; ${opened.note}; the check said "${v}" (Use this answer ${on ? "on: tapped" : "off"}); then: "${((await p.locator("[role=alert]").first().innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 200)}"` };
        }, wait: 1500, check: (a) => dialogOpen(a) },
        ...[1, 2, 3, 4, 5].map((n) => ({
          you: n === 1 ? "Paste the real answer (trip 1 done)" : `Whatever it asks next: Ask ChatGPT yourself, open, come back, paste (trip ${n})`,
          expect: n === 1 ? "That step's done; the next thing is asked for, plainly" : "Asked for plainly; done on a paste; an end in sight",
          optional: true,
          do: async (p) => {
            const f = await steady(p);
            if (f.status !== "going") return { note: `nothing more asked: ${stepsOf(f)}` };
            const answers = { rules: () => rulesAnswer("the-amazing-race", "ZT Love Shack"), scores: scoresAnswer, cast: () => castAnswer(["Gia Heart", "Hal Rose", "Ivy Kiss", "Jon Date", "Kay Vow", "Lou Ring", "Max Flirt"]), episodes: recapAnswer };
            if (!answers[f.step]) return { note: `no answer for the step it's on: ${stepsOf(f)}` };
            if (!(await p.locator("[data-ask-ai]").count()) && !(await p.locator("[data-fill-paste], [data-cast-coming-paste], [data-episodes-coming-paste]").count())) return { note: `no "Ask ChatGPT yourself" on the sheet any more, the job still going: ${stepsOf(f)}` };
            const out = await trip(answers[f.step])(p);
            await p.waitForTimeout(2500);
            return { note: `${out.note}; then the job: ${stepsOf(await steady(p))}` };
          },
          wait: 1500,
          check: async (a, bf, p) => ({ ok: true, note: `reads: "${await says(p, 300)}"` }),
        })),
        { you: "Look at what's left", expect: "Ready to play: I can start a game on it", do: async (p) => { await p.keyboard.press("Escape").catch(() => {}); await p.waitForTimeout(800); await go(`${BASE}/show/${await shackId()}/episodes`)(p); }, wait: 2000, check: async (a, bf, p) => { const f = await fill(p); const asks = (await pool.query("SELECT count(*)::int AS n FROM research_asks WHERE season_id = $1", [await shackId()]).catch(() => ({ rows: [{ n: "?" }] }))).rows[0].n; return { ok: f.status === "done", note: `the job: ${stepsOf(f)}; episodes' results queued for our bot (which is away): ${asks}; reads: "${await says(p, 420)}"` }; } },
        { you: "Open its Games tab", expect: "Start a game", do: async (p) => go(`${BASE}/show/${await shackId()}/games`)(p), wait: 2000, check: async (a, bf, p) => ({ ok: /start a game/i.test(await pageSays(p)), note: `reads: "${await says(p, 360)}"` }) },
      ]);

      // The copy-only sheet (recaps.tsx PasteSheet): a followed show, watched through Leg 3, no write-ups, no job going. Set by
      // hand, as it is weeks after a show was added and the clock never wrote them.
      if (await shackId()) {
        await pool.query("DELETE FROM research_asks WHERE season_id = $1", [shack]).catch(() => {});
        await pool.query("DELETE FROM season_fills WHERE season_id = $1", [shack]).catch(() => {});
        await pool.query("UPDATE season_episodes SET summary = NULL, headline = NULL WHERE season_id = $1", [shack]);
        await pool.query("UPDATE show_follows SET seen_through = 3 WHERE season_id = $1 AND user_id = $2", [shack, fx.users.alex]);
      }
      await scenario("diy-writeups-copy", "A show the couch only watches: three legs seen, no write-ups", "Weeks on: nothing wrote them. The card offers copy and paste, and it's a different sheet from the results one.", a4, [
        { you: "Open its Episodes tab", expect: "A way to get what happened", do: async (p) => go(`${BASE}/show/${await shackId()}/episodes`)(p), wait: 2000, check: async (a, bf, p) => ({ ok: (await p.locator("[data-recaps]").count()) > 0, note: `the card: "${((await p.locator("[data-recaps]").first().innerText().catch(() => "")) || "no card").replace(/\s+/g, " ").slice(0, 420)}"` }) },
        { you: "Tap \"Our bot's away: copy and paste instead\"", expect: "The same sheet as results: Open in ChatGPT, then paste", do: async (p) => { await p.locator("[data-recaps-paste]").first().scrollIntoViewIfNeeded({ timeout: 6000 }); await p.locator("[data-recaps-paste]").first().click({ timeout: 6000 }); }, wait: 2500, optional: true, check: async (a, bf, p) => ({ ok: (await p.locator("[data-ai-open]").count()) > 0, note: `Open in ChatGPT: ${await p.locator("[data-ai-open]").count()}; reads: "${await says(p, 620)}"` }) },
        { you: "Tap Copy the question", expect: "Copied, and told where to take it", do: (p) => p.locator("[data-paste-copy]").first().click({ timeout: 6000 }), wait: 1500, optional: true, check: async (a, bf, p) => ({ ok: a.toasts.length > 0, note: `the question copied is ${(await clip(p)).length.toLocaleString("en-US")} characters; nothing opens ChatGPT: she finds it herself, pastes the question, sends, copies the answer, comes back` }) },
        { you: "Paste something that isn't the answer, Save", expect: "It says what's wrong with it", do: async (p) => { await p.locator("[data-paste-answer]").first().fill("Sure! Leg 1 was a wild one.", { timeout: 6000 }); await p.locator("[data-paste-save]").first().click({ timeout: 6000 }); }, wait: 2500, optional: true, check: async (a, bf, p) => ({ ok: dialogOpen(a), note: `reads: "${await says(p, 420)}"; says: ${a.toasts.join(" / ") || "nothing"}` }) },
        { you: "Paste the real answer, Save", expect: "The write-ups are in", do: async (p) => { const q = await clip(p); await p.locator("[data-paste-answer]").first().fill(recapAnswer(q), { timeout: 6000 }); await p.locator("[data-paste-save]").first().click({ timeout: 6000 }); }, wait: 3500, optional: true, check: async (a, bf, p) => ({ ok: (await pool.query("SELECT count(*)::int AS n FROM season_episodes WHERE season_id = $1 AND summary IS NOT NULL", [shack])).rows[0].n > 0, note: `says: ${a.toasts.join(" / ") || "nothing"}` }) },
      ]);
    } finally {
      await a4.close().catch(() => {});
    }
  } finally {
    await tv.close().catch(() => {});
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]).catch(() => {});
  }
}

// ---------------------------------------------------------------------------------------------------------------------------

function writeNotes() {
  const md = [`# Walkthrough at ${W} px (${new Date().toISOString().slice(0, 16).replace("T", " ")})`, ""];
  for (const sc of results) {
    md.push(`## ${sc.id}: ${sc.title}`, "", sc.why, "", "| # | You do | You'd expect | What happened | Verdict | Shot |", "|---|---|---|---|---|---|");
    sc.steps.forEach((s, i) => md.push(`| ${i + 1} | ${s.you} | ${s.expect} | ${s.happened.replace(/\|/g, "/")}${s.errors.length ? ` · page error: ${s.errors[0].slice(0, 80).replace(/\|/g, "/")}` : ""} | ${s.verdict} | ${s.shot} |`));
    md.push("");
  }
  fs.writeFileSync(path.join(OUT, "walkthrough.md"), md.join("\n"));
  fs.writeFileSync(path.join(OUT, "walkthrough.json"), JSON.stringify(results, null, 2));
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  // The matchup world alone runs on redesign-map-world.js's rows as they stand: no cleanup, no fixture made or taken down.
  const onWorld = WORLDS.length === 1 && WORLDS[0] === "matchup";
  if (!onWorld) await world.cleanup(pool);
  const fx = onWorld ? null : await fixture.up(pool);
  try {
    if (WORLDS.includes("show")) await showWorld(pool, fx);
    if (WORLDS.includes("sports")) await sportsWorld(pool, fx);
    if (WORLDS.includes("more")) await moreWorld(pool, fx);
    if (WORLDS.includes("late")) await lateWorld(pool);
    if (WORLDS.includes("watch")) await watchWorld(pool);
    if (WORLDS.includes("pickem")) await pickemWorld(pool);
    if (WORLDS.includes("busy")) await busyWorld(pool);
    if (WORLDS.includes("spoil")) await spoilWorld(pool);
    if (WORLDS.includes("matchup")) await matchupWorld();
    if (WORLDS.includes("create")) await createWorld(pool, fx);
    if (WORLDS.includes("diy")) await diyWorld(pool, fx);
  } finally {
    writeNotes();
    if (!args.includes("--keep") && !onWorld) await fixture.down(pool);
    await pool.end();
  }
  const n = results.flatMap((s) => s.steps);
  console.log(`\n${n.length} steps: ${n.filter((s) => s.verdict === "as expected").length} as expected, ${n.filter((s) => s.verdict === "NOT as expected").length} not, ${n.filter((s) => s.verdict.startsWith("couldn")).length} couldn't, the rest to look at · ${path.join(OUT, "walkthrough.md")}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
