// What a season is called (src/lib/game/season-name.js): its number, or what its own network calls it where that's something else.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("../src/lib/game/season-name.js");

test("a season's name: its number, its network's number, or a name of its own", () => {
  const all = (s) => [`The Traitors${N.seasonTail(s)}`, N.seasonWord(s), N.seasonShort(s)];
  assert.deepEqual(all({ seasonNumber: 5, seasonCalled: null }), ["The Traitors 5", "Season 5", "S5"]);
  assert.deepEqual(all({ seasonNumber: 6, seasonCalled: "5" }), ["The Traitors 5", "Season 5", "S5"]);
  assert.deepEqual(all({ seasonNumber: 5, seasonCalled: "New Blood" }), ["The Traitors: New Blood", "New Blood", "New Blood"]);
  assert.deepEqual(all({ seasonNumber: null, seasonCalled: null }), ["The Traitors", "", null], "a sport's league season goes by its show alone");
  assert.deepEqual([N.seasonTail(null), N.seasonWord(undefined)], ["", ""]);
});
