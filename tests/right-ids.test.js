// Who was right, as it's said (src/lib/game/right-ids.ts). Run: node --test tests/right-ids.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { rightIds } = require("jiti")(__filename)("../src/lib/game/right-ids.ts");

test("a question about a team says its teams, never everybody on them; about a person, the people", () => {
  const v = { state: "known", right: ["ann", "bo", "cy"], groups: ["red", "blue"] };
  assert.deepEqual(rightIds({ answer: "group" }, v), ["red", "blue"]);
  assert.deepEqual(rightIds({ answer: "person" }, v), ["ann", "bo", "cy"]);
  assert.deepEqual(rightIds({ answer: "yesNo" }, { state: "known", right: "yes" }), ["yes"]);
  assert.deepEqual([rightIds({ answer: "group" }, { state: "waiting" }), rightIds({ answer: "group" }, null)], [[], []]);
});
