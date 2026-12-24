// What a due move in a sport's game is called (src/lib/sports/due-verb.ts): the thing you do, the same words in its row, on the strip and on the button.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dueVerb } = jiti("../src/lib/sports/due-verb.ts");

test("a move is the thing to do, its count left to the quiet line", () => {
  assert.equal(dueVerb("Finish your picks (6 to go)"), "Pick 6 more");
  assert.equal(dueVerb("Make your picks (16 games)"), "Make your 16 picks");
  assert.equal(dueVerb("Set your episode 1 lineup (2 empty slots)"), "Set your lineup");
  assert.equal(dueVerb("Fix your episode 12 lineup (1 to fix)"), "Fix your lineup");
  assert.equal(dueVerb("Who wins? (+1)"), "Pick who wins");
  assert.equal(dueVerb("It's your turn to draft"), "Make your draft pick");
  assert.equal(dueVerb("Answer 1 more (3 of 4 answered)"), "Answer 1 more");
});
