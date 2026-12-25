// Who's won (src/lib/game/whos-won.ts) from made-up couch standings, as the couch's read makes it (src/lib/server/couch-hub.ts): for the tests that
// know a game by its table. `header`: a season's, a show's by default. `how`: a game's, by its id, as the engine says it ("won by 6 points").
const path = require("path");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const { wonAgain } = jiti("../../src/lib/game/couch-standings.ts");
const { wonOf } = jiti("../../src/lib/game/whos-won.ts");
const { wonInOf } = jiti("../../src/lib/server/whos-won.ts");

/** A show's season as its header says it, from a game's label ("Survivor 51"). */
const headerOf = (g, over = {}) => {
  const m = /^(.*?)(?: (\d+))?$/.exec(g.label);
  return { seasonId: g.seasonId, seasonNumber: m[2] ? Number(m[2]) : null, seasonCalled: null, seasonName: null, episodeCount: 13, premiereDate: null, show: { name: m[1], artUrl: null, backdropUrl: null, terms: { episode: "Episode" } }, ...over };
};
/** `day`: when a game's last episode aired, by its id (the later the id in the list, the older, without one). */
function wonFrom(games, people, { header = headerOf, day = {}, how = {}, madeAt } = {}) {
  const twice = wonAgain(games.filter((g) => g.ended));
  return wonOf(
    games.flatMap((g, i) => wonInOf({ from: 1, ...g }, header(g), { airAt: day[g.leagueId] ?? new Date(Date.UTC(2026, 11, 20 - i)).toISOString(), madeAt, how: how[g.leagueId] ?? null, twice: twice.has(g.leagueId) }) ?? []),
    people
  );
}
module.exports = { headerOf, wonFrom };
