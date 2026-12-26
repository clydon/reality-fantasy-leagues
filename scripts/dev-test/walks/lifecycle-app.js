// The lifecycle round's paths (walked on the mock first, walks/lifecycle.js, in git until 2026-12-23; docs/design-round/game-page-lifecycle.md), walked on the BUILT app
// (show-games-build.md, slice 4). Each moment is its own world in the local database:
//   node scripts/dev-test/glance-world.js --state=finale --dress=real --live --out=.ui-atlas/glance/world-finale.json
//   node scripts/dev-test/glance-world.js --state=over --dress=real --live --out=.ui-atlas/glance/world-over.json
//   node scripts/dev-test/draft-fixture.js up --live=6 --world=.ui-atlas/glance/world-draft-fixture.json   (the drafts)
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/lifecycle-app.js --base=http://localhost:3022
//        --user=<that world's conor sign-in> --pass=zt-pass-12345 --only=<one scenario: its world's>
// A scenario reads its world from --var=<finale|over|draft>:<file> (defaults above). Read only: nothing is saved. Behind at the end is Morgan's (sign in as Morgan: --only=final-behind).
const fs = require("fs");
const path = require("path");

const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const sheets = (p) => p.locator('[role="dialog"]:visible').count();
const back = (p) => p.goBack();
const tabOn = (p, key) => p.locator(`[data-league-tab-button="${key}"][aria-selected="true"]`).count().then((n) => n === 1);

module.exports = (ctx) => {
  const W = (k, d) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(ctx.vars[k] ?? d), "utf8"));
    } catch {
      return null;
    }
  };
  const fin = W("finale", ".ui-atlas/glance/world-finale.json");
  const over = W("over", ".ui-atlas/glance/world-over.json");
  // The draft fixture (draft-fixture.js up --live=6): Alex on the clock at pick 7 of the snake; its blind draft started, Riley and
  // Jordan locked in (scratch: started and locked by hand for this round; the fixture's `up` leaves it waiting).
  const dr = W("draft", ".ui-atlas/glance/world-draft-fixture.json");
  const page = (w, id) => (w ? `/show/${w.live.seasonId}/game/${w.live.leagues[id]}` : "/");
  return [
    {
      id: "draft-snake",
      path: page(dr, "outlast"),
      title: "My turn in the snake draft",
      why: "Alex gets the nudge mid-draft: who's left, and is his queue's first still there? (sign in as Alex)",
      optional: true,
      steps: [
        {
          you: "Look at the Draft tab",
          expect: "You're up · pick 7 of 16, a dot on Draft; my team a slot a round; my queue's first named on the button",
          do: async () => {},
          wait: 1500,
          check: async (p) => /You.re up · pick 7 of 16/.test(await says(p)) && (await p.locator("[data-tab-due]").count()) === 1 && /^Draft \S+$/.test((await p.locator("[data-draft-pick]").innerText()).trim()),
        },
        {
          you: "Tap a different castaway's ring",
          expect: "The button follows the ring",
          do: async (p) => {
            await p.locator("[data-pool-row] [data-ring]").nth(3).click();
          },
          wait: 400,
          check: async (p) => {
            const lab = await p.locator("[data-pool-row] [data-ring]").nth(3).getAttribute("aria-label");
            return (await p.locator("[data-draft-pick]").innerText()).trim() === lab;
          },
        },
        {
          you: "Tap Board",
          expect: "Every pick by round; pick 7 outlined as the one picking, in my column",
          do: (p) => p.locator('[data-league-tab-button="board"]').click(),
          wait: 700,
          check: async (p) => /Every pick so far/.test(await says(p)) && (await p.locator('[data-board-cell="7"][data-clock="yes"]').count()) === 1,
        },
        {
          you: "Tap a castaway on the board",
          expect: "Their sheet over the board",
          do: (p) => p.locator("button[data-board-cell]").first().click(),
          wait: 1200,
          check: async (p) => (await sheets(p)) === 1,
        },
        { you: "Phone Back", expect: "The board again", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && /Every pick so far/.test(await says(p)) },
      ],
    },
    {
      id: "draft-wait",
      path: page(dr, "outlast"),
      title: "Not my turn yet",
      why: "Riley picks right after Alex (sign in as Riley).",
      optional: true,
      steps: [
        {
          you: "Look at the Draft tab",
          expect: "alex is picking, me next, who took whom last; no dot; stars to queue, no rings",
          do: async () => {},
          wait: 1500,
          check: async (p) => /alex is picking/i.test(await says(p)) && /Yours next/.test(await says(p)) && (await p.locator("[data-tab-due]").count()) === 0 && (await p.locator("[data-star]").count()) > 3 && (await p.locator("[data-pool-row] [data-ring]").count()) === 0,
        },
      ],
    },
    {
      id: "draft-blind",
      path: page(dr, "lineup"),
      title: "Finish my blind draft",
      why: "Riley and Jordan are in; Alex wants to be done (sign in as Alex). Read only: never locked in.",
      optional: true,
      steps: [
        {
          you: "Look at the Draft tab",
          expect: "Pick 4, start 3; riley and jordan are in, waiting on me and sam; the button asks for 4 more and can't be pressed",
          do: async () => {},
          wait: 1500,
          check: async (p) => /riley and jordan are in/i.test(await says(p)) && /Choose 4 more/.test(await p.locator("[data-blind-lock]").innerText()) && (await p.locator("[data-blind-lock]").isDisabled()),
        },
        {
          you: "Ring four castaways",
          expect: "My four slots fill; the button says Lock in your team",
          do: async (p) => {
            for (let i = 0; i < 4; i++) await p.locator("[data-pool-row] [data-ring]").nth(i).click();
          },
          wait: 400,
          check: async (p) => /Lock in your team/.test(await p.locator("[data-blind-lock]").innerText()) && !(await p.locator("[data-blind-lock]").isDisabled()) && /4 of 4/i.test(await says(p)),
        },
        {
          you: "Change my mind on one",
          expect: "It's off; Choose 1 more",
          do: (p) => p.locator("[data-pool-row] [data-ring]").nth(1).click(),
          wait: 300,
          check: async (p) => /Choose 1 more/.test(await p.locator("[data-blind-lock]").innerText()),
        },
      ],
    },
    {
      id: "finale",
      path: page(fin, "finale"),
      title: "The finale next: my winner went home",
      why: "Conor, the night before the finale: his lineup's set, but Lewis (his pick to win) went home in Ep 6.",
      optional: true,
      steps: [
        {
          you: "Look at My team",
          expect: "The finale first, ×2: what my picks are worth and who leads; You said Lewis, went home, pick again; then the picks",
          do: async () => {},
          wait: 1500,
          check: async (p) => {
            const t = await p.locator('[data-mine-panel="finale"]').innerText();
            return /the finale/i.test(t) && /×2/.test(t) && /worth up to/.test(t) && /You said Lewis/.test(t) && /pick again/.test(t) && (await tabOn(p, "mine"));
          },
        },
        { you: "Look under it", expect: "My lineup, its head ×2 too", do: (p) => p.locator('[data-mine-panel="lineup"], [data-mine-panel=""]').last().scrollIntoViewIfNeeded().catch(() => null), check: async (p) => (await p.locator("[data-x2]").count()) >= 2 },
      ],
    },
    {
      id: "final",
      path: page(over, "finale"),
      title: "It's over: who won, and how did I do?",
      why: "Conor after the finale: Sam won; Conor came 5th.",
      optional: true,
      steps: [
        {
          you: "Look at the first screen",
          expect: "Final is the first tab; the header says Final · Sam won · you 5th of 6; the podium, Sam on top",
          do: async () => {},
          wait: 1500,
          check: async (p) => /^Final$/i.test((await p.locator('[data-league-tab-button="mine"]').innerText()).trim()) && /Final · Sam won/.test(await p.locator("[data-final-line]").innerText()) && /you 5th of 6/.test(await says(p)) && /Sam/i.test(await p.locator('[data-podium="1"]').innerText()),
        },
        {
          you: "Look at my season",
          expect: "5th of 6 · 13 pts, the finale dropped me from 4th, my best and worst nights",
          do: (p) => p.locator("[data-your-season]").scrollIntoViewIfNeeded(),
          check: async (p) => {
            const t = await p.locator("[data-your-season]").innerText();
            return /5th of 6/.test(t) && /13 pts/.test(t) && /dropped you to 5th/.test(t) && /Best night/.test(t);
          },
        },
        {
          you: "Read the season's best and my season picks",
          expect: "Sam's +14 the best night; a best call; Rob carried Sam; my Lewis pick out Ep 6",
          do: (p) => p.locator("[data-season-picks]").scrollIntoViewIfNeeded(),
          check: async (p) => /Best night/i.test(await p.locator("[data-season-best]").innerText()) && /Carried/i.test(await p.locator("[data-season-best]").innerText()) && /Lewis: out Ep 6/.test(await p.locator("[data-season-picks]").innerText()),
        },
        {
          you: "Tap Jordan on the podium",
          expect: "You and Jordan",
          do: (p) => p.locator('[data-podium="2"] button').first().click(),
          wait: 900,
          check: async (p) => (await sheets(p)) === 1 && /Jordan/.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "Final again", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await p.locator("[data-final-tab]").count()) === 1 },
      ],
    },
    {
      id: "final-behind",
      path: page(over, "finale"),
      title: "Two behind at the end: nothing spoils",
      why: "Morgan hasn't seen Ep 11 or the finale (sign in as Morgan).",
      optional: true,
      steps: [
        {
          you: "Look at the first screen",
          expect: "No Final, no podium, no result: the behind alert, My team first",
          do: async () => {},
          wait: 1500,
          check: async (p) => (await p.locator("[data-final-tab]").count()) === 0 && (await p.locator("[data-final-line]").count()) === 0 && (await p.locator("[data-behind-alert]").count()) === 1 && !/^Final$/i.test((await p.locator('[data-league-tab-button="mine"]').innerText()).trim()),
        },
      ],
    },
  ];
};
