// The glance round's paths (docs/design-round/game-glance.md, "Paths a person takes"), walked on its mock:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/glance.js
// The mock draws glance-world.js's world (one game of every kind, 8 episodes, the engine's own GameViews), so these checks name
// that world's people and numbers (labels drawn in capitals read in capitals: innerText applies text-transform, so those checks ignore
// case). Each expectation was written before its step was played. When the design is built, these become
// walkthrough.js scenarios on the app, on the same world written to the local database (glance-world.js --live).
// Which paths walk the chosen design (docs/design-round/show-games-build.md): board, moves, card-edit, behind, watcher, league,
// league-pool, league-watch, league-stats, mistap (Tonight's board, the Games cards, the game page as a league page). The paths on page-* frames
// (landing, versus, cut) walk superseded page designs, kept as the record; their ideas (you and them, the cut line) live on in
// league-* and are the build's to walk there.
const says = (p) => p.locator("#app").innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const back = (p) => p.goBack();
const sheets = (p) => p.locator('[role="dialog"]').count();

module.exports = [
  {
    id: "board", frame: "tonight", title: "How did Ep 8 go, in all my games?", why: "Conor, the morning after Ep 8: one look at fourteen games.",
    steps: [
      { you: "Look at the board", expect: "Every game a row: where I'm ringed among everyone, my place, Ep 8's change", do: async () => {}, check: async (p) => (await p.locator(".brow").count()) >= 9 && (await p.locator(".brow").first().locator(".dot.you").count()) === 1 && /6th/.test(await p.locator(".brow").first().innerText()) },
      { you: "Look for what's due", expect: "Due games marked in yellow: Last One Standing's pick among them", do: async () => {}, check: async (p) => (await p.locator(".nm small.due").count()) >= 3 && /Pick who stays/.test(await says(p)) },
      { you: "Tap Last One Standing", expect: "It opens in place: who picked whom in Ep 8 (Jordan's streak ended), and the way into the game", do: (p) => p.locator('.brow[data-toggle="pool"]').click(), check: async (p) => (await p.locator(".bopen").count()) === 1 && /streak ended/.test(await p.locator(".bopen").innerText()) },
      { you: "Tap Open Last One Standing", expect: "Its league page, My pick first: my streak in the header, Ep 9's pick in place", do: (p) => p.locator('.bopen [data-open="pool"]').click(), check: async (p) => /#league-pool$/.test(p.url()) && /^My pick/.test(await p.locator(".ltabs .on").innerText()) && /best streak/i.test(await says(p)) && /Ep 9 · your pick/i.test(await says(p)) },
      { you: "Phone Back", expect: "Tonight, the row still open", do: back, check: async (p) => (await p.locator(".bopen").count()) === 1 },
      { you: "Phone Back", expect: "Tonight's board, every row shut", do: back, check: async (p) => (await p.locator(".bopen").count()) === 0 && (await p.locator(".brow").count()) >= 9 },
    ],
  },
  {
    id: "moves", frame: "tonight", title: "Everything due before Ep 9, from Tonight", why: "The strip is the door: do each move without visiting each game.",
    steps: [
      { you: "Tap the strip", expect: "A sheet: what's to do, then what's set", do: (p) => p.locator("[data-moves]").click(), check: async (p) => /To do/i.test(await sheetSays(p)) && /Set/i.test(await sheetSays(p)) },
      { you: "Tap Pick who stays", expect: "The pick sheet: the two I can still pick, the used ones greyed with when", do: (p) => p.locator('[role="dialog"] .mrow[data-sheet="pool"]').click(), check: async (p) => /Used Ep/.test(await sheetSays(p)) && /2 left this time round/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The list of moves again", do: back, check: async (p) => /To do/i.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "Tonight, nothing changed", do: back, check: async (p) => (await sheets(p)) === 0 && (await p.locator(".brow").count()) >= 9 },
    ],
  },
  {
    id: "card-edit", frame: "games", title: "Fix a lineup straight from the Games tab", why: "Three of his five went home: can he still start three?",
    steps: [
      { you: "Look at the first card", expect: "6th · 2 pts to catch Alex, everyone's face on the line", do: async () => {}, check: async (p) => /2 pts to catch Alex/.test(await p.locator(".gcard").first().innerText()) },
      { you: "Tap 2 of 3 starting", expect: "The lineup sheet over the Games tab: why only 2 can start, and where to replace the rest", do: (p) => p.locator('.gcard[data-open="lineup"] [data-sheet]').click(), check: async (p) => /only 2 of your 5 can start/.test(await sheetSays(p)) && /Waivers/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The Games tab, every card still there", do: back, check: async (p) => (await sheets(p)) === 0 && (await p.locator(".gcard").count()) === 14 },
    ],
  },
  {
    id: "behind", frame: "tonight-sam", title: "Two episodes behind: nothing spoils", why: "Sam watches late. The board must hold where he is.",
    steps: [
      { you: "Look at your games", expect: "A hold: Ep 7 and 8 are out, the standings as of Ep 6, a way to watch", do: async () => {}, check: async (p) => /Ep 7 and 8 are out/.test(await says(p)) && /after Ep 6/i.test(await says(p)) },
      { you: "Look for a move", expect: "My next move is Ep 7's, locking when I reveal it, not Ep 9's", do: async () => {}, check: async (p) => /Ep 7/i.test(await p.locator(".bhead").first().innerText()) },
    ],
  },
  {
    id: "watcher", frame: "games-watch", title: "On the couch, playing nothing", why: "Casey watches with the couch: who's winning, and could they join?",
    steps: [
      { you: "Look at the couch's games", expect: "Who leads each, everyone on the line, nobody marked as me", do: async () => {}, check: async (p) => /Riley leads/.test(await says(p)) && (await p.locator(".pt.you").count()) === 0 },
      { you: "Tap Weekly Start/Bench", expect: "Its page as the players see it, Join from Ep 9 where the move would be", do: (p) => p.locator('.gcard[data-open="lineup"] header').click(), check: async (p) => /Join from where you've watched/.test(await says(p)) && (await p.locator(".pt.you").count()) === 0 },
      { you: "Phone Back", expect: "The couch's games", do: back, check: async (p) => /The couch's games/i.test(await says(p)) },
    ],
  },
  {
    id: "versus", frame: "page-lineup", title: "Me beside Jordan", why: "Jordan had the night. What did Jordan start that I didn't?",
    steps: [
      { you: "Tap the Ep 8 pill", expect: "Everyone's starters and points, the night's best first, mine with why", do: (p) => p.locator('.lenses [data-tab="night"]').click(), check: async (p) => /Only Jordan started Maggie/.test(await says(p)) && /Voted out/.test(await says(p)) },
      { you: "Tap Jordan's row", expect: "You and Jordan: the gap, every episode side by side, Ep 8 starter against starter", do: (p) => p.locator('.boxrow[data-sheet="vs:jordan"]').click(), check: async (p) => /You and Jordan/.test(await sheetSays(p)) && /outscored you in 6 of 8/.test(await sheetSays(p)) && /Maggie/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The game's page as it was", do: back, check: async (p) => (await sheets(p)) === 0 && (await p.locator(".box").count()) === 1 },
    ],
  },
  {
    id: "landing", frame: "page-lineup", title: "Landing on a game", why: "Conor opens Weekly Start/Bench the morning after Ep 8: what's due, how last night went, where he stands.",
    steps: [
      { you: "Look at the first screen", expect: "Ep 9's move with its lock, Ep 8's result and the night's headline, then everyone with the gap to Alex", do: async () => {}, check: async (p) => /2 of 3 starting/.test(await says(p)) && /Jordan and Sam had the night/.test(await says(p)) && /2 pts to catch Alex/.test(await says(p)) && (await p.locator(".ladder .rung").count()) === 6 && (await p.locator(".lenses button").count()) === 3 },
      { you: "Tap The night", expect: "The same people, now their Ep 8 plays, the night's best first", do: (p) => p.locator('.moment [data-tab="night"]').click(), check: async (p) => /Only Jordan started Maggie/.test(await says(p)) && (await p.locator('.lenses button.on[data-tab="night"]').count()) === 1 },
      { you: "Tap Season", expect: "Everyone's last five episodes, the night's best bright", do: (p) => p.locator('.lenses [data-tab="season"]').click(), check: async (p) => (await p.locator(".sgrid .sc.best").count()) >= 5 },
      { you: "Tap All 19 moments and their points", expect: "Every moment and its points, grouped", do: (p) => p.locator('[data-sheet="scoring"]').click(), check: async (p) => /Won the Immunity challenge\s*\+4/.test(await sheetSays(p)) && /Voted out\s*−3/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The page, still on Season; the pills added no Back steps", do: back, check: async (p) => (await sheets(p)) === 0 && (await p.locator('.lenses button.on[data-tab="season"]').count()) === 1 },
    ],
  },
  {
    id: "league", frame: "league-lineup", title: "A league page, yours first", why: "Conor opens Weekly Start/Bench: his lineup for Ep 9 first, as ESPN's My Team, then everyone's.",
    steps: [
      { you: "Look at the first screen", expect: "My place and the gap up top, My team first: Ep 9's lineup (who starts, the empty spot), Ep 8 in a line", do: async () => {}, check: async (p) => /6th of 6/.test(await says(p)) && /Ep 9 · your lineup/.test(await says(p)) && /No one left to start/.test(await says(p)) && /Ep 8: −1 pts · 6th/.test(await says(p)) && (await p.locator('.ltabs button.on[data-tab="mine"]').count()) === 1 },
      { you: "Tap Ep 8's line", expect: "Scores: everyone's Ep 8, the night's stories", do: (p) => p.locator(".recap").click(), check: async (p) => /Only Jordan started Maggie/.test(await says(p)) && (await p.locator('.ltabs button.on[data-tab="scores"]').count()) === 1 },
      { you: "Tap Standings, then Jordan", expect: "Everyone ranked; Jordan opens you and Jordan side by side", do: async (p) => { await p.locator('.ltabs [data-tab="standings"]').click(); await p.waitForTimeout(150); await p.locator('.rung[data-sheet="vs:jordan"]').click(); }, check: async (p) => /You and Jordan/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "Standings, as they were", do: back, check: async (p) => (await sheets(p)) === 0 && (await p.locator('.ltabs button.on[data-tab="standings"]').count()) === 1 },
      { you: "Tap Rules", expect: "How it scores (every moment and its points), waivers, how it plays", do: (p) => p.locator('[data-sheet="rules"]').first().click(), check: async (p) => /Won the Immunity challenge\s*\+4/.test(await sheetSays(p)) },
    ],
  },
  {
    id: "league-pool", frame: "league-pool", title: "A pool, the pick first", why: "Joanna lands on the pool with her pick due.",
    steps: [
      { you: "Look at the first screen", expect: "My pick first with the yellow dot: the two I can still pick, right there", do: async () => {}, check: async (p) => (await p.locator(".ltabs .bdot").count()) === 1 && (await p.locator(".mine [data-choose]").count()) === 2 && (await p.locator(".lockin[disabled]").count()) === 1 },
      { you: "Tap Linnea", expect: "Linnea chosen; Pick Linnea lights up (Lock in is the strip's word)", do: (p) => p.locator('.mine [data-choose="Linnea"]').click(), check: async (p) => /^Pick Linnea$/.test((await p.locator(".lockin").innerText()).trim()) && !(await p.locator(".lockin").isDisabled()) },
    ],
  },
  {
    id: "league-watch", frame: "league-lineup-watch", title: "Watching a game I don't play", why: "On the couch, not playing: everything players see, and a way in.",
    steps: [
      { you: "Look at the first screen", expect: "Join first, with Join from where you've watched; who leads in the header; no gear (I don't run it)", do: async () => {}, check: async (p) => /^Join/.test(await p.locator(".ltabs .on").innerText()) && /Join from where you've watched/i.test(await says(p)) && /Riley leads/.test(await says(p)) && (await p.locator('[aria-label="Manage this game"]').count()) === 0 },
      { you: "Tap Standings", expect: "Still watching: the ladder and the season grid, nobody ringed, Conor by name", do: (p) => p.locator('.ltabs [data-tab="standings"]').click(), check: async (p) => /league-lineup-watch~standings$/.test(p.url()) && (await p.locator(".sgrid").count()) === 1 && (await p.locator(".rung.you").count()) === 0 && (await p.locator('[aria-label="Manage this game"]').count()) === 0 },
      { you: "Tap Join (the first tab)", expect: "Back on Join, still watching", do: (p) => p.locator('.ltabs [data-tab="mine"]').click(), check: async (p) => /Join from where you've watched/i.test(await says(p)) && !/your lineup/i.test(await says(p)) },
    ],
  },
  {
    id: "league-stats", frame: "league-pool", title: "Pick by the numbers", why: "Who's safest to keep? Look before choosing, then choose (the user, 2026-12-01: informative picks).",
    steps: [
      { you: "Tap Stats", expect: "The table on Had votes, fewest first, the two I can still pick on top with rings, the used ones dimmed with why", do: (p) => p.locator('.twoway [data-sub="stats"]').click(), check: async (p) => /fewest first/i.test(await says(p)) && (await p.locator(".st3 .ring").count()) === 2 && /Used Ep/.test(await says(p)) && (await p.locator(".st3 .r:not(.h)").first().locator(".ring").count()) === 1 },
      { you: "Tap Linnea's ring", expect: "Pick Linnea lights up", do: (p) => p.locator('.ring[data-choose="Linnea"]').click(), check: async (p) => /^Pick Linnea$/.test((await p.locator(".lockin").innerText()).trim()) },
      { you: "Tap Linnea's name", expect: "Her sheet: each episode, her numbers, Pick Linnea at its foot", do: (p) => p.locator('.st3 .who[data-cast^="show-participant-14"]').click(), check: async (p) => /Each episode/i.test(await sheetSays(p)) && /Their numbers/i.test(await sheetSays(p)) && /Pick Linnea/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The Stats side, where I was", do: back, check: async (p) => (await sheets(p)) === 0 && /fewest first/i.test(await says(p)) },
      { you: "Tap Castaways, then Idols", expect: "Everyone still in by idols, most first, said in words over the table", do: async (p) => { await p.locator('.ltabs [data-tab="castaways"]').click(); await p.locator(".chips2 button", { hasText: "Idols and advantages" }).click(); }, check: async (p) => /idol or advantage · most first/i.test(await says(p)) },
      { you: "Tap Devin Way", expect: "His sheet says what he holds, in plain words", do: (p) => p.locator('.st3 .who[data-cast^="show-participant-7"]').click(), check: async (p) => /Has an idol or advantage · found Ep 4/.test(await sheetSays(p)) },
    ],
  },
  {
    id: "cut", frame: "page-cut", title: "Am I safe from the cut?", why: "The Chopping Block: the lowest still in goes after Ep 10.",
    steps: [
      { you: "Look at the page", expect: "The cut line drawn in the list, me just above it: 0.5 points above the cut", do: async () => {}, check: async (p) => /0.5 points above the cut/.test(await says(p)) && (await p.locator(".cutline").count()) >= 1 },
    ],
  },
  {
    id: "mistap", frame: "tonight", title: "The wrong row, then the right one", why: "Joanna taps Couch Cup when she meant the lineup game.",
    steps: [
      { you: "Tap Couch Cup by mistake", expect: "Couch Cup's row opens in place; nothing changed, nothing to undo", do: (p) => p.locator('.brow[data-toggle="outlast"]').click(), check: async (p) => /COUCH CUP/i.test(await p.locator(".bopen").innerText()) },
      { you: "Tap Weekly Start/Bench", expect: "Couch Cup shuts, Weekly Start/Bench opens: the night's best, the call only one made, my miss", do: (p) => p.locator('.brow[data-toggle="lineup"]').click(), check: async (p) => (await p.locator(".bopen").count()) === 1 && /The night/i.test(await p.locator(".bopen").innerText()) && /Your miss/i.test(await p.locator(".bopen").innerText()) },
    ],
  },
];
