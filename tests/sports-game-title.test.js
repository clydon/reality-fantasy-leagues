// A sports game's title (src/lib/sports/game-title.ts; decisions.md 2026-11-30): kicked by what it's about, titled by a given name or
// its question, never the season it's filed under.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportsTitle, builtName } = jiti("../src/lib/sports/game-title.ts");

const names = { 12: { long: "Cardinals at 49ers, Week 12", short: "Cardinals at 49ers" } };
const base = { from: 12, to: 12, names, season: "49ers, 2026 season", league: "NFL", ask: "Who wins?" };

test("one game, its name built: the game and the league's week, then its question, the kind under it", () => {
  assert.deepEqual(sportsTitle({ ...base, name: "Pick'em · Cardinals at 49ers, Week 12" }), { kicker: "Cardinals at 49ers · NFL Week 12", title: "Who wins?", label: "Pick'em" });
  assert.deepEqual(sportsTitle({ ...base, name: "Over/under · 2nd half · Cardinals at 49ers, Week 12", ask: "Over or under 47.5 points in the 2nd half?" }).label, "Over/under · 2nd half");
});

test("a name someone gave is the title, whatever it's on", () => {
  assert.deepEqual(sportsTitle({ ...base, name: "Sunday Night Showdown" }), { kicker: "Cardinals at 49ers · NFL Week 12", title: "Sunday Night Showdown", label: null });
  assert.equal(builtName("Sunday Night Showdown"), false);
  assert.equal(builtName("Pick'em · Cardinals at 49ers, Week 12"), true);
});

test("several questions: the kind is the title", () => {
  assert.deepEqual(sportsTitle({ ...base, name: "Prop sheet · Cardinals at 49ers, Week 12", ask: null }), { kicker: "Cardinals at 49ers · NFL Week 12", title: "Prop sheet", label: null });
});

test("a team's season: the team, then the league's season; never the filing name alone", () => {
  assert.deepEqual(sportsTitle({ ...base, from: 1, to: null, name: "Season league", ask: null }), { kicker: "49ers · NFL 2026 season", title: "Season league", label: null });
  assert.equal(sportsTitle({ ...base, from: 1, to: null, name: "Season league", ask: null, league: null }).kicker, "49ers · 2026 season");
});
