// The people of a game at any size (src/lib/game/people-named.ts, lane 7 part 18): who's named in a sentence, how a team is called, and which
// six of twelve a glance's list shows, you always one of them.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { arrivedWords, facesShown, someNamed, teamNamed, rowsShown } = jiti("../src/lib/game/people-named.ts");
const W = jiti("../src/lib/game/pool-words.ts");

test("three are named, more are counted, all of them are everyone", () => {
  assert.equal(someNamed(["Sam"]), "Sam");
  assert.equal(someNamed(["You", "Sam"]), "You and Sam");
  assert.equal(someNamed(["You", "Sam", "Jo"], 3), "You, Sam and Jo", "three are never everyone: they fit");
  assert.equal(someNamed(["You", "Sam", "Jo", "Theo"]), "You, Sam and 2 more");
  assert.equal(someNamed(["You", "Sam", "Jo", "Theo"], 4), "everyone");
  assert.equal(someNamed(["You", "Sam", "Jo", "Theo"], 4, "Everyone"), "Everyone");
});

test("somebody who's just joined: the game they came for, else what to ask them, and nobody here for a sport is asked what they're watching", () => {
  assert.equal(arrivedWords("Kit", ["Week 16 picks"], true), "Kit’s in Week 16 picks.");
  assert.equal(arrivedWords("Kit", ["Week 16 picks", "Pool Party"], false), "Kit’s in Week 16 picks and Pool Party.");
  assert.equal(arrivedWords("Kit", [], true), "Say hi.");
  assert.equal(arrivedWords("Kit", [], false), "Say hi, and ask them what they’re watching.");
});

test("a couch team is its people till there are four of them", () => {
  assert.equal(teamNamed(["You", "Riley"]), "You and Riley");
  assert.equal(teamNamed(["Jordan", "Sam", "Jo"]), "Jordan, Sam and Jo");
  assert.equal(teamNamed(["you", "Riley", "Theo", "Dana"]), "Your team");
  assert.equal(teamNamed(["Jordan", "Sam", "Jo", "Omar"]), "Jordan's team");
});

test("six rows of twelve: who leads and where you are, wherever you are", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => i + 1);
  const at = (you) => rowsShown(twelve, (x) => x === you);
  assert.deepEqual(at(1), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(at(5), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(at(6), [1, 2, 3, 5, 6, 7]);
  assert.deepEqual(at(7), [1, 2, 3, 6, 7, 8]);
  assert.deepEqual(at(12), [1, 2, 3, 10, 11, 12]);
  assert.deepEqual(rowsShown(twelve, () => false), [1, 2, 3, 4, 5, 6], "a watcher: the top six");
  assert.deepEqual(rowsShown([1, 2, 3, 4], (x) => x === 4), [1, 2, 3, 4]);
});

test("a list with less room still says who leads and where you are", () => {
  const five = [1, 2, 3, 4, 5];
  const at = (you, most) => rowsShown(five, (x) => x === you, most);
  assert.deepEqual([at(5, 4), at(5, 3), at(5, 2), at(5, 1), at(5, 0)], [[1, 3, 4, 5], [1, 4, 5], [1, 5], [5], []]);
  assert.deepEqual([at(3, 3), at(3, 2), at(2, 2), at(1, 2), at(1, 1)], [[1, 2, 3], [1, 3], [1, 2], [1, 2], [1]]);
  assert.deepEqual([rowsShown(five, () => false, 2), rowsShown(five, () => false, 0)], [[1, 2], []], "a watcher: the top of it");
});

test("a pool on lives with several who lasted: whoever the table puts 1st won it, never all of them", () => {
  const row = (name, o) => W.poolSeat({ playerId: name, name, you: name === "You", bot: false, total: 3, week: 1, points: 0, picks: [], lives: 1, ...o }, 1, 13);
  const seats = [row("You", { place: 1 }), row("Theo", { place: 1 }), row("Priya", { place: 3 }), row("Max", { place: 3 }), row("Sam", { place: 5, lives: 0, outAt: 13 })];
  const won = W.howWonWords(seats, true);
  assert.deepEqual([won.winners.map((w) => w.name), won.line], [["You", "Theo"], "You and Theo lasted the season with the most points"]);
  assert.equal(W.howWonWords([row("You", { place: 1, lives: 2 }), row("Theo", { place: 2 })], true).line, "You lasted the season with the most lives");
  assert.equal(W.howWonWords(["A", "B", "C", "D"].map((n) => row(n, { place: 1 })), true).line, "A, B and 2 more lasted the season");
});

test("couch teams level at the top: nobody's team won", () => {
  const M = jiti("../src/lib/game/modules.ts");
  const seat = (name, side, place, you = false) => ({ name, side, place, you });
  assert.equal(M.togetherWords({ teams: [seat("Alex", "t1", 1, true), seat("Riley", "t1", 1), seat("Sam", "t2", 1), seat("Jo", "t2", 1)] }), "The teams finished level");
  assert.equal(M.togetherWords({ teams: [seat("Alex", "t1", 1, true), seat("Riley", "t1", 1), seat("Sam", "t2", 3), seat("Jo", "t2", 3)] }), "Your team won");
});

test("faces standing together: four whole, past that three and how many more", () => {
  assert.deepEqual(facesShown([1, 2, 3, 4]), { faces: [1, 2, 3, 4], more: 0 });
  assert.deepEqual(facesShown([1, 2, 3, 4, 5]), { faces: [1, 2, 3], more: 2 });
  assert.deepEqual(facesShown([1, 2, 3, 4], 3), { faces: [1, 2, 3], more: 1 });
});
