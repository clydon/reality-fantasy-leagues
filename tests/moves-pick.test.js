// Your moves (src/new/show/moves-pick.ts): which game Next goes to, and which quick lineup is lit.
const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("jiti")(__filename)("../src/new/show/moves-pick.ts");

test("Next goes to the next game that needs a pick, round to the first, and there's none when only this one does", () => {
  assert.equal(M.nextToDo([true, true, true], 0), 1);
  assert.equal(M.nextToDo([true, false, true], 0), 2, "past one that's done");
  assert.equal(M.nextToDo([true, false, false], 2), 0, "round to the first");
  assert.equal(M.nextToDo([false, true], 1), null, "this one's own is Save's");
  assert.equal(M.nextToDo([true], 0), null);
  assert.equal(M.nextToDo([], 0), null);
});

test("two quick lineups with the same people: the one tapped lights, until your lineup is another", () => {
  const presets = [["Best lately", ["a", "b"]], ["Same as Ep 8", ["b", "a"]], ["Clear", null]];
  assert.equal(M.litPreset(presets, ["a", "b"], null), "Best lately", "nothing tapped: the first");
  assert.equal(M.litPreset(presets, ["a", "b"], "Same as Ep 8"), "Same as Ep 8");
  assert.equal(M.litPreset(presets, ["a", "c"], "Same as Ep 8"), null, "changed since");
  assert.equal(M.litPreset(presets, [], "Same as Ep 8"), "Clear");
});
