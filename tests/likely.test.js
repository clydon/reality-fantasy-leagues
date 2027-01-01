// What a right bet pays where it goes by how likely the bet is (src/lib/game/likely.js).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the module */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { nameTimes, likeliest, yesNoTimes, ticketTimes } = require("../src/lib/game/likely.js");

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
test("somebody who keeps doing it is less to name, and never more than how many it could be", () => {
  const of = 14, pay = (times, seen, usual = 1) => nameTimes({ of, usual, best: likeliest({ times, seen, of, usual }) });
  // Nothing to go by, or nobody twice: what it's always paid.
  assert.equal(pay([], 0), 7);
  assert.equal(pay([1, 1, 1, 0], 3), 7);
  // Twice in three says a little; five of seven says a lot; nine of ten is nearly everybody's.
  assert.deepEqual([pay([2, 1, 0], 3), pay([5, 2, 0], 7), pay([9, 1, 0], 10)], [5, 2.5, 1.7]);
  // The more episodes say so, the surer: the same half of them.
  assert.ok(pay([1, 1], 2) > pay([4, 4], 8) && pay([4, 4], 8) > pay([9, 9], 18));
  assert.equal(nameTimes({ of: 3, best: 0.1 }), 1.5, "a record never pays more");
  assert.equal(nameTimes({ of: 14, best: 2 }), 1.1, "nothing under 1.1");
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
