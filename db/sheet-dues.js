// What's still to answer in somebody's games (a sheet of questions, bets, a round of trivia, Weekly Calls), for the hourly reminder job: read by
// the app's own code (src/lib/server/answers.ts questionMoves, calls.ts weeklyCallMoves), so a reminder never says something Home doesn't. Their
// answers aren't in a game's state, so the job never saw them, and somebody who plays a Prediction Sheet and forgets was never told (BACKLOG 860).
//
// The app's modules are TypeScript, loaded with jiti (as the tests and scripts/dev-test/in-process.js load them), and only when a game that asks
// questions has an episode about to air: most runs never load them. They bring a connection pool of their own: close() at the end of a run.
const path = require("path");

let app = null;
function load() {
  if (app) return app;
  const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@db": __dirname, "@": path.join(__dirname, "..", "src") } });
  app = {
    questionMoves: jiti("../src/lib/server/answers.ts").questionMoves,
    weeklyCallMoves: jiti("../src/lib/server/calls.ts").weeklyCallMoves,
    pool: jiti("../src/lib/server/pool.ts").pool,
  };
  return app;
}

/** sheetDues, its modules loaded first: throws here, once, if they won't. */
function reader() {
  load();
  return sheetDues;
}

/** What `userId` has still to answer in `games` ({ leagueId, name, seasonId }), as Home lists it. `states`: each game's, by its id. */
async function sheetDues(userId, games, states, now) {
  const { questionMoves, weeklyCallMoves } = load();
  const [sheets, calls] = await Promise.all([questionMoves({ id: userId }, games, states, now), weeklyCallMoves(userId, games, states, now)]);
  return [...sheets, ...calls];
}

const close = async () => {
  if (app) await app.pool.end().catch(() => {});
  app = null;
};

module.exports = { reader, sheetDues, close };
