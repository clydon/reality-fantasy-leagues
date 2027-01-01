// What a right bet pays where it goes by how likely the bet is (src/lib/game/likely.js).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the module */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { nameTimes, yesNoTimes, ticketTimes } = require("../src/lib/game/likely.js");

test("a name pays by how many it could be", () => {
  assert.deepEqual([18, 13, 9, 6, 4, 3].map((of) => nameTimes({ of })), [9, 7, 4.5, 3, 2, 1.5]);
  assert.equal(nameTimes({ of: 24 }), 10, "never more than ten");
  // Two usually go at once: half as hard to call.
  assert.equal(nameTimes({ of: 18, usual: 2 }), 4.5);
  // The night it ends, everybody but one of them goes.
  assert.deepEqual([5, 3, 2].map((of) => nameTimes({ of, last: true })), [1.3, 1.5, 2]);
  // A team out of two or three.
  assert.deepEqual([2, 3].map((of) => nameTimes({ of, team: true })), [1.9, 3]);
});
test("a yes or no pays by how often it's happened", () => {
  assert.equal(yesNoTimes(0.5, true), 1.9);
  assert.deepEqual([yesNoTimes(0.25, true), yesNoTimes(0.25, false)], [4, 1.3]);
  assert.deepEqual([yesNoTimes(0.9, true), yesNoTimes(0, true)], [1.1, 5]);
  assert.equal(yesNoTimes(null, true), 2, "nothing to go by: even money");
});
test("a ticket pays its parts multiplied, ten times at most", () => {
  assert.equal(ticketTimes([3, 1.5]), 4.5);
  assert.equal(ticketTimes([9, 7]), 10);
  // A game says its own most; one made before did not, and pays as it did.
  assert.deepEqual([ticketTimes([9, 7], 8), ticketTimes([3, 1.5], 8), ticketTimes([9, 7], undefined)], [8, 4.5, 10]);
});
