// Dev-only: "nothing lost" on A 2.0's Tonight (docs/PLAN-tonight-a2.md, "What Tonight had, and where it lives now"), read off the real
// route: for the world that's up (tonight-lab-world.js), each thing the old Tonight had is found in its new home, on Tonight or Games, for
// a player, a watcher and someone behind. What a stage can't show (a streaming drop, a plan for the couch, a reveal left early...) is
// listed as "not in this stage", never as found. Reads only.
//
//   BASE=http://localhost:3031 node scripts/dev-test/check-tonight-homes.js [--list]     (--list: every home, found or not)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const list = process.argv.includes("--list");

// [what, selector, tab, stages and people it must be in: "stage:who ..."; "" where no stage of the lab's shows it]
const P = "after:alex after:casey after:sam pre:alex pre:casey complete:alex traitors:alex below-deck:alex premiere:alex";
const HOMES = [
  ["the art and the show's name", ".nd-showbar [data-art]", "tonight", P],
  ["Back, the gear and the menu", ".nd-showbar button[aria-label*='enu']", "tonight", P],
  ["what's next and when", "[data-a2-answer] h1", "tonight", P],
  ["your mark, the door to Where you are", "[data-mark-door]", "tonight", P],
  ["the season, an episode a box", "[data-season-strip] [data-ep='1']", "tonight", P],
  ["the couch's faces on their episodes", "[data-season-strip] [data-ep] > div:first-child > span, [data-season-strip] button[aria-label*='go there']", "tonight", "after:alex after:casey after:sam pre:alex complete:alex traitors:alex below-deck:alex"],
  ["who's seen what", "button[data-a2-couch]", "tonight", P],
  ["a box opens its episode", "[data-season-strip] button[aria-label$='Show its recap below']", "tonight", "after:alex after:sam pre:alex complete:alex traitors:alex below-deck:alex"],
  ["what's yours to do", "[data-strip], [data-night-plate], [data-plate-row]", "tonight", "after:alex pre:alex"],
  ["a runner's job", "[data-runner-line]", "tonight", "pre:alex"],
  // (Sam's two behind: the Seen it? card is for the newest one alone, docs/design-round/partway-spec.md; its stakes are over his games.)
  ["Seen it? on the newest one", "[data-seen-it]", "tonight", ""],
  ["I've seen it, and up to…", "[data-start-seen] + [data-start-upto]", "tonight", "after:sam"],
  ["the replacements that wait on it", "[data-games-stakes]", "games", "after:sam"],
  ["the Start card's actions, behind", "[data-start-go]", "tonight", "after:sam"],
  ["Make a game on the episode", "[data-start-make]", "tonight", "after:sam"],
  ["Watch along", "[data-watch-row]", "tonight", "after:alex after:casey pre:alex traitors:alex below-deck:alex premiere:alex"],
  ["a reveal left early", "[data-left-reveal]", "tonight", ""],
  ["getting it ready", "[data-ready-chip]", "tonight", ""],
  ["the add/drop windows, one row", "[data-swap-window], [data-waiver-ahead]", "tonight", "pre:alex"],
  ["a streaming drop", "[data-drop-plate]", "tonight", ""],
  ["Add to my shows", "[data-follow-card]", "tonight", ""],
  ["the reminder ask", "[data-remind-row]", "tonight", ""],
  ["Watch it together", "[data-next-together], [data-plan]", "tonight", "after:alex pre:alex premiere:alex"],
  ["your bingo card", "[data-bingo-row], [data-bingo-empty]", "tonight", "after:alex pre:alex premiere:alex"],
  ["games for the final stretch", "[data-final-stretch]", "tonight", "traitors:alex"],
  ["the wait for results, the morning update", "[data-waiting], [data-stage-bar], [data-morning]", "tonight", ""],
  ["who left, how and where they finished", "[data-recap-pager] article li button", "tonight", "after:alex after:casey after:sam pre:alex complete:alex traitors:alex"],
  ["the write-up", "[data-recap-pager] article p.type-body", "tonight", "after:alex after:casey below-deck:alex"],
  ["the ask for a write-up", "[data-no-recap]", "tonight", "complete:alex"],
  ["the episode's page", "[data-last-recap]", "tonight", "after:alex after:casey complete:alex traitors:alex"],
  ["the couch's talk", "[data-a2-on-couch]", "tonight", "after:alex after:casey complete:alex"],
  ["Add your GIF", "[data-gif-strip], [data-gif-add], [data-gifs-add]", "tonight", "after:alex after:casey"],
  ["What was said on the episode, or the way to say something", "[data-night-talk]", "tonight", "after:alex after:casey"],
  ["trivia", "[data-a2-trivia]", "tonight", "after:alex after:casey"],
  // (Nobody has played a round in the lab's world, so there are no answers or scores to show.)
  ["trivia's answers", "[data-trivia-answers]", "tonight", ""],
  ["the couch's trivia scores", "[data-trivia-tally]", "tonight", ""],
  ["the stat of the week", "[data-stat-week]", "tonight", "after:alex after:casey"],
  ["two boards and every stat", "[data-a2-stats]", "tonight", "after:alex after:casey complete:alex below-deck:alex"],
  ["Play it, for someone who plays nothing", "[data-play-it]", "tonight", "after:casey premiere:alex"],
  ["new: the roster and Gone", "[data-a2-roster]", "tonight", "after:alex after:casey premiere:alex traitors:alex below-deck:alex"],
  ["new: the final order", "[data-final-order]", "tonight", "complete:alex"],
  ["new: Best on the night", "[data-a2-best]", "tonight", "after:alex"],
  ["how we're doing, a line a person", "[data-doing-row]", "games", "after:alex after:sam after:casey complete:alex"],
  ["your place in each", "[data-doing-row][data-you] [data-doing-cell]", "games", "after:alex"],
  ["everybody's people under each game", "[data-our-game] [data-our-line]", "games", "after:alex after:sam"],
  ["what the last episode gave each", "[data-our-line]", "games", "after:alex"],
  ["what's due, over it", "[data-strip]", "games", "after:alex pre:alex"],
  ["a game to join, for a watcher", "[data-join-button], [data-ask-button]", "games", "after:casey"],
  ["Start a game", "[data-start-a-game]", "games", "after:alex"],
  ["bingo, trivia, calls and polls", "[data-extras]", "games", "after:alex"],
];

(async () => {
  let bad = 0;
  const seen = new Set();
  for (const who of W.stage === "after" ? ["alex", "casey", "sam"] : ["alex", "casey"]) {
    const b = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", keep: true });
    await b.page.clock.setSystemTime(Date.parse(C.at) + (Date.now() - C.set));
    for (const tab of ["tonight", "games"]) {
      await b.page.goto(`${BASE}/show/${W.seasonId}/${tab}?look=settled`, { waitUntil: "domcontentloaded" });
      await b.page.locator(tab === "tonight" ? "[data-a2-answer] h1" : "[data-whats-on]").first().waitFor({ timeout: 60000 });
      await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await b.page.waitForTimeout(800);
      // The season's stats are read once they're near (tonight/sections.tsx SeasonBoards).
      const stats = b.page.locator("[data-a2-stats]");
      if (tab === "tonight" && (await stats.count())) {
        await stats.scrollIntoViewIfNeeded();
        await b.page.locator("[data-stat-week]").waitFor({ timeout: 10000 }).catch(() => {});
      }
      for (const [what, sel, at, must] of HOMES.filter((h) => h[2] === tab)) {
        const n = await b.page.locator(sel).count();
        if (n) seen.add(what);
        const due = must.split(" ").includes(`${W.stage}:${who}`);
        if (due && !n) bad++;
        if (due || (list && n)) console.log(`${n ? "PASS" : "FAIL"}  ${who}, ${at}: ${what}`);
      }
    }
    if (b.errors.length) console.log(`note  ${who}: ${b.errors.join(" | ").slice(0, 300)}`);
    await b.close();
  }
  console.log(`not in this stage: ${HOMES.filter((h) => !seen.has(h[0])).map((h) => h[0]).join("; ") || "nothing"}`);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
