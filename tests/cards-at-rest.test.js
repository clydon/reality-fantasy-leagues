// A sport's game at rest (src/lib/server/cards.ts atRest, heldFor): every one of its games final, though its season has more to come, so its cards are kept a week
// and not six hours. scripts/dev-test/cards-at-rest.js proves on real games that nothing they say changes meanwhile. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.AUTH_DATABASE_URL ??= "postgres://nobody@localhost:1/none";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db"), "next/server": path.join(__dirname, "..", "db", "after-now.js") } });
const { atRest, heldFor } = jiti("../src/lib/server/cards.ts");

const H = 3_600_000;
const DAY = 24 * H;
const now = Date.parse("2026-12-23T21:00:00Z");
const clock = (...episodes) => ({ next: null, firsts: [], lasts: [], episodes });

test("a week's game on a season with more to come is at rest once its own week is final", () => {
  const season = clock({ n: 14, last: now - 9 * DAY, open: false }, { n: 15, last: now - 5 * DAY, open: false }, { n: 16, last: now + 2 * DAY, open: true });
  assert.equal(atRest(season, 14), now - 9 * DAY);
  assert.equal(atRest(season, 15), now - 5 * DAY);
  assert.equal(atRest(season, 16), null, "its own week still to come");
  assert.equal(atRest(season, null), null, "a game to the season's end");
  assert.equal(atRest(season, 17), null, "its last week not on the calendar yet");
});

test("one game of the week not final, or a show, is never at rest", () => {
  assert.equal(atRest(clock({ n: 1, last: now - 9 * DAY, open: true }), 1), null);
  assert.equal(atRest(clock({ n: 1, last: now - 20 * DAY, open: true }, { n: 2, last: now - 9 * DAY, open: false }), 2), null, "an earlier one never played");
  assert.equal(atRest(undefined, 3), null);
  assert.equal(atRest(clock(), null), null);
});

test("six hours while anything's to come and for two days after the last; then a week", () => {
  assert.equal(heldFor(null, now), 6 * H);
  assert.equal(heldFor(now - DAY, now), 6 * H);
  assert.equal(heldFor(now - 3 * DAY, now), 7 * DAY);
});
