// Round 2's paths (docs/design-round/game-page-dials.md: stages, bots, one-episode games and the dials), walked on the glance mock's
// state-stages*, state-bots*, state-oneep* and state-dials* frames:
//   node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/glance/index.html --walk=scripts/dev-test/walks/dials.js
// Each frame draws its own world (glance-world.js --state=stages|bots|oneep|dials), so these checks name those worlds' people and
// castaways. Each expectation was written before its step was played. innerText applies text-transform, so checks on capitals ignore
// case.
const says = (p) => p.locator("#app").innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const cta = (p) => p.locator(".lockin").first().innerText().then((t) => t.trim());

module.exports = [
  {
    id: "stages", frame: "state-stages", title: "Which half is this, and how am I doing overall?", why: "Conor opens Two Halves after the merge.",
    steps: [
      { you: "Look at the header", expect: "After the merge, 4th overall, and a rail: before the merge done (you tied 2nd), after it part played", do: async () => {}, check: async (p) => /After the merge · 4th overall/.test(await says(p)) && (await p.locator(".srail .sg").count()) === 2 && /tied 2nd/.test(await p.locator(".srail").innerText()) },
      { you: "Tap Standings", expect: "The overall: six rows, each bar in two parts, a key once", do: (p) => p.locator('[data-tab="standings"]').click(), check: async (p) => (await p.locator(".stl").count()) === 6 && (await p.locator(".skey").count()) === 1 && (await p.locator(".stl .sbar i").count()) === 12 },
    ],
  },
  {
    id: "merge-draft", frame: "state-stages-draft", title: "The merge: a new team", why: "The second half drafts; Conor wants who did well before the merge.",
    steps: [
      { you: "Look at Draft", expect: "Pick 4 for after the merge; two chosen; the table on Ep 1–5", do: async () => {}, check: async (p) => /Pick 4 for after the merge/.test(await says(p)) && /Ep 1–5/.test(await says(p)) && (await cta(p)) === "Choose 2 more" },
      { you: "Ring one more", expect: "Choose 1 more", do: (p) => p.locator(".st3 .ring:not(.on)").first().click(), check: async (p) => (await cta(p)) === "Choose 1 more" },
    ],
  },
  {
    id: "bots", frame: "state-bots~standings", title: "Who are Ada and Max?", why: "Two computer players fill the table.",
    steps: [
      { you: "Look at Standings", expect: "Ada and Max with robot faces, in their own colours; nobody else", do: async () => {}, check: async (p) => (await p.locator(".ptab .pt.bot svg.robot").count()) >= 2 && (await p.locator('.ptab .pt.bot[title^="Ada"]').count()) >= 1 && (await p.locator('.ptab .pt.bot[title^="Riley"]').count()) === 0 },
      { you: "Tap Scores", expect: "The robot faces in the night's rows too", do: (p) => p.locator('.ltabs [data-tab="scores"]').click(), check: async (p) => (await p.locator(".ptab .pt.bot svg.robot").count()) >= 2 },
    ],
  },
  {
    id: "beat", frame: "state-bots-beat", title: "Did I beat the bot?", why: "Beat the Bot: one question a night, the bot answers too.",
    steps: [
      { you: "Look at My answers", expect: "My question, and that the bot's call shows when it locks", do: async () => {}, check: async (p) => /The bot answers too/.test(await says(p)) },
      { you: "Tap Answers", expect: "Everyone's Ep 8 answers, then the bot's row and a verdict", do: (p) => p.locator('.ltabs [data-tab="answers"]').click(), check: async (p) => (await p.locator(".botrow").count()) === 1 && (await p.locator(".beatv").count()) === 1 },
      { you: "Tap Standings", expect: "The bot's season: how often it was right, who beat it", do: (p) => p.locator('[data-tab="standings"]').click(), check: async (p) => /Against the bot/i.test(await says(p)) && (await p.locator(".bvs").count()) >= 4 },
    ],
  },
  {
    id: "one-episode", frame: "state-oneep", title: "Just tonight's game", why: "Ep 9 Picks: one episode, then it's over.",
    steps: [
      { you: "Look at the page", expect: "One episode · Ep 9; three tabs, no Standings", do: async () => {}, check: async (p) => /One episode · Ep 9/.test(await says(p)) && (await p.locator(".ltabs button").count()) === 3 && !/Standings/.test(await p.locator(".ltabs").innerText()) },
    ],
  },
  {
    id: "one-episode-done", frame: "state-oneep-done", title: "Last night's game is over", why: "Ep 8 Picks: did I win, and again?",
    steps: [
      { you: "Look at Final", expect: "Final · You won; my night in a line opening Scores; Play again for Ep 9", do: async () => {}, check: async (p) => /Final · You won/.test(await says(p)) && (await p.locator('.recap[data-tab="scores"]').count()) === 1 && /Play again for Ep 9/.test(await says(p)) },
    ],
  },
  {
    id: "dials", frame: "state-dials", title: "What's different about Ep 9?", why: "Captain's Choice: a captain, Ep 9 counting double, a twist someone else chooses.",
    steps: [
      { you: "Look at My team", expect: "×2 on Ep 9's head; Alex chooses Ep 9's twist, with what it could make; my captain's face marked", do: async () => {}, check: async (p) => (await p.locator(".minehead .x2").count()) === 1 && /Alex scored most in Ep 8/.test(await says(p)) && /×4 or ×1/.test(await says(p)) && (await p.locator(".capb").count()) === 1 },
    ],
  },
  {
    id: "twist", frame: "state-dials-alex", title: "I choose the twist", why: "Alex scored most in Ep 8.",
    steps: [
      { you: "Look at My team", expect: "The dot; You scored most in Ep 8; two cards; nothing chosen yet", do: async () => {}, check: async (p) => (await p.locator(".ltabs .bdot").count()) === 1 && (await p.locator(".tcard").count()) === 2 && (await cta(p)) === "Choose one" },
      { you: "Tap Double points", expect: "Choose Double points", do: (p) => p.locator('.tcard[data-choose="Double points"]').click(), check: async (p) => (await cta(p)) === "Choose Double points" },
    ],
  },
  {
    id: "stakes", frame: "state-dials-stakes", title: "How much do I risk?", why: "High Stakes: up to 4 to stake on Ep 9's answer.",
    steps: [
      { you: "Look at My answers", expect: "The stake under the answer at None, nothing lost if wrong; my bank in the header", do: async () => {}, check: async (p) => (await p.locator(".stake output").innerText()).trim() === "None" && /nothing lost/.test(await says(p)) && /left in your bank/.test(await says(p)) },
      { you: "Tap + twice", expect: "Stake 2: right +4 · wrong −2", do: async (p) => { await p.locator('[data-step="1"]').click(); await p.locator('[data-step="1"]').click(); }, check: async (p) => /\+4/.test(await p.locator(".payoff").innerText()) && /−2/.test(await p.locator(".payoff").innerText()) },
      { you: "Tap Answers", expect: "Everyone's Ep 8 answers with their stakes and what each did, a row each, no answer said", do: (p) => p.locator('.ltabs [data-tab="answers"]').click(), check: async (p) => (await p.locator(".strow").count()) === 6 },
    ],
  },
];
