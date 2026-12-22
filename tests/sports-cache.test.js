// The sports cache (src/lib/server/sports/cache.ts withCache) in front of a provider: every method the provider has, the wrapped one
// has too. Lane 6 part 41: it left out `plays`, so finals.ts keepPlays (which asks `p.plays` and quietly does nothing without it) never
// kept a part game's plays, and a "1st half" question went back to unsettled once its game was final.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { withCache } = jiti("../src/lib/server/sports/cache.ts");

test("the cache keeps every method of the provider it wraps, a final's plays passed through", async () => {
  const plays = [{ id: "p1", period: 1, at: 0, score: { a: 7, b: 0 } }];
  const stub = { id: "espn", name: "ESPN" };
  for (const m of ["leagues", "find", "eventsOn", "eventsIn", "calendar", "schedule", "standings", "teams", "roster", "depthChart", "gameList", "boxScore", "game", "leaders", "teamSeason", "gameLog"]) stub[m] = async () => null;
  stub.plays = async (league, event) => (league === "football/nfl" && event === "401" ? plays : null);
  const wrapped = withCache(stub, { prefix: "zt-test:" });
  const missing = Object.keys(stub).filter((k) => typeof stub[k] === "function" && typeof wrapped[k] !== "function");
  assert.deepEqual(missing, [], "every method kept");
  assert.deepEqual(await wrapped.plays("football/nfl", "401"), plays, "plays passed through, not cached");
  const bare = withCache({ ...stub, plays: undefined }, { prefix: "zt-test:" });
  assert.equal(bare.plays, undefined, "a provider without plays: none");
});
