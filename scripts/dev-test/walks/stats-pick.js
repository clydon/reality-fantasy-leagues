// The stats-pick journey's paths (docs/design-round/stats-pick-journey.md §8), walked on its mock with walk-mock.js:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/stats-pick/index.html --walk=scripts/dev-test/walks/stats-pick.js
// Each expectation is written before the step is played. When the design is built, these become walkthrough.js scenarios on the app.
const COLEMAN = "4702555";
const foot = (p) => p.locator(".sfoot .who b").textContent().then((t) => (t ?? "").trim());
const pressed = (p) => p.locator('[data-act="ring"][aria-pressed="true"], [data-act="tring"][aria-pressed="true"]');
const ringOf = (p, name) => p.locator(".prow", { hasText: name }).locator('[data-act="ring"]');
const says = (p) => p.locator("#app").textContent().then((t) => (t ?? "").replace(/\s+/g, " "));
const sortedBy = (p) => p.locator('.thead button[aria-sort="descending"], .thead button[aria-sort="ascending"]').first().textContent().then((t) => (t ?? "").trim());
const sortDir = (p) => p.locator('.thead button[aria-sort="descending"], .thead button[aria-sort="ascending"]').first().getAttribute("aria-sort");

module.exports = [
  {
    id: "main", frame: "s-pick", title: "Halftime: pick by the number, one look", why: "Andrew doesn't follow the Steelers; the number decides.",
    steps: [
      { you: "Look at Your pick", expect: "Players sorted by touchdowns a game, the leader first with the longest bar", do: async () => {}, check: async (p) => /Jonah Coleman/.test(await p.locator(".prow").first().textContent()) && (await p.locator(".prow").first().locator(".lenbar.top").count()) === 1 },
      { you: "Tap Coleman's ring", expect: "It fills; the foot says Coleman; Lock in lights", do: (p) => ringOf(p, "Jonah Coleman").click(), check: async (p) => (await foot(p)) === "Coleman" && !(await p.locator('[data-act="lock"]').isDisabled()) },
    ],
  },
  {
    id: "mis-tap", frame: "s-pick", title: "A ring tapped by mistake", why: "Scrolling, the thumb lands on a ring.",
    steps: [
      { you: "Tap the third row's ring", expect: "Picked", do: (p) => p.locator(".prow").nth(2).locator(".ring").click(), check: async (p) => (await pressed(p).count()) === 1 },
      { you: "Tap the same ring again", expect: "Empty again; the foot says 0 of 1 picked", do: (p) => p.locator(".prow").nth(2).locator(".ring").click(), check: async (p) => (await pressed(p).count()) === 0 && /0 of 1/i.test(await foot(p)) },
    ],
  },
  {
    id: "change-mind", frame: "s-pick", title: "Change of mind", why: "Coleman, then Freiermuth instead.",
    steps: [
      { you: "Tap Coleman's ring", expect: "Coleman picked", do: (p) => ringOf(p, "Jonah Coleman").click(), check: async (p) => (await foot(p)) === "Coleman" },
      { you: "Tap Freiermuth's ring", expect: "The pick moves: Freiermuth's ring full, Coleman's empty; it says Coleman was, with Undo", do: (p) => ringOf(p, "Pat Freiermuth").click(), check: async (p) => (await pressed(p).count()) === 1 && (await foot(p)) === "Freiermuth" && /was Coleman/.test(await p.locator(".toast").textContent().catch(() => "")) },
      { you: "Tap Undo", expect: "Coleman again", do: (p) => p.locator('[data-act="undo"]').click(), check: async (p) => (await foot(p)) === "Coleman" },
    ],
  },
  {
    id: "look-first", frame: "s-pick", title: "Look at someone without picking them", why: "Tap the name to see his games; phone Back.",
    steps: [
      { you: "Tap Coleman's name", expect: "His page: the last 5 games, his season; Pick him at the foot; nothing picked yet", do: (p) => p.locator(`.nm[data-id="${COLEMAN}"]`).click(), check: async (p) => /Last 5 games/i.test(await says(p)) && /Pick him/i.test(await says(p)) },
      { you: "Phone Back", expect: "Your pick as it was: nothing picked", do: (p) => p.goBack(), check: async (p) => (await p.locator(".prow").count()) > 0 && (await pressed(p).count()) === 0 },
      { you: "Tap Coleman's name again, then Pick him", expect: "Back on the list, his ring full, a toast with Undo", do: async (p) => { await p.locator(`.nm[data-id="${COLEMAN}"]`).click(); await p.waitForTimeout(200); await p.locator('[data-act="pickhim"]').click(); }, check: async (p) => (await foot(p)) === "Coleman" && (await p.locator(".toast").count()) === 1 },
      { you: "Tap Undo", expect: "Nothing picked", do: (p) => p.locator('[data-act="undo"]').click(), check: async (p) => (await pressed(p).count()) === 0 },
    ],
  },
  {
    id: "peek-stats", frame: "s-picked", title: "Peek at the stats and come back", why: "Coleman's picked; Conor wants to check rushing before locking.",
    steps: [
      { you: "Tap Stats", expect: "The table on touchdowns a game; Coleman's ring full there too", do: (p) => p.locator('[data-act="ps"][data-v="1"]').click(), check: async (p) => /TD\/G/.test(await sortedBy(p)) && (await p.locator(`[data-act="ring"][data-id="${COLEMAN}"][aria-pressed="true"]`).count()) === 1 },
      { you: "Tap Rushing", expect: "Rushing yards a game, rings still on this game's players", do: (p) => p.locator('[data-act="chip"][data-v="Rushing"]').click(), check: async (p) => /YDS\/G/.test(await sortedBy(p)) && (await p.locator('[data-act="ring"]').count()) > 0 },
      { you: "Tap Whole NFL", expect: "The league's leaders muted, then this game's players at their NFL rank", do: (p) => p.locator('[data-act="scope"][data-v="all"]').click(), check: async (p) => /In this game, at their NFL rank/i.test(await says(p)) },
      { you: "Tap the left half, ‹ Coleman", expect: "Your pick as I left it: Coleman's ring full", do: (p) => p.locator('[data-act="ps"][data-v="0"]').click(), check: async (p) => (await foot(p)) === "Coleman" && (await p.locator(".prow").count()) > 0 },
      { you: "Phone Back", expect: "Stats again, where I was (Rushing, Whole NFL)", do: (p) => p.goBack(), check: async (p) => /YDS\/G/.test(await sortedBy(p)) && /In this game/i.test(await says(p)) },
    ],
  },
  {
    id: "casual-show", frame: "t-pick", title: "Survival pick: Stats decides", why: "Joanna takes whoever's had the fewest votes.",
    steps: [
      { you: "Look at the plates", expect: "Each plate says its votes; fewest first", do: async () => {}, check: async (p) => /0 votes/.test(await p.locator(".plate").first().textContent()) },
      { you: "Tap Stats", expect: "Tribal Council, Had votes fewest first, rings on who she can pick", do: (p) => p.locator('[data-act="tps"][data-v="1"]').click(), check: async (p) => /Had votes/.test(await sortedBy(p)) && (await sortDir(p)) === "ascending" && (await p.locator('[data-act="tring"]').count()) >= 9 },
      { you: "Tap Devin's ring", expect: "Devin picked; the foot says Devin", do: (p) => p.locator('[data-act="tring"][data-id="Devin"]').click(), check: async (p) => (await foot(p)) === "Devin" },
      { you: "Tap Pick", expect: "The plates, Devin's ticked", do: (p) => p.locator('[data-act="tps"][data-v="0"]').click(), check: async (p) => (await p.locator('.plate[data-id="Devin"][aria-pressed="true"]').count()) === 1 },
      { you: "Mis-tap Eric's plate", expect: "Eric picked, and it says Devin was: Undo", do: (p) => p.locator('.plate[data-id="Eric"]').click(), check: async (p) => (await foot(p)) === "Eric" && /was Devin/.test(await p.locator(".toast").textContent().catch(() => "")) },
      { you: "Tap Undo", expect: "Devin again, as before the mis-tap", do: (p) => p.locator('[data-act="undo"]').click(), check: async (p) => (await foot(p)) === "Devin" && (await p.locator('.plate[data-id="Devin"][aria-pressed="true"]').count()) === 1 },
    ],
  },
  {
    id: "look-castaway", frame: "t-stats", title: "Look at a castaway, Back keeps the sort", why: "Conor sorts by No votes, opens Lewis, comes back.",
    steps: [
      { you: "Tap the No votes header", expect: "Sorted by No votes, most first", do: (p) => p.locator('.thead [data-act="sort"][data-v="1"]').click(), check: async (p) => /No votes/.test(await sortedBy(p)) },
      { you: "Tap Lewis's face", expect: "His page: each episode, his numbers, Pick Lewis at the foot", do: (p) => p.locator('.face[data-id="Lewis"]').click(), check: async (p) => /Pick Lewis/.test(await says(p)) && /Each episode/i.test(await says(p)) },
      { you: "Phone Back", expect: "The table, still sorted by No votes", do: (p) => p.goBack(), check: async (p) => /No votes/.test(await sortedBy(p)) },
    ],
  },
  {
    id: "players-tab", frame: "s-players", title: "Midweek: the league's Players tab", why: "Conor wants the best rushers, then the worst.",
    steps: [
      { you: "Tap Rushing", expect: "Rushing yards a game, most first", do: (p) => p.locator('[data-act="chip"][data-v="Rushing"]').click(), check: async (p) => /YDS\/G/.test(await sortedBy(p)) && (await sortDir(p)) === "descending" },
      { you: "Tap YDS/G again", expect: "It flips: fewest first", do: (p) => p.locator('.thead [data-act="sort"][data-v="0"]').click(), check: async (p) => (await sortDir(p)) === "ascending" },
      { you: "Tap the TD header", expect: "Sorted by touchdowns, most first", do: (p) => p.locator('.thead [data-act="sort"][data-v="2"]').click(), check: async (p) => /TD/.test(await sortedBy(p)) && (await sortDir(p)) === "descending" },
    ],
  },
  {
    id: "cast-tab", frame: "t-faces", title: "The Cast tab: Faces, then Stats, then Back", why: "Who's on which tribe, then who's won what.",
    steps: [
      { you: "Look at Faces", expect: "The makeup strip and the tribes' walls", do: async () => {}, check: async (p) => (await p.locator(".makeup .strip i").count()) === 4 && (await p.locator(".wall-g").count()) === 4 },
      { you: "Tap Stats", expect: "The same table as a pick's, Challenges first; no rings (nothing to pick here)", do: (p) => p.locator('[data-act="cast"][data-v="1"]').click(), check: async (p) => (await p.locator(".trow").count()) > 0 && (await p.locator('[data-act="tring"]').count()) === 0 },
      { you: "Phone Back", expect: "Faces again", do: (p) => p.goBack(), check: async (p) => (await p.locator(".wall-g").count()) === 4 },
    ],
  },
  {
    id: "group-answer", frame: "t-group", title: "A group answer: pick a tribe", why: "The answer is a tribe, not a person: the same plates, the tribes as rows.",
    steps: [
      { you: "Look at the tribes", expect: "Each tribe a plate with its faces and its immunity wins, most first", do: async () => {}, check: async (p) => /Dina/.test(await p.locator(".gplate").first().textContent()) },
      { you: "Tap Dina", expect: "Dina picked; the foot says Dina", do: (p) => p.locator('.gplate[data-id="Dina"]').click(), check: async (p) => (await foot(p)) === "Dina" },
      { you: "Tap Dina again", expect: "Nobody picked", do: (p) => p.locator('.gplate[data-id="Dina"]').click(), check: async (p) => /No pick yet/i.test(await foot(p)) },
    ],
  },
  {
    id: "game-lens", frame: "t-lineup", title: "A lineup counted by its own game", why: "Inside a game its points count; the show's own numbers are a switch away.",
    steps: [
      { you: "Look at the team", expect: "Sorted by Lineup League's points an episode", do: async () => {}, check: async (p) => /Pts\/ep/i.test(await sortedBy(p)) },
      { you: "Tap The show", expect: "The same team by the show's own moments, no game's points", do: (p) => p.locator('[data-act="lens"][data-v="show"]').click(), check: async (p) => /Moments/i.test(await sortedBy(p)) },
    ],
  },
];
