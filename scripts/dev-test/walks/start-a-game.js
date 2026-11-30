// The Start a game journey's paths (docs/design-round/start-a-game-journey.md, "Paths a person takes"), walked on its mock:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/start-a-game/index.html --walk=scripts/dev-test/walks/start-a-game.js
// Each expectation is written before the step is played. When the design is built, these become walkthrough.js scenarios on the app
// (start-fantasy, start-pool-fast and start-tonight already walk today's Start a game).
const says = (p) => p.locator("#sheet").textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
const title = (p) => p.locator("#sheet h2").first().textContent().then((t) => (t ?? "").trim().toLowerCase());
const square = (p, name) => p.locator(".sq", { hasText: name }).first();
const inView = async (p, sel) => {
  const b = await p.locator(sel).first().boundingBox();
  return !!b && b.y >= 0 && b.y + b.height <= 844;
};

module.exports = [
  {
    id: "conor-main", frame: "m-now", title: "A fantasy league for the rest of the season, 5 each, 3 play", why: "Conor knows the game and wants its size and length set, then to see what he made.",
    steps: [
      { you: "Look for Fantasy league", expect: "In the first view, drawn with faces, its size on a slot", do: async () => {}, check: async (p) => inView(p, '.sq:has-text("Fantasy league")') && /5 each/.test(await square(p, "Fantasy league").textContent()) },
      { you: "Tap its 5 each slot", expect: "Its setup, Castaways each marked for a moment", do: (p) => square(p, "Fantasy league").locator('[data-slot="own"]').click(), check: async (p) => (await title(p)) === "fantasy league" && (await p.locator(".flash").count()) === 1 },
      { you: "Look for how long and Start", expect: "To the finale already set; START IT in view with the line over it", do: async () => {}, check: async (p) => (await p.locator('[data-set="to"].on').textContent()) === "To the finale" && (await inView(p, "[data-start]")) },
      { you: "Read the line over Start", expect: "My game: 5 castaways in turns, 3 play, Ep 6 to the finale", do: async () => {}, check: async (p) => /5 castaways in turns; 3 play each week/.test(await says(p)) && /Ep 6 to the finale/.test(await says(p)) },
      { you: "Tap START IT", expect: "Made, with an Undo", do: (p) => p.locator("[data-start]").click(), check: async (p) => /Made/.test(await p.locator("#toast").textContent()) },
      { you: "Tap Undo", expect: "Unmade; the setup as it was", do: (p) => p.locator("[data-undo]").click(), check: async (p) => (await p.locator("#toast .toast").count()) === 0 && (await title(p)) === "fantasy league" },
    ],
  },
  {
    id: "andrew-pool", frame: "m-now", title: "A survival pool, as fast as it goes", why: "Andrew drives by.",
    steps: [
      { you: "Look for Survival pool", expect: "In the first view", do: async () => {}, check: async (p) => inView(p, '.sq:has-text("Survival pool")') },
      { you: "Tap Survival pool", expect: "Its setup, startable as it is, Start in view", do: (p) => square(p, "Survival pool").click(), check: async (p) => (await title(p)) === "survival pool" && (await inView(p, "[data-start]")) },
      { you: "Tap START IT", expect: "Made (two taps from the menu)", do: (p) => p.locator("[data-start]").click(), check: async (p) => /Made/.test(await p.locator("#toast").textContent()) },
    ],
  },
  {
    id: "joanna-mistap", frame: "m-now", title: "A chip by mistake, Back, then tonight's sheet", why: "Joanna taps around; the episode's in ten minutes.",
    steps: [
      { you: "Tap Bets by mistake", expect: "The bets' squares; nothing chosen", do: (p) => p.locator('[data-chip="bets"]').click(), check: async (p) => /Betting pool/.test(await says(p)) },
      { you: "Tap Party, still looking", expect: "Party's squares", do: (p) => p.locator('[data-chip="party"]').click(), check: async (p) => /Secret traitors/.test(await says(p)) },
      { you: "Phone Back", expect: "For now again (one Back for however many chips), the sheet still open", do: (p) => p.goBack(), check: async (p) => (await p.locator('[data-chip="now"].on').count()) === 1 && /Start a game/i.test(await says(p)) },
      { you: "Tap Survival pool... no, The Tribal Forecast", expect: "Its setup for Ep 6", do: (p) => square(p, "Tribal Forecast").click(), check: async (p) => /Ep 6/.test(await says(p)) },
      { you: "Phone Back", expect: "The menu, For now", do: (p) => p.goBack(), check: async (p) => (await p.locator(".grid").count()) === 1 },
    ],
  },
  {
    id: "change-mind", frame: "m-now", title: "Change of mind between two games", why: "Conor sets Fantasy league to 4, looks at Outlast, comes back.",
    steps: [
      { you: "Tap Fantasy league", expect: "Its setup", do: (p) => square(p, "Fantasy league").click(), check: async (p) => (await title(p)) === "fantasy league" },
      { you: "Tap − on Castaways each", expect: "4; the line says 4", do: (p) => p.locator('[data-dec="each"]').click(), check: async (p) => /4 castaways/.test(await says(p)) },
      { you: "Tap ‹", expect: "The menu; the square says 4 each", do: (p) => p.locator("[data-back]").click(), check: async (p) => /4 each/.test(await square(p, "Fantasy league").textContent()) },
      { you: "Tap Outlast, then ‹", expect: "Outlast's setup, then the menu", do: async (p) => { await square(p, "Outlast").click(); await p.locator("[data-back]").click(); }, check: async (p) => (await p.locator(".grid").count()) === 1 },
      { you: "Tap Fantasy league again", expect: "4, as I left it", do: (p) => square(p, "Fantasy league").click(), check: async (p) => /4 castaways/.test(await says(p)) },
    ],
  },
  {
    id: "rules", frame: "s-fantasy", title: "The deeper rules, in place", why: "Conor wants head to head.",
    steps: [
      { you: "Tap More rules", expect: "The rules listed under it, each with its value", do: (p) => p.locator("[data-rules]").click(), check: async (p) => (await p.locator("[data-rule]").count()) === 7 },
      { you: "Tap How you win", expect: "Its choices open under it", do: (p) => p.locator('[data-rule="win"]').click(), check: async (p) => (await p.locator(".rule .body").count()) === 1 },
      { you: "Tap Bets", expect: "Bets open, How you win closed (one at a time)", do: (p) => p.locator('[data-rule="bets"]').click(), check: async (p) => (await p.locator(".rule .body").count()) === 1 && (await p.locator('[data-rule="bets"][aria-expanded="true"]').count()) === 1 },
      { you: "Phone Back", expect: "The menu (a rule isn't a step)", do: (p) => p.goBack(), check: async (p) => (await p.locator(".grid").count()) === 1 },
    ],
  },
  {
    id: "close-resume", frame: "m-now", title: "Close half-done, come back", why: "The episode starts; Joanna closes it and comes back after.",
    steps: [
      { you: "Tap Fantasy league, then ✕", expect: "Closed; the Games tab offers Pick up where you left off", do: async (p) => { await square(p, "Fantasy league").click(); await p.locator("[data-close]").click(); }, check: async (p) => /Pick up where you left off · Fantasy league/.test(await says(p)) },
      { you: "Tap it", expect: "The setup as I left it", do: (p) => p.locator("[data-reopen]").click(), check: async (p) => (await title(p)) === "fantasy league" },
    ],
  },
  {
    id: "too-late", frame: "s-late", title: "Ep 6 began while setting up", why: "Joanna's still choosing at 8:00.",
    steps: [
      { you: "Look at the setup", expect: "It says Ep 6 started and this starts with Ep 7; the line says Ep 7", do: async () => {}, check: async (p) => /Ep 6 started: this starts with Ep 7/.test(await says(p)) && /Ep 7 to the finale/.test(await says(p)) },
    ],
  },
  {
    id: "sport-pickem", frame: "sp-menu", title: "A pick'em on every Eagles game", why: "Conor follows the Eagles.",
    steps: [
      { you: "Look for a pick'em", expect: "First, drawn as PHI or their opponent", do: async () => {}, check: async (p) => inView(p, '.sq:has-text("Pick\'em")') },
      { you: "Tap it", expect: "Pick the winner, the rest of the season, together: Start in view", do: (p) => square(p, "Pick'em").click(), check: async (p) => /every Eagles game/.test(await says(p)) && (await inView(p, "[data-start]")) },
      { you: "Tap Next game", expect: "The line says Wk 13 v DAL", do: (p) => p.locator('[data-set="to"][data-v="next"]').click(), check: async (p) => /Wk 13 v DAL/.test(await says(p)) },
    ],
  },
];
