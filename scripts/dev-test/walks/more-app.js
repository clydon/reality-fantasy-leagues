// Lane B round 3's paths (walked on the mock first, walks/more.js, in git until 2026-12-23; docs/design-round/game-page-dials.md section 6), walked on the BUILT app
// (show-games-build.md, slice 6). One world in the local database holds every subject:
//   node scripts/dev-test/glance-world.js --state=more --dress=real --live --out=.ui-atlas/glance/world-more.json
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/more-app.js --base=http://localhost:3022
//        --user=<that world's sign-in for the person> --pass=zt-pass-12345 --only=<their scenarios>
// As Conor: slot, role-hidden, parlay, legs, twist-sealed, beat-won. As Riley: role. As Jordan (who scored most in Ep 8): twist-mine.
// The world's file is read from --var=more:<file> (default .ui-atlas/glance/world-more.json). Read only: a pair tapped, a twist
// changed, never saved. The mock's stake-lost look back is dials-app.js's stakes scenario (the dials world).
const fs = require("fs");
const path = require("path");

const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const tab = (p, key) => p.locator(`[data-league-tab-button="${key}"]`).click();

module.exports = (ctx) => {
  let w = null;
  try {
    w = JSON.parse(fs.readFileSync(path.resolve(ctx.vars.more ?? ".ui-atlas/glance/world-more.json"), "utf8"));
  } catch {
    w = null;
  }
  const page = (id) => (w ? `/show/${w.live.seasonId}/game/${w.live.leagues[id]}` : "/");
  return [
    {
      id: "slot", path: page("tricks"), title: "My pair slot is empty", why: "Every Trick: the show pairs people up this week; Conor's slot has no pair yet.", optional: true,
      steps: [
        { you: "Look at My team", expect: "The slot block first, every pair on offer, none chosen, the button asking for a pair; in my lineup, No pair yet", do: async () => {}, wait: 1500, check: async (p) => (await p.locator('[data-slot-row="empty"]').count()) === 1 && (await p.locator('[data-mine-panel="pair-slot"] [data-pair]').count()) >= 2 && (await p.locator('[data-pair][aria-checked="true"]').count()) === 0 && /Choose a pair/i.test(await p.locator("[data-pair-save]").innerText()) },
        { you: "Tap the first pair", expect: "That card checked, the others not; the button names the pair", do: (p) => p.locator("[data-pair]").first().click(), wait: 300, check: async (p) => (await p.locator('[data-pair][aria-checked="true"]').count()) === 1 && !/Choose a pair/i.test(await p.locator("[data-pair-save]").innerText()) },
        { you: "Tap Standings", expect: "Below the table, the season's bounties: a row a person, what each took or gave (I gave 38, Alex gave most)", do: (p) => tab(p, "standings"), wait: 900, check: async (p) => (await p.locator("[data-bounty]").count()) === 6 && /gave 38/.test(await p.locator("[data-bounties]").innerText()) && /gave 62/.test(await p.locator("[data-bounties]").innerText()) && /pts? a vote-out/.test(await p.locator("[data-bounties]").innerText()) },
        { you: "Read every total", expect: "A real minus sign on any negative number, never a hyphen", do: async () => {}, check: async (p) => !/(^|[\s(·])-\d/.test(await says(p)) },
      ],
    },
    {
      id: "role-hidden", path: page("tricks"), title: "I know I'm not the Traitor, and not who is", why: "Riley holds the secret role; Conor is told plainly he doesn't, never who does.", optional: true,
      steps: [
        { you: "Look at My team, then Standings", expect: "One quiet line: You're not the Traitor, 1 of the 6 of you is; Riley's name nowhere near it; nothing in Standings (the header's Secret roles chip names the dial, not the role)", do: async () => {}, wait: 1500, check: async (p) => { const line = (await p.locator("[data-role-line]").innerText()).replace(/\s+/g, " "); const ok = /not the Traitor/.test(line) && /1 of the 6 of you is/.test(line) && !/Riley/.test(line) && (await p.locator("[data-role-line]").count()) === 1; await tab(p, "standings"); await p.waitForTimeout(800); return ok && !/Traitor/.test(await says(p)) && (await p.locator("[data-role-line]").count()) === 0; } },
      ],
    },
    {
      id: "role", path: page("tricks"), title: "My secret role", why: "Riley was dealt the Traitor (sign in as Riley); only Riley sees it until the end.", optional: true,
      steps: [
        { you: "Look at My team", expect: "Secret role · You're the Traitor, and that only I can see it, once", do: async () => {}, wait: 1500, check: async (p) => /You.re the Traitor/.test(await p.locator("[data-role-line]").innerText()) && /only you can see this/.test(await says(p)) && (await p.locator("[data-role-line]").count()) === 1 },
      ],
    },
    {
      id: "parlay", path: page("parlay"), title: "Two questions, tied", why: "Parlay Night: both right and both count double.", optional: true,
      steps: [
        { you: "Look at My answers", expect: "×2 and Both right and both count double; the two questions inside one bracket", do: async () => {}, wait: 2000, check: async (p) => /Both right and both count double/.test(await p.locator("[data-parlay]").innerText()) && (await p.locator("[data-parlay-bracket]").count()) === 1 },
        { you: "Tap Answers", expect: "Ep 8: six rows, Jordan's marked Parlay ×2, Eric went home and Jordan got both said once at the foot", do: (p) => tab(p, "answers"), wait: 1500, check: async (p) => (await p.locator("[data-parlay-row]").count()) === 6 && (await p.locator("[data-parlay-hit]").count()) >= 1 && /got both: both counted double/.test(await says(p)) && !/No answer · No answer/i.test(await says(p)) },
      ],
    },
    {
      id: "legs", path: page("legs"), title: "Which leg, and overall?", why: "Three Legs: the third leg is on.", optional: true,
      steps: [
        { you: "Look at the header", expect: "Third leg · my place overall, and a rail of three legs", do: async () => {}, wait: 1500, check: async (p) => /Third leg · \d+(st|nd|rd|th) overall/.test(await p.locator("[data-stage-line]").innerText()) && (await p.locator("[data-stage]").count()) === 3 },
        { you: "Tap Standings", expect: "Six rows, a key with the three legs once, a note about three legs (not two stages)", do: (p) => tab(p, "standings"), wait: 900, check: async (p) => (await p.locator("[data-staged-standings] [data-rung]").count()) === 6 && /First\s*Second\s*Third/.test(await p.locator("[data-staged-standings]").innerText()) && /three legs/.test(await says(p)) && !/both stages/.test(await says(p)) },
      ],
    },
    {
      id: "twist-sealed", path: page("captain2"), title: "Someone chose the twist, and I can't see it", why: "Captain's Choice: Jordan chose Ep 9's twist; it shows when Ep 9 starts.", optional: true,
      steps: [
        { you: "Look at My team", expect: "Jordan has chosen Ep 9's twist; it shows when Ep 9 starts; which one is not said", do: async () => {}, wait: 1500, check: async (p) => /Jordan has chosen Ep\s9's twist/.test(await says(p)) && (await p.locator('[data-twist-later="sealed"]').count()) === 1 && !/chose (Double|Half) points/i.test(await says(p)) },
        { you: "Tap Scores", expect: "Ep 8's head carries the twist that night had and whose it was", do: (p) => tab(p, "scores"), wait: 1200, check: async (p) => (await p.locator("[data-ep-twist]").count()) === 1 && /Jordan's twist/.test(await p.locator("[data-ep-twist]").innerText()) },
      ],
    },
    {
      id: "twist-mine", path: page("captain2"), title: "The twist I chose", why: "Jordan chose Ep 9's twist (sign in as Jordan) and can change it until it locks.", optional: true,
      steps: [
        { you: "Look at My team", expect: "You chose … for Ep 9; everyone sees it when Ep 9 starts; change it until it locks, with a Change", do: async () => {}, wait: 1500, check: async (p) => /You chose (Double|Half) points for Ep\s9/.test(await says(p)) && /change it until/.test(await says(p)) && (await p.locator("[data-twist-change]").count()) === 1 },
        { you: "Tap Change", expect: "The two cards in place, mine ringed; the button keeps it", do: (p) => p.locator("[data-twist-change]").click(), wait: 300, check: async (p) => (await p.locator("[data-twist-option]").count()) === 2 && (await p.locator('[data-twist-option][aria-checked="true"]').count()) === 1 && /^Keep /.test((await p.locator("[data-twist-save]").innerText()).trim()) },
        { you: "Tap the other card", expect: "Choose that one", do: (p) => p.locator('[data-twist-option][aria-checked="false"]').click(), wait: 300, check: async (p) => /^Choose (Double|Half) points/.test((await p.locator("[data-twist-save]").innerText()).trim()) },
      ],
    },
    {
      id: "beat-won", path: `${page("beat2")}?tab=answers`, title: "Did I beat the bot?", why: "Beat the Bot: Conor called Ep 8's boot, the bot didn't.", optional: true,
      steps: [
        { you: "Look at Answers", expect: "Won · You beat the bot; who went home, who stayed, who didn't answer; the bot's row says wrong; the header keeps the tally", do: async () => {}, wait: 1500, check: async (p) => /You beat the bot/.test(await p.locator("[data-vs-bot]").innerText()) && /You called it: \w+ went home/.test(await says(p)) && /Stayed/.test(await says(p)) && (await p.locator("[data-said-none]").count()) === 1 && /wrong/.test(await p.locator("[data-bot-call]").innerText()) && /won \d+, lost \d+/.test(await says(p)) },
      ],
    },
  ];
};
