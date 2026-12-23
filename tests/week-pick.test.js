// A week's Pick'em, one sheet (the user, 2026-12-06: "it looks like each game has a call needed ... the one spot where they can make
// their picks all at once"; the Who wins form with each game's odds "so someone casual can decide they will just go with the odds").
// The pure parts (src/lib/sports/week-pick.ts): a game's favorite from its line in words, the line by the favorite's own name, your
// pick on one game out of a week's answer (the hub's strip and the cards read it), and the move's words counted by game
// (answers.ts sheetMoveText: one pick of seven used to clear the move). No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const W = jiti("../src/lib/sports/week-pick.ts");

const sides = [
  { id: "21", short: "Eagles", name: "Philadelphia Eagles", abbreviation: "PHI" },
  { id: "20", short: "Jets", name: "New York Jets", abbreviation: "NYJ" },
];

test("the favorite: the side its line names, by abbreviation or name, and by how much", () => {
  assert.deepEqual(W.favoriteOf({ line: "PHI by 2.5", sides }), { side: "21", by: "2.5" });
  assert.deepEqual(W.favoriteOf({ line: "Jets by 3", sides }), { side: "20", by: "3" });
  assert.deepEqual(W.favoriteOf({ line: "nyj by 10", sides }), { side: "20", by: "10" });
});

test("a toss-up is even; no line, or one naming neither side, is no favorite", () => {
  assert.equal(W.favoriteOf({ line: "Even", sides }), "even");
  assert.equal(W.favoriteOf({ line: null, sides }), null);
  assert.equal(W.favoriteOf({ line: "DAL by 3", sides }), null);
  assert.equal(W.favoriteOf({ line: "O/U 44.5", sides }), null);
  assert.equal(W.favoriteOf(null), null);
});

test("the line by the favorite's own name, as a fan says it", () => {
  assert.equal(W.lineByName({ line: "PHI by 2.5", sides }), "Eagles by 2.5");
  assert.equal(W.lineByName({ line: "Even", sides }), "Even");
  assert.equal(W.lineByName({ line: "DAL by 3", sides }), "DAL by 3");
  assert.equal(W.lineByName({ line: null, sides }), null);
});

test("your pick on one game: a week's answer is { game: side }, ranked ones { game: { answer } }; any other names the side", () => {
  const teams = new Set(["21", "20"]);
  assert.equal(W.pickOn([{ g1: "20", g2: "7" }], "g1", teams), "20");
  assert.equal(W.pickOn([{ g1: { answer: "21", confidence: 5 } }], "g1", teams), "21");
  assert.equal(W.pickOn([{ g2: "21" }], "g1", teams), null, "another game's pick isn't this one's");
  assert.equal(W.pickOn(["21"], "g1", teams), "21", "a one-game Pick'em's side");
  assert.equal(W.pickOn([["20"]], "g1", teams), "20");
  assert.equal(W.pickOn([], "g1", teams), null);
});

test("a pick is in: a side, or a ranked { answer }", () => {
  assert.equal(W.picked("21"), true);
  assert.equal(W.picked({ answer: "21", confidence: 1 }), true);
  assert.equal(W.picked({ confidence: 1 }), false);
  assert.equal(W.picked(""), false);
  assert.equal(W.picked(null), false);
});

test("each side's pickers of a game: from everyone's answers (as the server cuts them), yours first, ranked ones too", () => {
  const people = [
    { playerId: "p1", userId: "u1", name: "You", you: true, answer: { g1: "21" } },
    { playerId: "p2", userId: "u2", name: "Riley", you: false, answer: { g1: "20", g2: "7" } },
    { playerId: "p3", userId: null, name: "Bot", you: false, answer: { g1: { answer: "21", confidence: 3 } } },
    { playerId: "p4", userId: "u4", name: "Sam", you: false, answer: { g2: "8" } },
  ];
  const m = W.pickersIn(people, "g1");
  assert.deepEqual(m.get("21"), [{ id: "u1", name: "You", you: true }, { id: "p3", name: "Bot", you: false }]);
  assert.deepEqual(m.get("20"), [{ id: "u2", name: "Riley", you: false }]);
  assert.equal(W.pickersIn(people, "g9").size, 0);
});

test("the move's words: a week's picks counted by game, never one question", () => {
  const { sheetMoveText } = jiti("../src/lib/server/answers.ts");
  const base = { episode: 13, of: 1, answered: 0, closesAt: null, behind: null, finale: false };
  assert.equal(sheetMoveText({ ...base, picks: { of: 14, picked: 0 } }), "Make your picks (14 games)");
  assert.equal(sheetMoveText({ ...base, picks: { of: 14, picked: 3 } }), "Finish your picks (11 to go)");
  assert.equal(sheetMoveText({ ...base, of: 3 }), "Answer 3 questions");
  assert.equal(sheetMoveText({ ...base, of: 3, answered: 1 }), "Answer 2 more (1 of 3 answered)");
  // Lane 5 (C37): a ranking, season calls, and a bank's bonus bets in the small line, never the title.
  assert.equal(sheetMoveText({ ...base, of: 1, ask: "Rank who goes, surest first", rank: true }), "Rank who goes home");
  assert.equal(sheetMoveText({ ...base, of: 3, once: true }), "Make your 3 season calls");
  assert.equal(sheetMoveText({ ...base, of: 1, bank: { balance: 500, staked: 0, bonus: 100 } }), "Place your bets (100 bonus bets)");
  assert.equal(sheetMoveText({ ...base, of: 1, answered: 1, bank: { balance: 500, staked: 60, bonus: 100, left: 40 } }), "Bets placed (40 bonus bets left)");
});

test("a week's picks as they came out (lane 6 part 54: the reveal said \"Answered\"): right of picked, a called-off game in neither", () => {
  const g = (status, a, b) => ({ status, sides: [{ id: "a", score: a }, { id: "b", score: b }] });
  const games = new Map([["1", g("final", 27, 24)], ["2", g("final", 20, 23)], ["3", g("in", 7, 3)], ["4", g("off", 0, 0)], ["5", g("final", 10, 10)]]);
  assert.deepEqual(W.picksRight({ 1: "a", 2: { answer: "a" }, 3: "a", 4: "a", 5: "a" }, games), { right: 1, of: 4 });
  assert.deepEqual(W.picksRight({ 1: "a", 2: "b" }, games), { right: 2, of: 2 });
  assert.deepEqual(W.picksRight(null, games), { right: 0, of: 0 });
  assert.deepEqual(W.picksRight({ 1: null }, games), { right: 0, of: 0 });
});
