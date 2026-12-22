// The watch along's row, its one line and an answer's payoff (lane 8 part 3; src/lib/game/watch-line.ts). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { watchLine, payWords, LINE_ROOM, PINNED_ROOM } = jiti("../src/lib/game/watch-line.ts");

test("the rule's news leads, the standing follows while it fits", () => {
  assert.equal(watchLine({ standing: "4 points behind Jordan", news: null }), "4 points behind Jordan");
  assert.equal(watchLine({ standing: "4 points behind Sam", news: "Double points tonight" }), "Double points tonight · 4 points behind Sam");
  // Too long with its unit: the gap without it.
  assert.equal(watchLine({ standing: "18.5 points ahead of Jordan", news: "Double points tonight" }), "Double points tonight · 18.5 ahead of Jordan");
  assert.equal(watchLine({ standing: "Finale · 4 points behind Jordan", news: "Double points tonight", finale: true }), "Finale · double points · 4 behind Jordan");
  // Beside a bench cell.
  assert.equal(watchLine({ standing: "7 points ahead of Sam", news: "Double points tonight", room: PINNED_ROOM }), "Double points · 7 ahead of Sam");
  assert.equal(watchLine({ standing: "Finale · 9 episodes won", news: "2 of 5 goals · Riley has 4", finale: true, alone: true }), "Finale · 2 of 5 goals · Riley has 4");
  // Names too long for it: the gap alone.
  assert.equal(watchLine({ standing: "18.5 points ahead of Maximilian and Bartholomew", news: "Double points tonight" }), "Double points · 18.5 ahead");
  assert.ok(PINNED_ROOM < LINE_ROOM);
});

test("what an answer pays, beside who else gave it", () => {
  const q = { share: null, byPlayers: false, pot: null, locked: true, same: [], answered: 4 };
  assert.equal(payWords(q), null);
  assert.equal(payWords({ ...q, share: "only" }), "only you");
  assert.equal(payWords({ ...q, share: "only", same: ["Sam"] }), "Sam too");
  assert.equal(payWords({ ...q, share: "only", locked: false }), "if only you say it");
  assert.equal(payWords({ ...q, byPlayers: true, same: ["Sam", "Riley"] }), "3 of 4 said it");
  assert.equal(payWords({ ...q, share: "split", pot: 60, same: ["Sam"] }), "pot 60, split with Sam");
  assert.equal(payWords({ ...q, share: "split", pot: 60, locked: false }), "pot 60");
});
