// Your moves (src/new/show/moves-pick.ts): which game Next goes to.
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
