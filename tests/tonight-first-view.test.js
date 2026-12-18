// Tonight's first view and its Reveal, the pure halves (the code review of 2026-12-18 of the Tonight first-view round): where an
// Episodes tab hidden row's Reveal goes (always through an ask, never straight to the reveal). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { rowReveal } = jiti("../src/new/show/reveal-route.ts");

test("a hidden row's Reveal always asks: the episode due, an own-pace game's, or its own", () => {
  assert.deepEqual(rowReveal(4, null, 6), { ask: 4 }, "the episode waiting on you comes first");
  assert.deepEqual(rowReveal(4, 4, 6), { ask: 4 });
  assert.deepEqual(rowReveal(null, 4, 4), { pace: true }, "your own-pace games' ask");
  assert.deepEqual(rowReveal(null, 4, 7), { pace: true });
  // Before the fix: a row with nothing due and no own-pace game on it opened the reveal unasked (episodes.tsx openReveal(n)).
  assert.deepEqual(rowReveal(null, null, 6), { ask: 6 });
  assert.deepEqual(rowReveal(null, 5, 3), { ask: 3 });
});
