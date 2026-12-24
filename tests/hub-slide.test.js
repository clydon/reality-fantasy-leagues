/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The row of posters under a thumb (src/new/hub/channels/slide.ts): which show it's on, how quick the thumb is, and how far it takes the row. What a
// browser makes of it is scripts/dev-test/check-poster-row.js's.
const { test } = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const { nearest, along, speedOf, restsOn, asks, ticks, ROW_MS } = jiti("../src/new/hub/channels/slide.ts");

// Four of mine, then, set a little apart, two that only the others watch.
const PLACES = [0, 78, 156, 234, 326, 404];

test("the show it's on is the one whose place is nearest, by where each really is", () => {
  assert.equal(nearest(PLACES, 38), 0);
  assert.equal(nearest(PLACES, 40), 1);
  // Half way over the wider gap, not half way over an even one (273).
  assert.equal(nearest(PLACES, 276), 3);
  assert.equal(nearest(PLACES, 284), 4);
  assert.equal(nearest(PLACES, -30), 0);
  assert.equal(nearest(PLACES, 900), 5);
});

test("the row goes along with the picture by the posters' places, and no further than the first and the last", () => {
  assert.equal(along(PLACES, 2), 156);
  assert.equal(along(PLACES, 1.5), 117);
  assert.equal(along(PLACES, 3.5), 280);
  assert.equal(along(PLACES, -0.2), 0);
  assert.equal(along(PLACES, 5.3), 404);
  assert.equal(along([0], 0.4), 0);
});

test("how quick the thumb is: over its last moment, never by one move or two at once", () => {
  assert.equal(speedOf([[300, 0]]), 0);
  assert.equal(speedOf([[300, 0], [276, 16]]), -1.5);
  // Slowly, then quick: what it's doing now.
  assert.equal(speedOf([[300, 0], [290, 40], [280, 80], [270, 120], [240, 136], [206, 152]]), -2);
  // It lay still, then went: nothing to say till the next move.
  assert.ok(Math.abs(speedOf([[300, 0], [284, 200]])) < 0.1);
  assert.equal(speedOf([[300, 0], [284, 200], [268, 208]]), -2);
  // Two a millisecond apart.
  assert.ok(Math.abs(speedOf([[300, 0], [290, 60], [288, 61]])) < 0.25);
  // A busy page hears of a whole flick as one move.
  assert.equal(speedOf([[300, 0], [180, 48]]), -2.5);
});

test("let go slowly it comes to the nearest, or the one it was just coming to", () => {
  assert.equal(restsOn(PLACES, 20, 0.1), 0);
  assert.equal(restsOn(PLACES, 30, 0.3), 1);
  assert.equal(restsOn(PLACES, 65, 0.3), 1);
  assert.equal(restsOn(PLACES, 185, 0.25), 3);
  assert.equal(restsOn(PLACES, 50, -0.3), 0);
});

test("gone on ahead of a quick thumb, it waits there for it, and comes back only with it", () => {
  // Caught 20 px along, it went to the next one.
  for (const x of [20, 40, 78]) assert.equal(asks(20, 78, x), 78);
  assert.equal(asks(20, 78, 200), 200);
  assert.equal(asks(20, 78, 5), 63);
  // The other way.
  for (const x of [215, 180, 156]) assert.equal(asks(215, 156, x), 156);
  assert.equal(asks(215, 156, 60), 60);
  assert.equal(asks(215, 156, 230), 171);
  // Caught late, past the one it goes to: from there it goes with the thumb.
  assert.equal(asks(110, 78, 110), 78);
  assert.equal(asks(110, 78, 160), 128);
  assert.equal(asks(110, 78, 90), 78);
});

test("a quick thumb takes it on one at a time, and never sooner than the picture has turned", () => {
  // However far it has gone.
  for (const x of [90, 250, 4000]) assert.equal(ticks(PLACES, 0, x, ROW_MS), 1);
  assert.equal(ticks(PLACES, 1, 4000, ROW_MS - 1), 1);
  assert.equal(ticks(PLACES, 1, 4000, ROW_MS), 2);
  assert.equal(ticks(PLACES, 5, 4000, ROW_MS), 5);
  // Back the same way, and nowhere once it's there.
  assert.equal(ticks(PLACES, 3, 0, ROW_MS), 2);
  assert.equal(ticks(PLACES, 2, 160, ROW_MS), 2);
});
