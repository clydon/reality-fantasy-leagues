// The lifecycle round's paths (walks/lifecycle.js on the mock; docs/design-round/game-page-lifecycle.md), walked on the BUILT app
// (show-games-build.md, slice 4). Each moment is its own world in the local database:
//   node scripts/dev-test/glance-world.js --state=finale --dress=real --live --out=.ui-atlas/glance/world-finale.json
//   node scripts/dev-test/glance-world.js --state=over --dress=real --live --out=.ui-atlas/glance/world-over.json
//   node scripts/dev-test/glance-world.js --state=waivers --dress=real --live --at=owed --out=.ui-atlas/glance/world-waivers.json
//   node scripts/dev-test/glance-world.js --state=waivers --dress=real --live --at=run --out=.ui-atlas/glance/world-waivers-run.json
//   node scripts/dev-test/draft-fixture.js up --live=6 --world=.ui-atlas/glance/world-draft-fixture.json   (the drafts)
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/lifecycle-app.js --base=http://localhost:3022
//        --user=<that world's conor sign-in> --pass=zt-pass-12345 --only=<one scenario: its world's>
// A scenario reads its world from --var=<finale|over|waivers|run|draft>:<file> (defaults above). Read only: nothing is saved (a claim
// is chosen and its button read, never pressed). Behind at the end is Morgan's (sign in as Morgan: --only=final-behind).
const fs = require("fs");
const path = require("path");

const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const sheetSays = (p) => p.locator('[role="dialog"]').last().innerText().then((t) => (t ?? "").replace(/\s+/g, " "), () => "");
const sheets = (p) => p.locator('[role="dialog"]:visible').count();
const back = (p) => p.goBack();
const tabOn = (p, key) => p.locator(`[data-league-tab-button="${key}"][aria-selected="true"]`).count().then((n) => n === 1);

module.exports = (ctx) => {
  const W = (k, d) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(ctx.vars[k] ?? d), "utf8"));
    } catch {
      return null;
    }
  };
  const fin = W("finale", ".ui-atlas/glance/world-finale.json");
  const over = W("over", ".ui-atlas/glance/world-over.json");
  const wv = W("waivers", ".ui-atlas/glance/world-waivers.json");
  const run = W("run", ".ui-atlas/glance/world-waivers-run.json");
  const page = (w, id) => (w ? `/show/${w.live.seasonId}/game/${w.live.leagues[id]}` : "/");
  return [
    {
      id: "finale",
      path: page(fin, "finale"),
      title: "The finale next: my winner went home",
      why: "Conor, the night before the finale: his lineup's set, but Lewis (his pick to win) went home in Ep 6.",
      optional: true,
      steps: [
        {
          you: "Look at My team",
          expect: "The finale first, ×2: what my picks are worth and who leads; You said Lewis, went home, pick again; then the picks",
          do: async () => {},
          wait: 1500,
          check: async (p) => {
            const t = await p.locator('[data-mine-panel="finale"]').innerText();
            return /the finale/i.test(t) && /×2/.test(t) && /worth up to/.test(t) && /You said Lewis/.test(t) && /pick again/.test(t) && (await tabOn(p, "mine"));
          },
        },
        { you: "Look under it", expect: "My lineup, its head ×2 too", do: (p) => p.locator('[data-mine-panel="lineup"], [data-mine-panel=""]').last().scrollIntoViewIfNeeded().catch(() => null), check: async (p) => (await p.locator("[data-x2]").count()) >= 2 },
      ],
    },
    {
      id: "final",
      path: page(over, "finale"),
      title: "It's over: who won, and how did I do?",
      why: "Conor after the finale: Sam won; Conor came 5th.",
      optional: true,
      steps: [
        {
          you: "Look at the first screen",
          expect: "Final is the first tab; the header says Final · Sam won · you 5th of 6; the podium, Sam on top",
          do: async () => {},
          wait: 1500,
          check: async (p) => /^Final$/i.test((await p.locator('[data-league-tab-button="mine"]').innerText()).trim()) && /Final · Sam won/.test(await p.locator("[data-final-line]").innerText()) && /you 5th of 6/.test(await says(p)) && /Sam/i.test(await p.locator('[data-podium="1"]').innerText()),
        },
        {
          you: "Look at my season",
          expect: "5th of 6 · 13 pts, the finale dropped me from 4th, my best and worst nights",
          do: (p) => p.locator("[data-your-season]").scrollIntoViewIfNeeded(),
          check: async (p) => {
            const t = await p.locator("[data-your-season]").innerText();
            return /5th of 6/.test(t) && /13 pts/.test(t) && /dropped you to 5th/.test(t) && /Best night/.test(t);
          },
        },
        {
          you: "Read the season's best and my season picks",
          expect: "Sam's +14 the best night; a best call; Rob carried Sam; my Lewis pick out Ep 6",
          do: (p) => p.locator("[data-season-picks]").scrollIntoViewIfNeeded(),
          check: async (p) => /Best night/i.test(await p.locator("[data-season-best]").innerText()) && /Carried/i.test(await p.locator("[data-season-best]").innerText()) && /Lewis: out Ep 6/.test(await p.locator("[data-season-picks]").innerText()),
        },
        {
          you: "Tap Jordan on the podium",
          expect: "You and Jordan",
          do: (p) => p.locator('[data-podium="2"] button').first().click(),
          wait: 900,
          check: async (p) => (await sheets(p)) === 1 && /Jordan/.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "Final again", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await p.locator("[data-final-tab]").count()) === 1 },
      ],
    },
    {
      id: "final-behind",
      path: page(over, "finale"),
      title: "Two behind at the end: nothing spoils",
      why: "Morgan hasn't seen Ep 11 or the finale (sign in as Morgan).",
      optional: true,
      steps: [
        {
          you: "Look at the first screen",
          expect: "No Final, no podium, no result: the behind alert, My team first",
          do: async () => {},
          wait: 1500,
          check: async (p) => (await p.locator("[data-final-tab]").count()) === 0 && (await p.locator("[data-final-line]").count()) === 0 && (await p.locator("[data-behind-alert]").count()) === 1 && !/^Final$/i.test((await p.locator('[data-league-tab-button="mine"]').innerText()).trim()),
        },
      ],
    },
    {
      id: "waivers",
      path: page(wv, "exclusive"),
      title: "Owed a replacement: claim, in order",
      why: "Alexis went home in Ep 5; Conor claims 2nd of 3 and wants a backup.",
      optional: true,
      steps: [
        {
          you: "Look at My team",
          expect: "Alexis went home in Ep 5, Replace Alexis; claims run when, I claim 2nd of 3, and no claim gets me the most points left",
          do: async () => {},
          wait: 1500,
          check: async (p) => {
            const t = await p.locator('[data-waiver-block="owed"]').innerText();
            return /Alexis went home in Ep 5/.test(t) && /Replace Alexis/.test(t) && /2nd of 3/.test(t) && /most points/.test(t);
          },
        },
        {
          you: "Tap Replace Alexis",
          expect: "Replace Alexis: the order in a line, the free castaways by points, nothing chosen yet",
          do: (p) => p.locator("[data-waiver-claim]").click(),
          wait: 2500,
          check: async (p) => /Replace Alexis/i.test(await sheetSays(p)) && /You claim 2nd/.test(await sheetSays(p)) && /Choose who comes in/.test(await sheetSays(p)),
        },
        {
          you: "Tap the first two rings",
          expect: "They say 1st and 2nd, and the button names both: Claim X, then Y",
          do: async (p) => {
            const rings = p.locator('[role="dialog"] [data-ring]');
            await rings.nth(0).click();
            await rings.nth(1).click();
          },
          wait: 500,
          check: async (p) => /1st/.test(await sheetSays(p)) && /2nd/.test(await sheetSays(p)) && /Claim \S+, then \S+/.test(await p.locator("[data-claim-save]").innerText()),
        },
        {
          you: "Tap the first ring again (changed my mind)",
          expect: "It's off; the other becomes 1st; the button names one",
          do: (p) => p.locator('[role="dialog"] [data-ring]').nth(0).click(),
          wait: 400,
          check: async (p) => !/, then/.test(await p.locator("[data-claim-save]").innerText()) && /^Claim \S+$/.test((await p.locator("[data-claim-save]").innerText()).trim()),
        },
        { you: "Phone Back", expect: "My team, still owed (nothing saved)", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 && (await p.locator('[data-waiver-block="owed"]').count()) === 1 },
      ],
    },
    {
      id: "waivers-run",
      path: page(run, "exclusive"),
      title: "Waivers ran: did I get her?",
      why: "The morning after claims ran.",
      optional: true,
      steps: [
        {
          you: "Look at My team",
          expect: "You got <someone>, my choice for Alexis; free agency until when; everyone's moves",
          do: async () => {},
          wait: 1500,
          check: async (p) => /You got/.test(await p.locator('[data-waiver-block="run"]').innerText()) && /for Alexis/.test(await p.locator('[data-waiver-block="run"]').innerText()),
        },
        {
          you: "Tap Everyone's moves",
          expect: "The week in picking order: who got whom, and why",
          do: (p) => p.locator("[data-waiver-run]").click(),
          wait: 900,
          check: async (p) => (await sheets(p)) === 1 && (await p.locator("[data-run-move]").count()) >= 2 && /You got/.test(await sheetSays(p)),
        },
        { you: "Phone Back", expect: "My team again", do: back, wait: 900, check: async (p) => (await sheets(p)) === 0 },
      ],
    },
  ];
};
