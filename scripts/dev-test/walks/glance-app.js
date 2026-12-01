// The glance round's chosen league-page paths (scripts/dev-test/walks/glance.js: league, league-pool, league-stats, and the cut), walked
// on the BUILT app (docs/design-round/show-games-build.md, slice 1, "The walk"), on glance-world.js's world written to the local database:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/glance-app.js --base=http://localhost:3022
//        --user=<the world's conor_ztgb… sign-in> --pass=zt-pass-12345 [--var=world:.ui-atlas/glance/world.json]
// Each expectation was written before its step was played. It reads the world's ids from the world file, so it names that world's
// people and numbers (Conor 6th of 6 in Weekly Start/Bench, 2 pts behind Alex; Linnea and Rob the two he can still pick in Last One
// Standing). Read only: nothing is saved (a pick is chosen, never saved). Labels drawn in capitals read in capitals (innerText applies
// text-transform), so those checks ignore case. The mock's league-watch path (a watcher's page) is slice 3's: a couch member who plays
// nothing can't open a game page yet. Someone behind (Sam) is its own scenario, signed in as Sam: --only=behind --user=<sam's sign-in>.
const fs = require("fs");
const path = require("path");

const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const sheets = (p) => p.locator('[role="dialog"]:visible').count();
const back = (p) => p.goBack();
const tabOn = (p, key) => p.locator(`[data-league-tab-button="${key}"][aria-selected="true"]`).count().then((n) => n === 1);
const tab = (p, key) => p.locator(`[data-league-tab-button="${key}"]`).click();

module.exports = (ctx) => {
  const w = JSON.parse(fs.readFileSync(path.resolve(ctx.vars.world ?? ".ui-atlas/glance/world.json"), "utf8"));
  const S = w.live.seasonId;
  const page = (id) => `/show/${S}/game/${w.live.leagues[id]}`;
  return [
    {
      id: "league",
      path: page("lineup"),
      title: "A league page, yours first",
      why: "Conor opens Weekly Start/Bench: his lineup for Ep 9 first, as ESPN's My Team, then everyone's.",
      steps: [
        {
          you: "Look at the first screen",
          expect: "My place and the gap up top, My team first: Ep 9's lineup (who starts, the empty spot), Ep 8 in a line",
          do: async () => {},
          check: async (p) => /6th of 6/.test(await says(p)) && /2 pts to catch Alex/.test(await says(p)) && /Ep 9 · your lineup/.test(await says(p)) && /No one left to start/.test(await says(p)) && /Ep 8: −1 pts · 6th/.test(await says(p)) && (await tabOn(p, "mine")),
        },
        {
          you: "Tap Ep 8's line",
          expect: "Scores: everyone's Ep 8, the night's stories (only Jordan started Maggie), my Ep 8 with why",
          do: (p) => p.locator("[data-recap]").click(),
          check: async (p) => /Only Jordan started Maggie/.test(await says(p)) && /Your miss/i.test(await says(p)) && (await tabOn(p, "scores")),
        },
        {
          you: "Tap Standings, then Jordan",
          expect: "Everyone ranked with the gaps; Jordan opens you and Jordan side by side",
          do: async (p) => {
            await tab(p, "standings");
            await p.waitForTimeout(300);
            await p.locator('[data-rung="Jordan"]').click();
          },
          check: async (p) => /You and Jordan/i.test(await sheetSays(p)) && /outscored/.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "Standings, as they were", do: back, check: async (p) => (await sheets(p)) === 0 && (await tabOn(p, "standings")) },
        {
          you: "Tap Rules",
          expect: "How it scores (every moment and its points, grouped), waivers, how it plays",
          do: (p) => p.locator("[data-game-rules]").click(),
          wait: 3500,
          check: async (p) => /How it scores/.test(await sheetSays(p)) && /Immunity/i.test(await sheetSays(p)) && /How this game plays/.test(await sheetSays(p)),
          full: true,
        },
        { you: "Phone Back", expect: "The page, Standings still on", do: back, check: async (p) => (await sheets(p)) === 0 && (await tabOn(p, "standings")) },
        {
          you: "Tap My team, then Edit lineup",
          expect: "The lineup sheet over the page: why only 2 can start, where to replace the rest, the presets, each one's spark",
          do: async (p) => {
            await tab(p, "mine");
            await p.waitForTimeout(300);
            await p.locator("[data-edit-lineup]").click();
          },
          wait: 900,
          check: async (p) => /only 2 of your 5 can start/i.test(await sheetSays(p)) && /Waivers/.test(await sheetSays(p)) && /Best lately/.test(await sheetSays(p)) && (await p.locator('[role="dialog"] [data-spark]').count()) >= 2,
        },
        { you: "Phone Back", expect: "My team again, nothing changed", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await tabOn(p, "mine")) },
      ],
    },
    {
      id: "league-pool",
      path: page("pool"),
      title: "A pool, the pick first",
      why: "Conor lands on the pool with his pick due.",
      steps: [
        {
          you: "Look at the first screen",
          expect: "My pick first with the yellow dot: the two I can still pick, right there, and a button that says what to choose",
          do: async () => {},
          check: async (p) => (await p.locator("[data-tab-due]").count()) === 1 && (await p.locator('[data-mine-panel="pick"] [data-pick]').count()) === 2 && /Choose who stays/.test(await p.locator("[data-pick-save]").innerText()),
        },
        {
          you: "Tap Linnea",
          expect: "Linnea chosen; Pick Linnea lights up (Lock in is the strip's word)",
          do: (p) => p.locator('[data-mine-panel="pick"] [data-pick]', { hasText: "Linnea" }).click(),
          check: async (p) => /^Pick Linnea$/.test((await p.locator("[data-pick-save]").innerText()).trim()) && !(await p.locator("[data-pick-save]").isDisabled()),
        },
        {
          you: "Tap Picks",
          expect: "Who picked whom in Ep 8: Jordan's streak ended, Aaliyah went home",
          do: (p) => tab(p, "picks"),
          check: async (p) => /streak ended/.test(await says(p)) && /Aaliyah/.test(await says(p)),
        },
      ],
    },
    {
      id: "league-stats",
      path: page("pool"),
      title: "Pick by the numbers",
      why: "Who's safest to keep? Look before choosing, then choose (the user, 2026-12-01: informative picks).",
      steps: [
        {
          you: "Tap Stats",
          expect: "The table on Had votes, fewest first, the two I can still pick on top with rings, the used ones dimmed with why",
          do: (p) => p.locator('[data-mine-panel="pick"] [data-two-way="stats"]').click(),
          wait: 1500,
          check: async (p) => /fewest first/i.test(await says(p)) && (await p.locator("[data-ring]").count()) === 2 && /Used Ep/.test(await says(p)) && (await p.locator("[data-stat-row]").first().locator("[data-ring]").count()) === 1,
        },
        { you: "Tap Linnea's ring", expect: "Pick Linnea lights up", do: (p) => p.locator('[data-ring="Linnea"]').click(), check: async (p) => /^Pick Linnea$/.test((await p.locator("[data-pick-save]").innerText()).trim()) },
        {
          you: "Tap Linnea's name",
          expect: "Her sheet: each episode, her number, Pick Linnea at its foot (already picked: Back)",
          do: (p) => p.locator('[data-stat-row="Linnea Capobianco"] [data-cast-open]').click(),
          wait: 900,
          check: async (p) => /Linnea/i.test(await sheetSays(p)) && /Their number|Had votes/i.test(await sheetSays(p)) && (/Pick Linnea/i.test(await sheetSays(p)) || /Picked/i.test(await sheetSays(p))),
        },
        { you: "Phone Back", expect: "The Stats side, where I was", do: back, wait: 700, check: async (p) => (await sheets(p)) === 0 && /fewest first/i.test(await says(p)) },
        {
          you: "Tap Castaways, then Idols and advantages",
          expect: "Everyone still in by idols, most first, said in words over the table",
          do: async (p) => {
            await tab(p, "castaways");
            await p.waitForTimeout(1500);
            await p.locator("[data-stat-chip]", { hasText: "Idols and advantages" }).click();
          },
          check: async (p) => /idol|advantage/i.test(await p.locator("[data-stat-caption]").innerText()) && /most first/.test(await p.locator("[data-stat-caption]").innerText()),
        },
        {
          you: "Tap When, then Last 3",
          expect: "The span narrows to the last 3 episodes, the button filled and saying so, with a way back",
          do: async (p) => {
            await p.locator("[data-span-button]").click();
            await p.locator('[data-span-preset="Last 3"]').click();
          },
          wait: 1500,
          check: async (p) => /Last 3 · Ep 6–8/.test(await p.locator("[data-span-button]").innerText()) && (await p.locator("[data-span-reset]").count()) === 1,
        },
        {
          you: "Tap Devin Way",
          expect: "His sheet, today's castaway sheet, from the table",
          do: (p) => p.locator('[data-stat-row="Devin Way"] [data-cast-open]').first().click(),
          wait: 1200,
          check: async (p) => /Devin/.test(await sheetSays(p)),
        },
      ],
    },
    {
      id: "league-cut",
      path: page("cut"),
      title: "Am I safe from the cut?",
      why: "The Chopping Block: the lowest still in goes after Ep 10.",
      steps: [
        { you: "Look at the header", expect: "0.5 pts above the line", do: async () => {}, check: async (p) => /0\.5 pts above the line/.test(await says(p)) },
        {
          you: "Tap Standings",
          expect: "The cut line drawn in the ladder, me just above it; those already cut below",
          do: (p) => tab(p, "standings"),
          check: async (p) => (await p.locator("[data-ladder-line]").count()) >= 1 && /the lowest goes/i.test(await says(p)),
          full: true,
        },
      ],
    },
    {
      id: "behind",
      path: page("lineup"),
      title: "Two episodes behind: nothing spoils",
      why: "Sam watches late (sign in as Sam). The page must hold where he is.",
      optional: true,
      steps: [
        {
          you: "Look at the first screen",
          expect: "Ep 7 and 8 are out, the game held at Ep 6, today's reveal as the button; my move is Ep 7's",
          do: async () => {},
          check: async (p) => /Ep 7 and 8 are out/.test(await says(p)) && /holds at Ep 6/.test(await says(p)) && (await p.locator("[data-week-reveal]").count()) === 1 && /Ep 7 · your lineup/.test(await says(p)),
        },
      ],
    },
  ];
};
