// Every tab of a show's season games on the league page (show-games-build.md), for a check before a push on a restored copy of
// production (a seat lent) or on any test world: each game's page opens, each of its tabs shows something and no error screen.
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/league-pages-copy.js --base=<server on the copy>
//        --lend=<username> --db=restore_<name> --var=season:<season id> --var=games:<league id>,<league id>,...
//        [--out=<a folder outside the repo: a copy's screenshots hold real people's data>]
// Read only: it opens tabs and reads them, never presses a move.
const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const broken = /Something went wrong|Application error|Unhandled Runtime Error|couldn.t load|NaN|undefined/i;

module.exports = (ctx) => {
  const S = ctx.vars.season;
  const games = (ctx.vars.games || "").split(",").filter(Boolean);
  return games.map((id, i) => ({
    id: `game-${i + 1}`,
    path: `/show/${S}/game/${id}`,
    title: `Game ${i + 1}'s page, every tab`,
    why: "Before a push: the real games on the new page, nothing broken.",
    steps: [
      { you: "Look at the page", expect: "The league page: the header's line and its tabs, nothing broken", do: async () => {}, wait: 2500, full: true, check: async (p) => (await p.locator("[data-league-tab-button]").count()) >= 2 && !broken.test(await says(p)) },
      ...[1, 2, 3, 4].map((n) => ({
        you: `Tap tab ${n + 1}`,
        expect: "That tab's content, nothing broken (a page with fewer tabs ends here)",
        optional: true,
        full: true,
        wait: 2000,
        do: async (p) => {
          const t = p.locator("[data-league-tab-button]").nth(n);
          if (!(await t.count())) throw new Error("no such tab");
          await t.click();
        },
        check: async (p) => !broken.test(await says(p)) && (await says(p)).length > 200,
      })),
    ],
  }));
};
