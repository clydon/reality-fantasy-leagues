// "What happens next?"'s rules (src/lib/game/story-rules.ts; docs/PLAN-story-games.md): how the people who watched settle one, and how it's asked once it's been. Made-up people.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { settleOne, crowdSays, pastOf } = jiti("../src/lib/game/story-rules.ts");

const each = (o) => Object.entries(o).flatMap(([says, n]) => Array(n).fill(says));
const say = (yes, no, unsure, left, others = {}) => settleOne({ says: each({ yes, no }), unsure, left, others: each(others) });
test("most of those who were sure, as soon as the rest can't change it", () => {
  assert.equal(say(1, 0, 0, 2), null, "one of three: the other two could both say no");
  assert.deepEqual(say(2, 0, 0, 1), { answer: "yes", how: "couch" }, "two of three is enough");
  assert.deepEqual(say(0, 2, 0, 1), { answer: "no", how: "couch" });
  assert.equal(say(1, 0, 0, 1), null, "of two, both");
  assert.deepEqual(say(1, 0, 0, 0), { answer: "yes", how: "couch" }, "on your own, it's your word");
  assert.deepEqual(say(1, 0, 1, 0), { answer: "yes", how: "couch" }, "not sure is for neither side");
  assert.equal(say(3, 2, 0, 1), null, "of six, the last could level it");
  assert.deepEqual(say(4, 2, 0, 1), { answer: "yes", how: "couch" });
});
test("a tie goes to everybody else who's seen it; with too few of them, or nobody sure, it's nobody's", () => {
  assert.deepEqual(say(1, 1, 1, 0, { yes: 41, no: 3 }), { answer: "yes", how: "everyone" });
  assert.deepEqual(say(1, 1, 0, 0, { yes: 1, no: 5 }), { answer: "no", how: "everyone" });
  assert.deepEqual(say(1, 1, 0, 0), { answer: "none", how: "couch" });
  assert.deepEqual(say(1, 1, 0, 0, { yes: 4, no: 0 }), { answer: "none", how: "couch" }, "four isn't a crowd");
  assert.deepEqual(say(1, 1, 0, 0, { yes: 3, no: 3 }), { answer: "none", how: "couch" }, "split too");
  assert.deepEqual(say(0, 0, 3, 0), { answer: "none", how: "couch" });
  assert.deepEqual(say(0, 0, 3, 0, { yes: 9, no: 1 }), { answer: "yes", how: "everyone" });
  assert.equal(say(0, 0, 0, 0), null, "nobody's said a thing");
  assert.equal(say(1, 1, 0, 1), null, "somebody's still to say");
});
test("a crowd is five who were sure, two thirds of them agreeing", () => {
  const of = (yes, no) => crowdSays(each({ yes, no }));
  assert.deepEqual([of(5, 0), of(4, 0), of(4, 2), of(3, 2), of(2, 4)], ["yes", null, "yes", null, "no"]);
});
test("once it's been", () => {
  assert.equal(pastOf("Does Snape turn up?"), "Did Snape turn up?");
  assert.equal(pastOf("Do they lose a patient?"), "Did they lose a patient?");
});
test("the same of whoever it was: two people who saw the same two said the same, and nobody's an answer", () => {
  const of = (says, left = 0, others = []) => settleOne({ says, unsure: 0, left, others });
  assert.deepEqual(of(["c1+c3", "c1+c3", "c1"]), { answer: "c1+c3", how: "couch" });
  assert.deepEqual(of(["0"]), { answer: "0", how: "couch" });
  assert.equal(of(["c1"], 1), null);
  assert.deepEqual(of(["c1", "c2"]), { answer: "none", how: "couch" });
  assert.deepEqual(of(["c1", "c2"], 0, ["c2", "c2", "c2", "c2", "c1"]), { answer: "c2", how: "everyone" });
});
