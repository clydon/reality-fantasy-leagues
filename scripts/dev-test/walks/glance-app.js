// The glance round's chosen league-page paths (scripts/dev-test/walks/glance.js: league, league-pool, league-stats, and the cut), walked
// on the BUILT app (docs/design-round/show-games-build.md, slice 1, "The walk"), on glance-world.js's world written to the local database:
//   node scripts/dev-test/glance-world.js --out=.ui-atlas/glance/world.json --episodes=8 --dress=real --live
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/glance-app.js --base=http://localhost:3022
//        --user=<the world's conor_ztgb… sign-in> --pass=zt-pass-12345 [--var=world:.ui-atlas/glance/world.json]
// Each expectation was written before its step was played. It reads the world's ids from the world file, so it names that world's
// people and numbers (Conor 6th of 6 in Weekly Start/Bench, 2 pts behind Alex; Linnea and Rob the two he can still pick in Last One
// Standing). Read only: nothing is saved (a pick is chosen, never saved). Labels drawn in capitals read in capitals (innerText applies
// text-transform), so those checks ignore case. Someone behind (Sam) is its own scenario, signed in as Sam: --only=behind
// --user=<sam's sign-in>. A watcher (slice 3: a couch member who plays nothing, added by `glance-world.js watcher --world=<file> Casey:8`)
// is watch-board and watch-games, signed in as Casey. The nudge (slice 3, BACKLOG 321) writes: it sends Jordan a real nudge on the zt
// world, so it's only run when named (--only=nudge, as Conor), after `node scripts/dev-test/nudge-reset.js --world=<file>`.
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
          check: async (p) => /6th of 6/.test(await says(p)) && /2 pts to catch Alex/.test(await says(p)) && /Ep 9 · your lineup/.test(await says(p)) && /No one left to start/.test(await says(p)) && /Ep 8: −1 pt · 6th/.test(await says(p)) && (await tabOn(p, "mine")),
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
          check: async (p) => /Your lineup for Ep 9/i.test(await sheetSays(p)) && /only 2 of your 5 can start/i.test(await sheetSays(p)) && /Waivers/.test(await sheetSays(p)) && /Best lately/.test(await sheetSays(p)) && (await p.locator('[role="dialog"] [data-spark]').count()) >= 2,
        },
        { you: "Phone Back", expect: "My team again, nothing changed", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await tabOn(p, "mine")) },
      ],
    },
    {
      id: "league-outlast",
      path: `${page("outlast")}?tab=standings`,
      title: "Whose castaways are still standing?",
      why: "Couch Cup, an Outlast (docs/design-round/outlast-page.md): Conor wants everyone's teams, in or out, and what the last boot did.",
      steps: [
        { you: "Look at Standings", expect: "Ep 8's boot first and whose team it hit; then six rows, each a team of faces with names, the gone ones marked with their episode, and how many are still in", do: async () => {}, wait: 1500, check: async (p) => /Ep 8: \w+ went home, off your team/.test(await p.locator("[data-outlast-night]").innerText()) && (await p.locator("[data-outlast-row]").count()) === 6 && (await p.locator('[data-outlast-row="you"] [data-outlast-face="out"]').count()) === 2 && /1 still in · \+1 each time someone goes home/.test(await p.locator('[data-outlast-row="you"]').innerText()) && (await p.locator('[data-outlast-face]').count()) === 18 },
        { you: "Tap Scores", expect: "Ep 8: who went home and whose team; everyone's night as +N with who's still in, never No lineup", do: (p) => tab(p, "scores"), wait: 1200, check: async (p) => (await p.locator("[data-outlast-boot]").count()) === 1 && (await p.locator("[data-outlast-night-row]").count()) === 6 && !/No lineup/.test(await says(p)) },
        { you: "Tap My team", expect: "My castaways, and the race in a line: 1 still in, +1 a boot, against Alex's 3; Ep 8 in a line with +1 pt", do: (p) => tab(p, "mine"), wait: 800, check: async (p) => /1 still in · \+1 each time someone goes home · Alex: 3 still in/.test(await p.locator("[data-outlast-rate]").innerText()) && /Ep 8: \+1 pt/.test(await says(p)) },
      ],
    },
    {
      id: "league-objectives",
      path: page("objectives"),
      title: "What's on Ep 9's card?",
      why: "Objectives (docs/design-round/objectives-page.md): picks score only on the episode's card of objectives.",
      steps: [
        { you: "Look at My picks", expect: "Ep 9's card first, five objectives with their worth; the pick ranked by this card", do: async () => {}, wait: 1500, check: async (p) => (await p.locator('[data-card-strip="next"] [data-card-moment]').count()) === 5 && /This card/.test(await says(p)) && !/They score what they do/.test(await says(p)) },
        { you: "Tap Scores", expect: "Ep 8's card, each objective happened or not and by whom, above everyone's picks", do: (p) => tab(p, "scores"), wait: 1200, check: async (p) => (await p.locator('[data-card-strip="played"] [data-card-moment]').count()) === 5 && (await p.locator('[data-card-strip="played"] [data-ticked="yes"]').count()) >= 1 },
      ],
    },
    {
      id: "league-week",
      path: `${page("week")}?tab=scores`,
      title: "Who won Ep 8?",
      why: "Win the Week: whoever scores most on the episode's card wins it.",
      steps: [{ you: "Look at Scores", expect: "Ep 8's card, then who won Ep 8", do: async () => {}, wait: 1500, check: async (p) => (await p.locator('[data-card-strip="played"]').count()) === 1 && /Won Ep 8/i.test(await says(p)) }],
    },
    {
      id: "league-bingo",
      path: `${page("card")}?tab=scores`,
      title: "How did the cards go?",
      why: "Bingo Lines (docs/design-round/bingo-page.md): an episode's Scores is everyone's lines and my card.",
      steps: [
        { you: "Look at Scores", expect: "The night's headline, my card's nine squares with my lines, everyone else a row with their lines, by their names; never Nothing this episode", do: async () => {}, wait: 2500, check: async (p) => (await p.locator('[data-bingo-night="seen"] [data-bingo-card] > *').count()) === 9 && (await p.locator("[data-bingo-person]").count()) >= 4 && !/Nothing this episode|_ztgb/.test(await says(p)) },
        { you: "Tap the episode before, five times", expect: "Ep 3: who got a line first (whoever the world has), and lines on the rows", do: async (p) => { for (let i = 0; i < 5; i++) { await p.locator("[data-ep-prev]").first().click(); await p.waitForTimeout(700); } }, wait: 1200, check: async (p) => /got a line first/.test(await p.locator("[data-bingo-first]").innerText()) },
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
          check: async (p) => /fewest first/i.test(await says(p)) && (await p.locator("[data-ring]").count()) === 2 && /Used Ep/.test(await says(p)) && (await p.locator("[data-table-person]").first().locator("[data-ring]").count()) === 1,
        },
        { you: "Tap Linnea's ring", expect: "Pick Linnea lights up", do: (p) => p.locator('[data-ring="Linnea"]').click(), check: async (p) => /^Pick Linnea$/.test((await p.locator("[data-pick-save]").innerText()).trim()) },
        {
          you: "Tap Linnea's name",
          expect: "Her sheet: each episode, her number, Pick Linnea at its foot (already picked: Back)",
          do: (p) => p.locator('[data-table-person="Linnea Capobianco"] [data-cast-open]').click(),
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
          do: (p) => p.locator('[data-table-person="Devin Way"] [data-cast-open]').first().click(),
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
        { you: "Look at the header", expect: "0.5 points above the cut", do: async () => {}, check: async (p) => /0.5 points above the cut/.test(await says(p)) },
        {
          you: "Tap Standings",
          expect: "The cut line drawn in the ladder, me just above it; those already cut below",
          do: (p) => tab(p, "standings"),
          check: async (p) => (await p.locator("[data-ladder-line]").count()) >= 1 && /the lowest goes/i.test(await says(p)),
          full: true,
        },
      ],
    },
    // ---- slice 2: every move as a sheet; the Games tab's one card a game (Tonight A 2.0's part 3: the board was on Tonight) ----
    {
      id: "board",
      path: `/show/${S}/games`,
      title: "How did Ep 8 go, in all my games?",
      why: "Conor, the morning after Ep 8: one look at fourteen games.",
      steps: [
        {
          you: "Look at your games",
          expect: "Every game a card: my place, my total and one gap, my team by name, Ep 8 in a line; four or five and every due one, the rest folded",
          do: async () => {},
          wait: 800,
          check: async (p) => (await p.locator("[data-game-card]").count()) >= 4 && (await p.locator("[data-games-fold]").count()) === 1 && /6th/.test(await p.locator("[data-game-card]").first().innerText()) && /behind Alex/.test(await p.locator("[data-game-card]").first().innerText()),
        },
        {
          you: "Look for what's due",
          expect: "Due games say so in the ink with a filled button, never yellow: Last One Standing's Pick who stays among them",
          do: async () => {},
          check: async (p) => (await p.locator('[data-card-move="due"]').count()) >= 3 && (await p.locator("[data-game-card] .bg-chyron").count()) === 0 && /Pick who stays/.test(await p.locator(`[data-game-card="${w.live.leagues.pool}"]`).innerText()),
        },
        {
          you: "Tap Last One Standing",
          expect: "It opens in place: everyone's run, who picked whom in Ep 8, and the way into the game",
          do: (p) => p.locator(`[data-glance-row="${w.live.leagues.pool}"] [data-board-toggle]`).click(),
          wait: 900,
          check: async (p) => (await p.locator('[data-board-open="open"]').count()) === 1 && /in a row|lives/i.test(await p.locator('[data-board-open="open"]').innerText()) && /stayed|went home/i.test(await p.locator('[data-board-open="open"]').innerText()),
        },
        {
          you: "Tap Open Last One Standing",
          expect: "Its league page, My pick first: my streak in the header, Ep 9's pick in place",
          do: (p) => p.locator(`[data-board-open-game="${w.live.leagues.pool}"]`).click(),
          wait: 2500,
          check: async (p) => p.url().includes(w.live.leagues.pool) && (await tabOn(p, "mine")) && /best streak/i.test(await says(p)) && /Pick who stays in Ep 9/.test(await says(p)),
        },
        { you: "Phone Back", expect: "Your games again", do: back, wait: 1500, check: async (p) => (await p.locator("[data-glance-row]").count()) >= 4 },
      ],
    },
    {
      id: "moves",
      path: `/show/${S}`,
      title: "Everything due before Ep 9, from Tonight",
      why: "The strip is the door: do each move without visiting each game.",
      steps: [
        {
          you: "Tap the strip",
          expect: "A sheet: what's to do, then what's set",
          do: (p) => p.locator("[data-strip] button").first().click(),
          wait: 900,
          check: async (p) => /To do/i.test(await sheetSays(p)) && /\bSet\b/.test(await sheetSays(p)) && /Before Ep 9/i.test(await sheetSays(p)),
        },
        {
          you: "Tap Pick who stays",
          expect: "The pick in a sheet of its own over the list (Your pick for Ep 9 · Last One Standing): who I can pick, the used ones greyed with when; no other game's tab",
          do: (p) => p.locator("[data-moves-row]", { hasText: "Pick who stays" }).click(),
          wait: 1500,
          check: async (p) => {
            const t = await sheetSays(p);
            return /Your pick for Ep 9/i.test(t) && /Last One Standing/.test(t) && /Used Ep/.test(t) && !/Weekly Start\/Bench|Two Picks/.test(t);
          },
        },
        { you: "Phone Back", expect: "The list of moves again", do: back, wait: 900, check: async (p) => /To do/i.test(await sheetSays(p)) && (await p.locator("[data-moves-list]").count()) === 1 },
        { you: "Phone Back", expect: "Tonight, nothing changed", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 },
      ],
    },
    {
      id: "card-edit",
      path: `/show/${S}/games`,
      title: "Fix a lineup straight from the Games tab",
      why: "Three of his five went home: can he still start three?",
      steps: [
        {
          you: "Look at the first card",
          expect: "6th, my total and how far behind whom, my team by name",
          do: async () => {},
          check: async (p) => /points · [\d.]+ behind /.test(await p.locator("[data-game-card]").first().innerText()),
        },
        {
          you: "Tap 2 of 3 starting",
          expect: "Its lineup in a sheet of its own over the Games tab (Your lineup for Ep 9): why only 2 can start, and where to replace the rest",
          do: (p) => p.locator(`[data-game-card="${w.live.leagues.lineup}"] [data-card-move]`).click(),
          wait: 1200,
          check: async (p) => {
            const t = await sheetSays(p);
            return /only \d of your 5 can start/i.test(t) && /Waivers/.test(t);
          },
        },
        { you: "Phone Back", expect: "The Games tab, every card still there (the rest folded, as the list holds its height)", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await p.locator("[data-game-card]").count()) >= 4 },
      ],
    },
    {
      id: "mistap",
      path: `/show/${S}/games`,
      title: "The wrong row, then the right one",
      why: "A tap on Couch Cup meant for the lineup game.",
      steps: [
        {
          you: "Tap Couch Cup by mistake",
          expect: "Couch Cup's row opens in place; nothing changed, nothing to undo",
          do: async (p) => {
            if (await p.locator("[data-games-fold]").count()) await p.locator("[data-games-fold]").click();
            await p.locator(`[data-glance-row="${w.live.leagues.outlast}"] [data-board-toggle]`).click();
          },
          wait: 700,
          check: async (p) => (await p.locator(`[data-glance-row="${w.live.leagues.outlast}"][data-board-open="open"]`).count()) === 1,
        },
        {
          you: "Tap Weekly Start/Bench",
          expect: "Weekly Start/Bench opens too (each card its own): the standings, everyone's plays on their own rows, why mine scored",
          do: (p) => p.locator(`[data-glance-row="${w.live.leagues.lineup}"] [data-board-toggle]`).click(),
          wait: 700,
          check: async (p) => (await p.locator('[data-board-open="open"]').count()) === 2 && /Standings/i.test(await p.locator(`[data-glance-row="${w.live.leagues.lineup}"]`).innerText()) && (await p.locator(`[data-glance-row="${w.live.leagues.lineup}"] [data-row-why]`).count()) > 0,
        },
      ],
    },
    {
      id: "nudge",
      path: `${page("pool")}?tab=standings`,
      title: "A friend who hasn't picked: one tap",
      why: "Conor, the day before Ep 9 locks: Jordan and Alex haven't picked. Sam is behind (catching up comes first for him).",
      optional: true,
      steps: [
        {
          you: "Look at the standings",
          expect: "A Nudge on Jordan's and Alex's rows; none on Sam's (behind), Morgan's, or mine",
          do: async () => {},
          wait: 1500,
          check: async (p) =>
            (await p.locator('[data-nudge="Jordan"]').count()) === 1 && (await p.locator('[data-nudge="Alex"]').count()) === 1 && (await p.locator('[data-nudge="Sam"]').count()) === 0 && (await p.locator('[data-rung="you"] [data-nudge]').count()) === 0,
        },
        {
          you: "Tap Nudge on Jordan's row",
          expect: "It says Nudged and can't be tapped again; a note says only Jordan sees it",
          do: (p) => p.locator('[data-nudge="Jordan"]').click(),
          wait: 1200,
          check: async (p) => /Nudged/.test(await p.locator('[data-nudge="Jordan"]').innerText()) && (await p.locator('[data-nudge="Jordan"]').isDisabled()) && /only Jordan sees it/.test(await says(p)),
        },
        {
          you: "Tap Jordan's name (not the chip)",
          expect: "You and Jordan opens, as any row does",
          do: (p) => p.locator('[data-rung="Jordan"] b', { hasText: "Jordan" }).first().click({ force: true }),
          wait: 900,
          check: async (p) => (await sheets(p)) === 1 && /Jordan/.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "The standings, Jordan still Nudged", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && /Nudged/.test(await p.locator('[data-nudge="Jordan"]').innerText()) },
      ],
    },
    {
      id: "watch-board",
      path: `/show/${S}/games`,
      title: "Watching: the couch's games",
      why: "Casey is on the couch and plays nothing (sign in as Casey): who's winning, and a way to look closer.",
      optional: true,
      steps: [
        {
          you: "Look at the couch's games",
          expect: "The couch's games, a card each: Riley leads Weekly Start/Bench, everyone at their total, Ep 8's best; nobody is me",
          do: (p) => p.locator("[data-games-couch]").scrollIntoViewIfNeeded(),
          wait: 800,
          check: async (p) => {
            const t = await p.locator("[data-couch-games]").innerText();
            return /\w+ leads/.test(t) && /Ep 8 best/.test(t) && (await p.locator('[data-game-card] [data-person-tile="you"]').count()) === 0;
          },
        },
        {
          you: "Tap Weekly Start/Bench",
          expect: "It opens in place: the standings, everyone's lineup that night (Jordan and Sam +2), and the way into the game",
          do: (p) => p.locator(`[data-glance-row="${w.live.leagues.lineup}"] [data-board-toggle]`).click(),
          wait: 900,
          check: async (p) => /Standings/i.test(await p.locator(`[data-glance-row="${w.live.leagues.lineup}"]`).innerText()) && (await p.locator("[data-board-open-game]").count()) === 1,
        },
        {
          you: "Tap Open Weekly Start/Bench",
          expect: "Its page as the players see it, Join first: Riley leads by 1 pt, nobody ringed",
          do: (p) => p.locator("[data-board-open-game]").click(),
          wait: 3500,
          check: async (p) => /\w+ leads/.test(await says(p)) && (await tabOn(p, "mine")) && /^Join$/i.test((await p.locator('[data-league-tab-button="mine"]').innerText()).trim()) && (await p.locator("[data-game-manage]").count()) === 0,
        },
        { you: "Phone Back", expect: "The couch's games again", do: back, wait: 1200, check: async (p) => (await p.locator("[data-couch-games]").count()) === 1 },
      ],
    },
    {
      id: "watch-games",
      path: `/show/${S}/games`,
      title: "Watching: look, then maybe join",
      why: "Casey plays nothing yet: the Games tab is the couch's games, each a card with a way in.",
      optional: true,
      steps: [
        {
          you: "Look at the couch's games",
          expect: "The couch's games, each a card: Riley leads by 1 pt, Ep 8's best, Join from Ep 9",
          do: (p) => p.locator("[data-games-couch]").scrollIntoViewIfNeeded(),
          wait: 800,
          check: async (p) => {
            const t = await p.locator(`[data-game-card="${w.live.leagues.lineup}"]`).innerText();
            return /\w+ leads/.test(t) && /Ep 8 best/.test(t) && /Join from Ep 9/.test(t);
          },
        },
        {
          you: "Tap the Weekly Start/Bench card",
          expect: "Its page, Join first: join from where you've watched, in the game's own words",
          do: (p) => p.locator(`[data-card-open="${w.live.leagues.lineup}"]`).click(),
          wait: 3500,
          check: async (p) => /Join from where you.ve watched/.test(await says(p)) && (await p.locator("[data-join-tab] [data-join-button]").count()) === 1,
        },
        {
          you: "Tap Standings",
          expect: "Everyone ranked as the players see it; nobody is me",
          do: (p) => tab(p, "standings"),
          wait: 900,
          check: async (p) => (await p.locator("[data-rung]").count()) >= 6 && (await p.locator('[data-rung="you"]').count()) === 0,
        },
        {
          you: "Tap Join, then Join",
          expect: "Today's join sheet opens (where I'd start, my team); nothing's joined until I finish it",
          do: async (p) => {
            await tab(p, "mine");
            await p.waitForTimeout(400);
            await p.locator("[data-join-tab] [data-join-button]").click();
          },
          wait: 1500,
          check: async (p) => (await sheets(p)) === 1 && /Join/i.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "The page, still watching: Join first", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await p.locator("[data-join-tab]").count()) === 1 },
      ],
    },
    {
      id: "behind-board",
      path: `/show/${S}/games`,
      title: "Two behind: your games hold",
      why: "Sam watches late (sign in as Sam): their games must hold at Ep 6.",
      optional: true,
      steps: [
        {
          you: "Look at your games",
          expect: "Your games, at Ep 6; every card's episode is Ep 6",
          do: async () => {},
          wait: 800,
          check: async (p) => /at Ep 6/.test(await says(p)) && /Ep 6: /.test(await p.locator("[data-game-card]").first().innerText()) && !/Ep [78]: /.test(await p.locator("[data-games-season]").innerText()),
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
          expect: "2 to watch, the game held at Ep 6, Watch Episode 7 with I've seen it beside it; my move is Ep 7's",
          do: async () => {},
          check: async (p) => /2 to watch/i.test(await says(p)) && !/Ep [78]: /.test(await says(p)) && (await p.locator('[data-watch-next="7"]').count()) === 1 && (await p.locator("[data-week-reveal]").count()) === 1 && /Ep 7 · your lineup/.test(await says(p)),
        },
      ],
    },
  ];
};
