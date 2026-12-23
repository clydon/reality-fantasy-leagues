// A week's Pick'em counted as it goes and what must happen for you to win it (src/lib/sports/slate-standings.ts; the general
// redesign's piece 2): points from the finals you've seen, places shared when level, and each of the outlook's forms. No server, no
// database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { tally, outlook } = jiti("../src/lib/sports/slate-standings.ts");

const game = (id, result = null) => ({ id, sides: [`${id}a`, `${id}h`], result });
const person = (id, picks, you = false) => ({ id, name: id, you, picks });

test("the count: a point a right pick among the finals, a void game for nobody, level people share a place", () => {
  const games = [game("g1", "g1h"), game("g2", "void"), game("g3")];
  const t = tally([person("Riley", { g1: "g1h", g2: "g2a" }), person("Alex", { g1: "g1h" }, true), person("Sam", { g1: "g1a" })], games);
  assert.deepEqual(t.map((r) => [r.name, r.points, r.place, r.tied]), [["Alex", 1, 1, true], ["Riley", 1, 1, true], ["Sam", 0, 3, false]]);
});

test("over: your place and who you tied", () => {
  const o = outlook([person("Alex", { g1: "g1h" }, true), person("Riley", { g1: "g1h" })], [game("g1", "g1h")]);
  assert.deepEqual(o, { kind: "over", place: 1, tiedWith: ["Riley"], winner: null });
});

test("clinched, up to you, you need, you can, out of reach", () => {
  // Two ahead with one left: clinched.
  assert.equal(outlook([person("Alex", { g1: "g1h", g2: "g2h" }, true), person("Riley", { g1: "g1a", g2: "g2a" })], [game("g1", "g1h"), game("g2", "g2h"), game("g3")]).kind, "clinched");
  // Level, two left, Riley picked the other way in both: whoever's picks come in wins; yours right is enough, so it's up to you.
  const control = outlook([person("Alex", { g1: "g1h", g2: "g2h" }, true), person("Riley", { g1: "g1a", g2: "g2a" })], [game("g1"), game("g2")]);
  assert.equal(control.kind, "control");
  // One behind, one left, you picked it and Riley didn't: you need it (it's also yours, so up to you: 1 game).
  const need = outlook([person("Alex", { g2: "g2h" }, true), person("Riley", { g1: "g1h" })], [game("g1", "g1h"), game("g2")]);
  assert.equal(need.kind, "control");
  // One behind, one left that you didn't pick but Riley did: you need the other team to win.
  const needTeam = outlook([person("Alex", {}, true), person("Riley", { g1: "g1h", g2: "g2h" })], [game("g1", "g1a"), game("g2")]);
  assert.deepEqual(needTeam, { kind: "need", teams: [{ game: "g2", side: "g2a" }] });
  // Two behind, one left: out of reach, best you can do is 2nd.
  assert.deepEqual(outlook([person("Alex", {}, true), person("Riley", { g1: "g1h", g2: "g2h" })], [game("g1", "g1h"), game("g2", "g2h"), game("g3")]), { kind: "out", best: 2 });
  // One behind, one left you both picked the same way: near enough by number, so it says why (lane 6 part 65).
  assert.deepEqual(outlook([person("Alex", { g2: "g2h" }, true), person("Riley", { g1: "g1h", g2: "g2h" }), person("Sam", { g1: "g1h", g2: "g2a" })], [game("g1", "g1h"), game("g2")]), { kind: "out", best: 2, same: true });
});

test("someone not playing hears who leads; a week with too many games open is too early to say", () => {
  const lead = outlook([person("Riley", { g1: "g1h" }), person("Sam", {})], [game("g1", "g1h"), game("g2")]);
  assert.deepEqual(lead, { kind: "leader", names: ["Riley"], by: 1, left: 1 });
  const many = Array.from({ length: 15 }, (_, i) => game(`g${i}`));
  assert.equal(outlook([person("Alex", {}, true), person("Riley", {})], many).kind, "early");
});

test("each team's chance from the line: football and basketball, even, and none for other sports", () => {
  const { chanceFromLine } = jiti("../src/lib/sports/slate-standings.ts");
  assert.deepEqual(chanceFromLine("football/nfl", "home", 3), [41, 59]);
  assert.deepEqual(chanceFromLine("football/nfl", "away", 7), [70, 30]);
  assert.deepEqual(chanceFromLine("basketball/nba", "even", 0), [50, 50]);
  assert.equal(chanceFromLine("baseball/mlb", "home", 1.5), null);
});
