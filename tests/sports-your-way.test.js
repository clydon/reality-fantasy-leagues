// A sport's game made your way (src/lib/sports/your-way.ts; round e3x, PLAN-e2e-games.md row 28): the stat games (most touchdowns,
// most yards), which position groups a scoring can score (a fantasy table leaves defenders out; touchdowns leave kickers and team
// defenses out too), the positions a draft can ask for, and the words. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/sports/your-way.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const football = jiti("../src/lib/sports/defaults/football.json");

const nfl = sportOf("football/nfl");
const halfPpr = football.specs.short.spec.score.points;

test("a fantasy table scores offense, kickers and team defenses, never a linebacker", () => {
  assert.ok(halfPpr, "the football defaults' short draft has its points");
  assert.deepEqual(W.scoringGroups(nfl, halfPpr), ["offense", "kicking", "team"]);
});

test("most touchdowns and most yards: offense only; a quarterback's passing is an added stat", () => {
  const [td, yds] = W.statGames(nfl);
  assert.equal(td.id, "touchdowns");
  assert.deepEqual(Object.keys(td.points).sort(), ["FRTD", "RECTD", "RETTD", "RTD"]);
  assert.equal(td.also.key, "PTD");
  assert.deepEqual(W.scoringGroups(nfl, td.points), ["offense"]);
  assert.equal(yds.id, "yards");
  assert.deepEqual(W.scoringGroups(nfl, yds.points), ["offense"]);
  assert.equal(W.statGameOf(nfl, td.points).id, "touchdowns");
  assert.equal(W.statGameOf(nfl, { ...td.points, PTD: 1 }).id, "touchdowns");
  assert.equal(W.statGameOf(nfl, halfPpr), null);
});

test("the positions a draft can ask for follow what scores", () => {
  assert.deepEqual(W.needPositions(nfl, halfPpr).map((p) => p.value), ["QB", "RB", "WR", "TE", "W/R", "W/R/T", "PK", "DEF"]);
  assert.deepEqual(W.needPositions(nfl, W.statGames(nfl)[0].points).map((p) => p.value), ["QB", "RB", "WR", "TE", "W/R", "W/R/T"]);
  // The flexes come from football's defaults (Sleeper's WR RB Flex, Yahoo's W/R/T), named by what they take.
  const flex = W.needPositions(nfl, halfPpr).filter((p) => p.takes);
  assert.deepEqual(flex.map((p) => p.label), ["RB/WR flex", "RB/WR/TE flex"]);
});

test("needs and their words", () => {
  const order = ["QB", "RB", "WR", "TE", "PK", "DEF"];
  const counts = { QB: 1, WR: 2, DEF: 1 };
  const offered = W.needPositions(nfl, halfPpr);
  assert.deepEqual(W.needsOf(counts, offered), [{ of: "position", value: "QB", n: 1 }, { of: "position", value: "WR", n: 2 }, { of: "position", value: "DEF", n: 1 }]);
  assert.deepEqual(W.needCounts(W.needsOf(counts, offered)), counts);
  // A flex is its values, named by its slot.
  const withFlex = W.needsOf({ QB: 1, "W/R": 1 }, offered);
  assert.deepEqual(withFlex[1], { of: "position", label: "W/R", values: ["WR", "RB", "FB"], n: 1 });
  assert.deepEqual(W.needCounts(withFlex), { QB: 1, "W/R": 1 });
  assert.equal(W.positionWords({ QB: 1, "W/R": 1 }, offered.map((p) => p.value)), "a quarterback and a flex (a back or a receiver)");
  assert.equal(W.positionWords(counts, order), "a quarterback, two receivers and a defense");
  assert.equal(W.positionWords({ WR: 1, RB: 1 }, order), "a running back and a receiver");
});

test("the positions that can score: a lineup's, in a group the points score (no lineman, long snapper or punter)", () => {
  assert.deepEqual(W.scoringPositions(nfl, halfPpr).sort(), ["DEF", "FB", "PK", "QB", "RB", "TE", "WR"]);
  assert.deepEqual(W.scoringPositions(nfl, W.statGames(nfl)[0].points).sort(), ["FB", "QB", "RB", "TE", "WR"]);
});

test("hockey's skating is forwards' and defense's both: a table with a goalie's stats drafts from everyone, never the goalies alone", () => {
  // The NHL live test (2026-12-21): the game-night draft's table (goals, assists, saves, wins) counted 4 players in Capitals at
  // Maple Leafs, the two teams' goalies, as skating said nothing (two owners) and goaltending said goalies.
  const nhl = sportOf("hockey/nhl");
  const hockey = jiti("../src/lib/sports/defaults/hockey.json");
  const draft = hockey.specs.short.spec.score.points;
  assert.equal(W.scoringGroups(nhl, draft), null);
  assert.deepEqual(W.scoringPositions(nhl, draft).sort(), ["C", "D", "G", "LW", "RW"]);
  // Points alone (goals and assists): the skaters, no goalie.
  assert.deepEqual(W.scoringGroups(nhl, { G: 1, A: 1 }), ["forwards", "defense"]);
  // Football's returns stay quiet: offense is in by its own stats, so a fantasy table never lets in a linebacker.
  assert.deepEqual(W.scoringGroups(nfl, halfPpr), ["offense", "kicking", "team"]);
});
