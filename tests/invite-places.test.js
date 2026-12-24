// What an invitation asks, and what it saves (src/new/welcome/places.ts): a show at where you are in it, a sport live.
const test = require("node:test");
const assert = require("node:assert/strict");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": require("path").join(__dirname, "..", "src") } });
const { asksFar, placesOf } = jiti("../src/new/welcome/places.ts");

const survivor = { seasonId: "s", aired: 12 };
const soon = { seasonId: "t", aired: 0 };
const nfl = { seasonId: "n", aired: 15, sportsLeague: "football/nfl" };

test("nobody's asked how far they are in a sport, or in a show that hasn't begun", () => {
  assert.deepEqual(asksFar([nfl]), []);
  assert.deepEqual(asksFar([survivor, nfl, soon]).map((s) => s.seasonId), ["s"]);
});

test("a show's kept at where they said, never past what's out; a sport's league is followed, with no place in it", () => {
  assert.deepEqual(placesOf([nfl], {}), { follows: [], leagues: [{ league: "football/nfl" }] });
  assert.deepEqual(placesOf([survivor, nfl, soon, { ...nfl, seasonId: "team" }], { s: 40 }), {
    follows: [{ seasonId: "s", seenThrough: 12 }, { seasonId: "t", seenThrough: 0 }],
    leagues: [{ league: "football/nfl" }],
  });
});
