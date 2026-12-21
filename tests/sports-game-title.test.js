// A sports game's title (src/lib/sports/game-title.ts; decisions.md 2026-11-30): kicked by what it's about, titled by a given name or
// its question, never the season it's filed under.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportsTitle, builtName, sportsOn, sportsListName, byMatchup } = jiti("../src/lib/sports/game-title.ts");

const names = { 12: { long: "Cardinals at 49ers, Week 12", short: "Cardinals at 49ers" } };
const base = { from: 12, to: 12, names, season: "49ers, 2026 season", league: "NFL", ask: "Who wins?" };

test("one game, its name built: the game and the league's week, then its question, the kind under it", () => {
  assert.deepEqual(sportsTitle({ ...base, name: "Pick'em · Cardinals at 49ers, Week 12" }), { kicker: "Cardinals at 49ers · NFL Week 12", title: "Who wins?", label: "Pick'em" });
  assert.deepEqual(sportsTitle({ ...base, name: "Over/under · 2nd half · Cardinals at 49ers, Week 12", ask: "Over or under 47.5 points in the 2nd half?" }).label, "Over/under · 2nd half");
  // Lane 6 part 22: a question of several picks is how you play: the kind titles it, the question under it.
  assert.deepEqual(sportsTitle({ ...base, name: "Pick a few · Cardinals at 49ers, Week 12", ask: "Pick three: who has the most receiving yards?", pick: 3 }), { kicker: "Cardinals at 49ers · NFL Week 12", title: "Pick a few", label: "Pick three: who has the most receiving yards?" });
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

// BACKLOG 305: a made game in a list, by its kind and what it's on, never the season it's filed under.
test("in a list: one game is its teams and its week; a season is every game of its team; a run, how many", () => {
  const on = sportsOn({ from: 12, to: 12, names, season: "49ers, 2026 season", count: 17 });
  assert.deepEqual(on, { what: "Cardinals at 49ers", when: "Week 12" });
  assert.equal(sportsListName("Pick'em · Cardinals at 49ers, Week 12", on), "Pick'em · Cardinals at 49ers");
  assert.equal(sportsListName("Over/under · 2nd half · Cardinals at 49ers, Week 12", on), "Over/under · 2nd half · Cardinals at 49ers");
  assert.equal(sportsListName("Sunday Night Showdown", on), "Sunday Night Showdown · Cardinals at 49ers");
  assert.deepEqual(sportsOn({ from: 1, to: null, names, season: "49ers, 2026 season", count: 17 }), { what: "Every 49ers game", when: null });
  assert.deepEqual(sportsOn({ from: 5, to: 17, names, season: "49ers, 2026 season", count: 17 }), { what: "Every 49ers game", when: null });
  assert.deepEqual(sportsOn({ from: 12, to: 14, names, season: "49ers, 2026 season", count: 17 }), { what: "3 49ers games", when: null });
  // A season of the league's own (a slate, a matchup): its own name.
  assert.deepEqual(sportsOn({ from: 3, to: 3, names: null, season: "NFL 2026", count: 18 }), { what: "NFL 2026", when: null });
  assert.equal(sportsListName("Pick'em", null), "Pick'em");
});

test("the games sharing a couch's rules, grouped by the matchup they're on, each by its kind (lane 6 part 29)", () => {
  const on = (k) => `${k} · Eagles at Jets, Week 12`;
  assert.deepEqual(byMatchup([on("Call it"), on("More than 41 points?"), on("A draft"), "Couch Cup", "Pick'em · Bills at Chiefs, Week 12"]), ["Eagles at Jets · Call it, More than 41 points?, A draft", "Bills at Chiefs · Pick'em", "Couch Cup"]);
  // A second of a kind keeps its maker (part 28); four matchups say the fourth's count.
  assert.deepEqual(byMatchup([on("A draft"), on("Riley's draft")]), ["Eagles at Jets · A draft, Riley's draft"]);
  const four = ["Bills at Chiefs", "Eagles at Jets", "Cowboys at Giants", "Bears at Lions"].flatMap((m) => [`Call it · ${m}, Week 12`, `A draft · ${m}, Week 12`]);
  assert.deepEqual(byMatchup(four).at(-1), "and 2 more games");
});
