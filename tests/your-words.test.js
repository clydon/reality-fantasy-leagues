/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A game's card on Games (src/lib/game/your-words.ts): your place, and the one line under the game's name.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "../src") } });
const { standOf, lineOf, gapOf } = jiti("../src/lib/game/your-words.ts");
const say = (o) => ((s) => [s.place, s.line])(standOf({ life: "mid", of: 5, ...o }));

test("a place and how far from whom", () => {
  assert.deepEqual(say({ chip: "2nd", rank: "2", fact: "6.5 points behind Rose" }), ["2nd", "6.5 behind Rose"]);
  assert.deepEqual(say({ chip: "1st", rank: "1", fact: "0.5 points ahead of Mo" }), ["1st", "0.5 ahead of Mo"]);
  assert.deepEqual(say({ chip: "4th", rank: "4", fact: "1 point behind 2nd" }), ["4th", "1 behind 2nd"]);
  assert.deepEqual(say({ chip: "Tied 1st", rank: "T1", fact: "With Riley and Sam" }), ["1st", "Level with Riley and Sam"]);
  assert.deepEqual(say({ chip: "Tied 1st", rank: "T1", fact: "6 episodes survived" }), ["1st", "Tied · 6 episodes survived"]);
  assert.deepEqual(say({ chip: "1st", rank: "1", fact: "Bank 900 · 669 ahead of Rex" }), ["1st", "669 ahead of Rex"]);
  assert.deepEqual(say({ chip: "3rd", rank: "3", fact: "Finale next · 3 behind Rose" }), ["3rd", "3 behind Rose"]);
  assert.deepEqual(say({ chip: "5th", rank: "5", fact: "Tied Rex in Ep 7 · Ivy next" }), ["5th", "Tied Rex in Ep 7"]);
  assert.deepEqual(say({ chip: "At risk", rank: "4", fact: "1 point from safe · cut after Ep 6" }), ["4th", "1 point from safe"]);
});

test("a game not counted in points says what's true in place of a gap", () => {
  assert.deepEqual(say({ chip: "Out", rank: "4", out: true, fact: "3 still in" }), ["Out", "3 still in"]);
  assert.deepEqual(say({ chip: "Out", rank: "4", out: true, fact: "" }), ["Out", "You’re out"]);
  assert.deepEqual(say({ chip: "2 lives", rank: "T1", coop: { lives: 2 }, fact: "The couch has 2 lives left" }), ["2 lives", "All of you together"]);
  assert.deepEqual(say({ chip: null, rank: null, fact: "Your pick to win: Kirby · still in" }), [null, "Your pick to win: Kirby · still in"]);
  assert.deepEqual(say({ of: 1, chip: "42 points", rank: null, fact: "8 above the average pick" }), ["42", "Points"]);
});

test("off the line itself, for a sport's: who's just ahead, else level, else just behind", () => {
  const race = (...rows) => rows.map(([name, n, you]) => ({ id: name, name, n, ...(you ? { you: true } : {}) }));
  assert.equal(gapOf(race(["Sam", 11, 1], ["Mo Lee", 9], ["Rose", 8])), "2 ahead of Mo");
  assert.equal(gapOf(race(["Rose", 12], ["Mo", 11.5], ["Sam", 9, 1])), "2.5 behind Mo");
  assert.equal(gapOf(race(["Rose", 12], ["Sam", 12, 1], ["Mo", 9])), "Level with Rose");
  assert.equal(gapOf(race(["Rose", 0], ["Sam", 0, 1], ["Mo", 0])), "Everybody\u2019s level");
});

test("before it starts there's no place, whatever its table says already", () => {
  assert.deepEqual(say({ life: "draft", chip: "1st", rank: "1", fact: "Jordan's turn in the draft" }), [null, "Jordan’s turn in the draft"]);
  assert.deepEqual(say({ life: "before", chip: null, rank: null, fact: "Starts Ep 6 · 1 question an episode" }), [null, "Starts Ep 6 · 1 question an episode"]);
});

test("never longer than its room but for somebody's own name", () => {
  for (const f of ["126.9 points ahead of Christopherson", "7.5 points behind Alexandria in 2nd", "Lost to Riley in Ep 5 · Sam next"]) assert.ok(lineOf(f, 26).length <= 38, lineOf(f, 26));
  assert.equal(lineOf("7 points behind Sam in 2nd", 26), "7 behind Sam in 2nd");
});
