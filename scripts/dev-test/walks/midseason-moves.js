// Midseason moves you can't miss (PLAN-e2e-games.md, E3's coverage map; the user, 2026-12-10: "my one user joanna has a nearly
// empty roster because she never knew she could swap players"): one seat's surfaces as they stand mid-season, read for whether each
// names the open move (somebody to replace, swaps left) and when it closes. Read only: it opens the pages and the pick's sheet, it
// never saves a claim.
//   node scripts/dev-test/walk-app.js --walk=scripts/dev-test/walks/midseason-moves.js --base=<server>
//        [--lend=<username> --db=restore_<name>] [--user=<zt user> --pass=zt-pass-12345]
//        --var=season:<season id> --var=game:<league id> [--var=name:<the game's title, as its row says it>] [--out=<a folder outside the repo>]
// On a restored copy of production the shots hold real people's data: keep --out outside the repo (the default is the temp folder).
const says = (p) => p.locator("main, body").first().innerText().then((t) => (t ?? "").replace(/\s+/g, " "));
const broken = /Something went wrong|Application error|Unhandled Runtime Error|couldn.t load|NaN|undefined/i;
// The words a surface uses for an open midseason move: somebody to replace or a swap to make, and its close.
const MOVE = /replace|waiver|claim|pick ?up|add\/drop|owed|fill (a|\d+) spots?|spots? to fill/i;
const CLOSE = /claims run|run[s]? (mon|tue|wed|thu|fri|sat|sun)|(due|by) (mon|tue|wed|thu|fri|sat|sun)|until|closes|locks?|before/i;

module.exports = (ctx) => {
  const { season, game } = ctx.vars;
  const look = (id, title, path, why, extra = []) => ({
    id,
    title,
    path,
    why,
    steps: [
      {
        you: `Open ${title}`,
        expect: "The open move named (a replacement owed or a window open) with when it closes",
        wait: 3500,
        full: true,
        // A first visit compiles the page: wait for the network to settle, not for one element every page may not have.
        do: async (p) => p.waitForLoadState("networkidle", { timeout: 90000 }),
        check: async (p) => {
          const t = await says(p);
          return !broken.test(t) && MOVE.test(t) && CLOSE.test(t);
        },
      },
      ...extra,
    ],
  });
  return [
    look("home", "Home", "/home", "Where a person lands: does anything say a move is open in one of their games?"),
    look("tonight", "Tonight", `/show/${season}`, "The show's night: the strip at the top is where a due move lives."),
    look("game", "The game page", `/show/${season}/game/${game}`, "My team: who's out, the replacement card, the lineup's empty spots."),
    look("pick", "Pick someone new", `/show/${season}/game/${game}?moves=replace&game=${game}`, "The faces over the game's page: who's out, everybody you could have, by when, and who you get if you don't."),
  ];
};
