// The lifecycle round's paths (docs/design-round/game-page-lifecycle.md, Lane B's first coverage round), walked on the glance mock's
// proposed state-* frames:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/lifecycle.js
// Each frame draws its own world (glance-world.js --state=draft|waivers|finale|over, through glance-mock-data.js into data-<moment>.js
// and glance-stats-data.js into stats-<moment>.js), so these checks name those worlds' people and castaways. Each expectation was
// written before its step was played. Labels drawn in capitals read in capitals (innerText applies text-transform), so those checks
// ignore case. When the user picks these frames they join walks/glance.js's chosen paths, and the build's walk.
const says = (p) => p.locator("#app").innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const sheets = (p) => p.locator('[role="dialog"]').count();
const back = (p) => p.goBack();
const cta = (p) => p.locator(".lockin").first().innerText().then((t) => t.trim());
const ring = (p, name) => p.locator(`.ring[data-choose="${name}"]`).first();

module.exports = [
  {
    id: "draft-snake", frame: "state-draft-snake-up", title: "My turn in the snake draft", why: "Conor gets the nudge mid-draft: who's left, and is his queue's first still there?",
    steps: [
      { you: "Look at the Draft tab", expect: "You're up, pick 10 of 18; a dot on Draft; my queue's first named on the button: Draft Aaliyah", do: async () => {}, check: async (p) => /You're up/.test(await says(p)) && /pick 10 of 18/.test(await says(p)) && (await p.locator(".ltabs .on .bdot").count()) === 1 && (await cta(p)) === "Draft Aaliyah" },
      { you: "Look for who took my second choice", expect: "Alex took Brady from my queue, said once", do: async () => {}, check: async (p) => /Alex took Brady/.test(await says(p)) },
      { you: "Tap Devin's ring instead", expect: "The button follows: Draft Devin", do: (p) => ring(p, "Devin").click(), check: async (p) => (await cta(p)) === "Draft Devin" },
      { you: "Tap Board", expect: "Every pick by round, pick 10 outlined as the one picking, in my column", do: (p) => p.locator('[data-tab="board"]').click(), check: async (p) => (await p.locator(".dboard .cell.clock.you").count()) === 1 && /Every pick so far/.test(await says(p)) },
      { you: "Tap Ana's face on the board", expect: "Ana's castaway sheet over the board", do: (p) => p.locator('.dboard .cell[aria-label*="Ana"]').click(), check: async (p) => (await sheets(p)) === 1 && /Ana/.test(await sheetSays(p)) },
      { you: "Phone Back", expect: "The board again, no sheet", do: back, check: async (p) => (await sheets(p)) === 0 && /Every pick so far/.test(await says(p)) },
    ],
  },
  {
    id: "draft-blind", frame: "state-draft-blind", title: "Finish my blind draft", why: "Three friends are in; Conor has three of five and wants to be done.",
    steps: [
      { you: "Look at the Draft tab", expect: "Pick 5, start 3; my team 3 of 5; Riley, Jordan and Alex are in; the button asks for 2 more and can't be pressed", do: async () => {}, check: async (p) => /Riley, Jordan and Alex are in/.test(await says(p)) && (await cta(p)) === "Choose 2 more" && (await p.locator(".lockin").first().isDisabled()) },
      { you: "Ring Rob", expect: "4 of 5, Choose 1 more", do: (p) => ring(p, "Rob").click(), check: async (p) => (await cta(p)) === "Choose 1 more" && /4 of 5/i.test(await says(p)) },
      { you: "Ring Jenna", expect: "5 of 5, the button reads Lock in your team", do: (p) => ring(p, "Jenna").click(), check: async (p) => (await cta(p)) === "Lock in your team" && !(await p.locator(".lockin").first().isDisabled()) },
      { you: "Mis-tap a sixth, Devin", expect: "Nothing changes: still five, still Lock in your team", do: (p) => ring(p, "Devin").click(), check: async (p) => (await p.locator(".ring.on").count()) === 5 && (await cta(p)) === "Lock in your team" },
    ],
  },
  {
    id: "waivers", frame: "state-waivers-owed", title: "Replace who went home", why: "Alexis went home in Ep 5; Conor's owed a replacement and Riley's ahead of him... or is she?",
    steps: [
      { you: "Look at My team", expect: "A dot on My team; Alexis went home in Ep 5; Replace Alexis; I claim 2nd of 3; forgetting is covered", do: async () => {}, check: async (p) => /Alexis went home in Ep 5/.test(await says(p)) && /you claim 2nd of 3/.test(await says(p)) && /free castaway with the most points/.test(await says(p)) && (await p.locator(".ltabs .on .bdot").count()) === 1 },
      { you: "Tap Replace Alexis", expect: "The claim sheet, Replace Alexis: free castaways listed, the game's points first, who claims before me", do: (p) => p.locator(".wblock .cta").click(), check: async (p) => /Replace Alexis/.test(await sheetSays(p)) && /Jordan, then you, then Riley/i.test(await sheetSays(p)) },
      { you: "Ring Maggie", expect: "Her ring says 1st; Claim Maggie", do: (p) => ring(p, "Maggie").click(), check: async (p) => (await cta(p)) === "Claim Maggie" && (await ring(p, "Maggie").innerText()).trim() === "1st" },
      { you: "Ring Kristin", expect: "Her ring says 2nd; Claim Maggie, then Kristin", do: (p) => ring(p, "Kristin").click(), check: async (p) => (await cta(p)) === "Claim Maggie, then Kristin" && (await ring(p, "Kristin").innerText()).trim() === "2nd" },
      { you: "Change my mind: un-ring Maggie", expect: "Kristin moves up to 1st; Claim Kristin", do: (p) => ring(p, "Maggie").click(), check: async (p) => (await cta(p)) === "Claim Kristin" && (await ring(p, "Kristin").innerText()).trim() === "1st" },
      { you: "Phone Back", expect: "My team again, the claim block still asking", do: back, check: async (p) => (await sheets(p)) === 0 && /Alexis went home/.test(await says(p)) },
      { you: "Tap Castaways", expect: "The stats table, Free as a plate on free agents and a scope beside Still in and Everyone", do: (p) => p.locator('[data-tab="castaways"]').click(), check: async (p) => (await p.locator(".np.free").count()) >= 3 && /Still in Free Everyone/.test(await says(p)) },
    ],
  },
  {
    id: "finale", frame: "state-finale", title: "Before the finale", why: "Conor's winner went home in Ep 6, and the finale counts double.",
    steps: [
      { you: "Look at My team", expect: "The finale ×2 and my winner pick gone home, pick again; my picks worth up to 6; everyone still in to pick from, and the button in view", do: async () => {}, check: async (p) => /the finale/i.test(await says(p)) && /You said Lewis/.test(await says(p)) && /worth up to 6/.test(await says(p)) && (await p.locator(".g4 .pick").count()) === 7 && (await p.locator(".lockin").first().boundingBox()).y + 50 < 844 },
      { you: "Tap Maggie", expect: "Pick Maggie", do: (p) => p.locator('.pick[data-choose="Maggie"]').click(), check: async (p) => (await cta(p)) === "Pick Maggie" },
      { you: "Tap Stats", expect: "The stats table on everyone still in, a ring each", do: (p) => p.locator('.twoway button:has-text("Stats")').first().click(), check: async (p) => (await p.locator(".st3 .ring").count()) >= 5 },
    ],
  },
  {
    id: "final", frame: "state-over", title: "It's over: who won, and how did I do?", why: "The morning after the finale.",
    steps: [
      { you: "Look at the page", expect: "The header says Final · Sam won · you 5th of 6; the first tab is Final; Sam on the top step", do: async () => {}, check: async (p) => /Final · Sam won · you 5th of 6/.test(await says(p)) && (await p.locator(".ltabs .on").innerText()).trim() === "Final" && /sam/i.test(await p.locator(".pod.p1").innerText()) },
      { you: "Look at my season", expect: "5th of 6 and my place after each episode, the finale's fall named", do: async () => {}, check: async (p) => (await p.locator("svg.bump").count()) === 1 && /finale/i.test(await p.locator(".yours").innerText()) },
      { you: "Tap Standings", expect: "The final ladder: Final · Sam won", do: (p) => p.locator('[data-tab="standings"]').click(), check: async (p) => /Final · Sam won/.test(await says(p)) },
    ],
  },
  {
    id: "final-behind", frame: "state-over-morgan", title: "Two behind when it ends", why: "Morgan hasn't watched Ep 11 or the finale.",
    steps: [
      { you: "Look at the page", expect: "No Final, no winner: Ep 11 and 12 are out, held at Ep 10, My team first", do: async () => {}, check: async (p) => /Ep 11 and 12 are out/.test(await says(p)) && !/won/.test(await says(p)) && (await p.locator(".ltabs .on").innerText()).trim() === "My team" },
    ],
  },
];
