// Lane B round 2's paths (walked on the mock first, walks/dials.js, in git until 2026-12-23; docs/design-round/game-page-dials.md), walked on the BUILT app (show-games-build.md,
// slice 5). Each subject is its own world in the local database:
//   node scripts/dev-test/glance-world.js --state=<stages|bots|oneep|dials> --dress=real --live --out=.ui-atlas/glance/world-<state>.json
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/dials-app.js --base=http://localhost:3022
//        --user=<that world's conor sign-in (twist: alex's)> --pass=zt-pass-12345 --only=<its scenarios>
// stages · bots, beat · one-episode, one-episode-done · dials, stakes (as Conor) · twist (as Alex, who scored most in Ep 8). A scenario
// reads its world from --var=<stages|bots|oneep|dials>:<file>. Read only: nothing is saved (a twist chosen, a stake moved, never saved).
// The merge's draft (merge-draft, as Conor) reads world-merge: glance-world.js --state=stages --episodes=4 --live
// --out=.ui-atlas/glance/world-merge.json, then stage-draft.js --world=<it> (the second stage's draft open, three friends in).
const fs = require("fs");
const path = require("path");

const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const tab = (p, key) => p.locator(`[data-league-tab-button="${key}"]`).click();

module.exports = (ctx) => {
  const W = (k) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(ctx.vars[k] ?? `.ui-atlas/glance/world-${k}.json`), "utf8"));
    } catch {
      return null;
    }
  };
  const page = (w, id) => (w ? `/show/${w.live.seasonId}/game/${w.live.leagues[id]}` : "/");
  const st = W("stages"), bo = W("bots"), oe = W("oneep"), di = W("dials"), mg = W("merge");
  return [
    {
      id: "stages", path: page(st, "stages"), title: "Which half is this, and how am I doing overall?", why: "Conor opens Two Halves after the merge.", optional: true,
      steps: [
        { you: "Look at the header", expect: "Merged, 4th overall, and a rail: before the merge done (you tied 2nd), merged part played", do: async () => {}, wait: 1500, check: async (p) => /Merged · 4th overall/.test(await p.locator("[data-stage-line]").innerText()) && (await p.locator("[data-stage]").count()) === 2 && /tied 2nd/.test(await p.locator("[data-stage-line]").innerText()) },
        { you: "Tap Standings", expect: "The overall: six rows, each bar in two parts, a key once", do: (p) => tab(p, "standings"), wait: 800, check: async (p) => (await p.locator("[data-staged-standings] [data-rung]").count()) === 6 && /Overall · Sam leads/.test(await says(p)) },
      ],
    },
    {
      id: "merge-draft", path: page(mg, "stages"), title: "A new team for after the merge", why: "Two Halves at the merge: the second stage drafts; Riley, Jordan and Sam are in.", optional: true,
      steps: [
        { you: "Look at the header", expect: "Merged · a new team · my place overall going in; the rail: Before the merge done, Merged drafting now", do: async () => {}, wait: 2000, check: async (p) => /a new team · (tied )?\d+(st|nd|rd|th) overall going in/.test(await p.locator("[data-stage-line]").innerText().then((t) => t.replace(/\s+/g, " "))) && /drafting now/.test(await p.locator("[data-stage-line]").innerText()) },
        { you: "Look at the tabs and the draft", expect: "Draft, Scores, Standings, Castaways; Pick 4 · start 2; the table ranked by the first stage's episodes, Points first", do: async () => {}, check: async (p) => (await p.locator("[data-league-tab-button]").count()) === 4 && /pick 4 · start 2/i.test(await says(p)) && /Ranked by what each did in Ep 1–4 \(Before the merge\)/.test(await says(p)) && /Pts\/ep/.test(await says(p)) },
        { you: "Tap the top castaway's ring", expect: "A slot fills: 1 of 4, Choose 3 more", do: (p) => p.locator("button[data-ring]").first().click(), wait: 400, check: async (p) => /team · 1 of 4/i.test(await says(p)) && /Choose 3 more/.test(await p.locator("[data-blind-lock]").innerText()) },
        { you: "Tap Standings", expect: "The overall: six rows, the first stage's points and none yet after it", do: (p) => tab(p, "standings"), wait: 800, check: async (p) => (await p.locator("[data-staged-standings] [data-rung]").count()) === 6 },
      ],
    },
    {
      id: "bots", path: `${page(bo, "lineup")}?tab=standings`, title: "Who are Ada and Max?", why: "Two computer players fill the table.", optional: true,
      steps: [
        { you: "Look at Standings", expect: "Ada and Max with robot faces, in their own colours; nobody else", do: async () => {}, wait: 1500, check: async (p) => (await p.locator('[data-rung="Ada"] [data-bot-face]').count()) === 1 && (await p.locator('[data-rung="Max"] [data-bot-face]').count()) === 1 && (await p.locator('[data-rung="Riley"] [data-bot-face]').count()) === 0 },
        { you: "Tap Scores", expect: "The robot faces in the night's rows too", do: (p) => tab(p, "scores"), wait: 900, check: async (p) => (await p.locator("[data-bot-face]").count()) >= 2 },
      ],
    },
    {
      id: "beat", path: page(bo, "beat"), title: "Did I beat the bot?", why: "Beat the Bot: one question a night, the bot answers too.", optional: true,
      steps: [
        { you: "Look at the header", expect: "My place and my tally against the bot", do: async () => {}, wait: 1500, check: async (p) => /vs the bot: won \d+, lost \d+/.test(await says(p)) },
        { you: "Tap Answers", expect: "You and the bot first, everyone's Ep 8 answers, the bot's row", do: (p) => tab(p, "answers"), wait: 1200, check: async (p) => (await p.locator("[data-bot-call]").count()) === 1 && (await p.locator("[data-vs-bot]").count()) === 1 },
        { you: "Tap Standings", expect: "The bot's season: how often it was right, who beat it", do: (p) => tab(p, "standings"), wait: 800, check: async (p) => /Against the bot/i.test(await says(p)) && (await p.locator("[data-bot-person]").count()) >= 4 },
      ],
    },
    {
      id: "one-episode", path: page(oe, "epNext"), title: "Just tonight's game", why: "Ep 9 Picks: one episode, then it's over.", optional: true,
      steps: [{ you: "Look at the page", expect: "One episode · Ep 9; three tabs, no Standings", do: async () => {}, wait: 1500, check: async (p) => /One episode · Ep 9/.test(await says(p)) && (await p.locator("[data-league-tab-button]").count()) === 3 && (await p.locator('[data-league-tab-button="standings"]').count()) === 0 }],
    },
    {
      id: "one-episode-done", path: page(oe, "epDone"), title: "Last night's game is over", why: "Ep 8 Picks: did I win, and again?", optional: true,
      steps: [{ you: "Look at Final", expect: "Final · You won; my night in a line opening Scores; again for Ep 9", do: async () => {}, wait: 1500, check: async (p) => /Final · You won/.test(await says(p)) && (await p.locator("[data-recap]").count()) === 1 && /Again for Episode 9/.test(await says(p)) }],
    },
    {
      id: "dials", path: page(di, "captain"), title: "What's different about Ep 9?", why: "Captain's Choice: a captain, Ep 9 counting double, a twist someone else chooses.", optional: true,
      steps: [{ you: "Look at My team", expect: "×2 on Ep 9's head; Alex chooses Ep 9's twist, with what it could make; my captain's face marked", do: async () => {}, wait: 1500, check: async (p) => (await p.locator("[data-x2]").count()) >= 1 && /Alex scored most in Ep 8/.test(await says(p)) && /×4 or ×1/.test(await says(p)) && (await p.locator("[data-capt]").count()) === 1 }],
    },
    {
      id: "twist", path: page(di, "captain"), title: "I choose the twist", why: "Alex scored most in Ep 8 (sign in as Alex).", optional: true,
      steps: [
        { you: "Look at My team", expect: "The dot; You scored most in Ep 8; two cards; nothing chosen yet", do: async () => {}, wait: 1500, check: async (p) => (await p.locator("[data-tab-due]").count()) === 1 && (await p.locator("[data-twist-option]").count()) === 2 && /Choose one/.test(await p.locator("[data-twist-save]").innerText()) },
        { you: "Tap Double points", expect: "Choose Double points", do: (p) => p.locator("[data-twist-option]").first().click(), wait: 300, check: async (p) => /Choose Double points/.test(await p.locator("[data-twist-save]").innerText()) },
      ],
    },
    {
      id: "stakes", path: page(di, "stakes"), title: "How much do I risk?", why: "High Stakes: up to 4 to stake on Ep 9's answer.", optional: true,
      steps: [
        { you: "Look at My answers", expect: "The stake under the answer at None, nothing lost if wrong; my bank in the header", do: async () => {}, wait: 2000, check: async (p) => /None/.test(await p.locator("[data-answer-stake]").innerText()) && /left in your bank/.test(await says(p)) },
        { you: "Answer, then tap + twice", expect: "Stake 2: right +4 · wrong −2", do: async (p) => { await p.locator("[data-mine] button[aria-pressed]").first().click().catch(() => null); await p.locator('[data-answer-stake] [aria-label="Stake more"]').click(); await p.locator('[data-answer-stake] [aria-label="Stake more"]').click(); }, wait: 400, check: async (p) => /\+4/.test(await p.locator("[data-answer-stake]").innerText()) && /−2/.test(await p.locator("[data-answer-stake]").innerText()) },
        { you: "Tap Answers", expect: "Everyone's Ep 8 answers with their stakes and what each did, a row each", do: (p) => tab(p, "answers"), wait: 1200, check: async (p) => (await p.locator("[data-said-stakes] > div").count()) >= 5 },
      ],
    },
  ];
};
