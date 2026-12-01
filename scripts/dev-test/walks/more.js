// Round 3's paths (docs/design-round/game-page-dials.md section 6: a group slot, bounties, a secret role, a parlay, three legs, and
// round 2's later moments), walked on the glance mock's state-more-* frames and one state-dials-stakes look back:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/more.js
// Each frame draws its own world (glance-world.js --state=more, or --state=dials for the stakes one), so these checks name those worlds'
// people and castaways. Each expectation was written before its step was played. innerText applies text-transform, so checks on
// capitals ignore case.
const says = (p) => p.locator("#app").innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const cta = (p) => p.locator(".lockin").first().innerText().then((t) => t.trim());

module.exports = [
  {
    id: "slot", frame: "state-more-tricks", title: "My pair slot is empty", why: "Every Trick: the show pairs people up this week; Conor's slot has no pair yet.",
    steps: [
      { you: "Look at My team", expect: "The slot block first, all five pairs on offer, none chosen, the button asking for a pair", do: async () => {}, check: async (p) => (await p.locator(".paircard").count()) === 5 && (await cta(p)) === "Choose a pair" && (await p.locator('.paircard[aria-checked="true"]').count()) === 0 },
      { you: "Tap Lewis & Jenna", expect: "Pick Lewis and Jenna; that card checked, the others not", do: (p) => p.locator('.paircard[data-choose="Lewis and Jenna"]').click(), check: async (p) => (await cta(p)) === "Pick Lewis and Jenna" && (await p.locator('.paircard[aria-checked="true"]').count()) === 1 },
      { you: "Tap Standings", expect: "Below the table, the season's bounties: six rows, I gave 38, Alex gave most", do: (p) => p.locator('.ltabs [data-tab="standings"]').click(), check: async (p) => (await p.locator(".bnt").count()) === 6 && /gave 38/.test(await says(p)) && /gave 62/.test(await says(p)) },
      { you: "Read my total", expect: "A real minus sign on my negative total, never a hyphen", do: async () => {}, check: async (p) => !/(^|[\s(·])-\d/.test(await says(p)) },
    ],
  },
  {
    id: "role-hidden", frame: "state-more-tricks", title: "I know I'm not the Traitor, and not who is", why: "Riley holds the secret role; Conor is told plainly he doesn't (the user, 2026-12-01), never who does.",
    steps: [
      { you: "Look at My team, then Standings", expect: "One quiet line: You're not the Traitor, 1 of the 6 of you is; Riley's name nowhere near a role, and nothing in Standings", do: async () => {}, check: async (p) => { const line = (await p.locator(".roleline").innerText()).replace(/\s+/g, " "); const ok = /Secret role · You.re not the Traitor/.test(line) && /1 of the 6 of you is/.test(line) && !/Riley/.test(line) && (await p.locator(".roleline").count()) === 1; await p.locator('.ltabs [data-tab="standings"]').click(); return ok && !/Traitor|secret role/i.test(await says(p)); } },
    ],
  },
  {
    id: "role", frame: "state-more-tricks-riley", title: "My secret role", why: "Riley was dealt the Traitor; only Riley sees it until the end.",
    steps: [
      { you: "Look at My team", expect: "Secret role · You're the Traitor, its points so far, and that only I can see it", do: async () => {}, check: async (p) => /Secret role · You.re the Traitor/.test(await says(p)) && /only you can see this/.test(await says(p)) && (await p.locator(".roleline").count()) === 1 },
    ],
  },
  {
    id: "parlay", frame: "state-more-parlay", title: "Two questions, tied", why: "Parlay Night: both right and both count double.",
    steps: [
      { you: "Look at My answers", expect: "The parlay line, two questions, Answer both; and Ep 8's line under them says what I scored there (+1)", do: async () => {}, check: async (p) => /Both right and both count double/.test(await says(p)) && (await p.locator(".parlayp .pbr .pq").count()) === 2 && (await cta(p)) === "Answer both" && /Ep 8: \+1 pt/.test(await p.locator(".recap").first().innerText()) },
      { you: "Tap Ori", expect: "Answer the other one too", do: (p) => p.locator('.parlayp .pick[data-choose="Ori"]').first().click(), check: async (p) => (await cta(p)) === "Answer the other one too" },
      { you: "Tap Yes", expect: "Answer Ori · Yes", do: (p) => p.locator('.parlayp .ynb[data-choose="Yes"]').click(), check: async (p) => (await cta(p)) === "Answer Ori · Yes" },
      { you: "Tap Answers", expect: "Ep 8: six rows, Jordan's marked Parlay ×2, no row says 'no answer' twice", do: (p) => p.locator('.ltabs [data-tab="answers"]').click(), check: async (p) => (await p.locator(".strow").count()) === 6 && /Jordan\s*Parlay ×2/i.test(await says(p)) && !/no answer · no answer/i.test(await says(p)) },
    ],
  },
  {
    id: "legs", frame: "state-more-legs", title: "Which leg, and overall?", why: "Three Legs: the third leg is on; Conor is 2nd overall.",
    steps: [
      { you: "Look at the header", expect: "Third leg · 2nd overall, and a rail of three legs", do: async () => {}, check: async (p) => /Third leg · 2nd overall/.test(await says(p)) && (await p.locator(".srail .sg").count()) === 3 },
      { you: "Tap Standings", expect: "Six rows, a key with the three legs once, and a note about three legs (not two stages)", do: (p) => p.locator('.ltabs [data-tab="standings"]').click(), check: async (p) => (await p.locator(".stl").count()) === 6 && (await p.locator(".skey").count()) === 1 && /First Second Third/.test(await p.locator(".skey").innerText().then((t) => t.replace(/\s+/g, " "))) && !/both stages/.test(await says(p)) && /legs/.test(await p.locator(".skey").evaluate((e) => e.closest("#app").innerText)) },
    ],
  },
  {
    id: "twist-sealed", frame: "state-more-captain2", title: "Someone chose the twist, and I can't see it", why: "Captain's Choice: Jordan chose Ep 9's twist; it shows when Ep 9 starts.",
    steps: [
      { you: "Look at My team", expect: "Jordan has chosen Ep 9's twist; it shows when Ep 9 starts; which one is not said", do: async () => {}, check: async (p) => /Jordan has chosen Ep 9's twist/.test(await says(p)) && !/Double points for Ep 9|chose Double/i.test(await says(p)) },
      { you: "Tap Scores", expect: "Ep 8's head carries the twist that night had and whose it was", do: (p) => p.locator('.ltabs [data-tab="scores"]').click(), check: async (p) => (await p.locator(".x2.tw").count()) === 1 && /Jordan's twist/.test(await p.locator(".x2.tw").innerText()) },
    ],
  },
  {
    id: "twist-mine", frame: "state-more-captain2-jordan", title: "The twist I chose", why: "Jordan chose Double for Ep 9 and can change it until Ep 9 starts.",
    steps: [
      { you: "Look at My team", expect: "You chose Double points for Ep 9; everyone sees it when Ep 9 starts; change it until it locks, with a Change", do: async () => {}, check: async (p) => /You chose Double points for Ep 9/.test(await says(p)) && /change it until Wed/.test(await says(p)) && (await p.locator(".twchange").count()) === 1 },
      { you: "Tap Change", expect: "The two cards in place, Double ringed; the button keeps it", do: (p) => p.locator(".twchange").click(), check: async (p) => (await p.locator(".twedit .tcard").count()) === 2 && (await p.locator('.twedit .tcard.on[data-choose="Double points"]').count()) === 1 && (await cta(p)) === "Keep Double points" },
      { you: "Tap Half points", expect: "Choose Half points", do: (p) => p.locator('.twedit .tcard[data-choose="Half points"]').click(), check: async (p) => (await cta(p)) === "Choose Half points" },
    ],
  },
  {
    id: "beat-won", frame: "state-more-beat2~answers", title: "Did I beat the bot?", why: "Beat the Bot: Conor called Ep 8's boot, the bot didn't.",
    steps: [
      { you: "Look at Answers", expect: "You beat the bot; the bot's row says wrong; the header keeps the tally (won 2, lost 1)", do: async () => {}, check: async (p) => /You beat the bot/.test(await says(p)) && (await p.locator(".botrow").count()) === 1 && /won 2, lost 1/.test(await says(p)) },
    ],
  },
  {
    id: "stake-lost", frame: "state-dials-stakes~answers.ep-7", title: "The stake I lost", why: "High Stakes, Ep 7: Conor staked 1 on a wrong answer.",
    steps: [
      { you: "Look at Ep 7's answers", expect: "Six rows; mine says staked 1 and −1 in red", do: async () => {}, check: async (p) => (await p.locator(".strow").count()) === 6 && /Linnea · staked 1/.test(await says(p)) && /−1/.test(await says(p)) },
    ],
  },
];
