// A call that opens late (`opens: { last }`, "Who wins?" once you've seen the episode before the finale) on a game's page, as one
// seat sees it: before it opens (nothing due, nothing of it on the page) or after (it's the move: its strip opens it in a sheet).
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/finale-opens.js --base=<server> [--lend=<username> --db=restore_<name>]
//        --var=season:<season id> --var=game:<league id> --var=state:later|open [--var=ask:Who wins?] [--out=<a folder outside the repo>]
// Move the lent seat's mark between runs (league_memberships.results_seen_through, on the copy only) to see both sides.
// Read only: it opens the page, its tabs and the answers; it never saves an answer.
const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const broken = /Something went wrong|Application error|Unhandled Runtime Error|couldn.t load|NaN|undefined/i;

module.exports = (ctx) => {
  const { season, game } = ctx.vars;
  const ask = ctx.vars.ask || "Who wins?";
  const later = (ctx.vars.state || "later") === "later";
  return [
    {
      id: later ? "before-it-opens" : "once-open",
      path: `/show/${season}/game/${game}`,
      title: later ? "Before the call opens" : "Once the call has opened",
      why: later ? "It shouldn't ask anything of you yet, and should say when it opens." : "It's the move now, answerable on the page.",
      steps: [
        {
          you: "Look at My team",
          expect: later ? `Nothing due, and no "${ask}" yet` : `"${ask}" as the move on the page`,
          wait: 3000,
          full: true,
          // A first visit compiles the page: wait for its tabs, not a fixed time.
          do: async (p) => p.locator("[data-league-tab-button]").first().waitFor({ timeout: 90000 }),
          check: async (p) => {
            const t = await says(p);
            if (broken.test(t) || (await p.locator("[data-league-tab-button]").count()) < 2) return false;
            // Open: the move's strip names it (a move opens in its sheet, as every move does).
            return later ? (await p.locator("[data-question-status=open]").count()) === 0 && !t.includes(ask) : t.toLowerCase().includes(ask.toLowerCase());
          },
        },
        ...(later
          ? []
          : [
              {
                you: `Tap the "${ask}" strip`,
                expect: "Its sheet, the call open to answer with who's still in",
                wait: 2500,
                do: async (p) => p.getByText(new RegExp(ask.replace(/[?]/g, "\?"), "i")).first().click(),
                check: async (p) => (await p.locator("[data-question-status=open]").count()) > 0,
              },
            ]),
        ...[1, 2, 3, 4].map((n) => ({
          you: `Tap tab ${n + 1}`,
          expect: "That tab, nothing broken, nothing open to answer before it opens",
          optional: true,
          full: true,
          wait: 2000,
          do: async (p) => {
            const tab = p.locator("[data-league-tab-button]").nth(n);
            if (!(await tab.count())) throw new Error("no such tab");
            await tab.click();
          },
          check: async (p) => !broken.test(await says(p)) && (!later || (await p.locator("[data-question-status=open]").count()) === 0),
          // (tabs after the sheet: Escape closes it first)
          ...(later ? {} : { do: async (p) => { await p.keyboard.press("Escape"); const tab = p.locator("[data-league-tab-button]").nth(n); if (!(await tab.count())) throw new Error("no such tab"); await tab.click(); } }),
        })),
      ],
    },
  ];
};
