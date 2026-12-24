// How a finished game was won, after who won it (src/new/show/finished-words.ts), from the engine's own words (modules.ts endHowOf). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { byWords, wonLine } = jiti("../src/new/show/finished-words.ts");
const { endHowOf } = jiti("../src/lib/game/modules.ts");

const by = (x) => byWords(endHowOf(x));
const seats = (...v) => v.map((value, i) => ({ place: i + 1, value }));

test("by how much, never saying won twice", () => {
  assert.equal(by({ lead: "points-race", seats: seats(41, 35), unit: "points" }), "by 6 points");
  assert.equal(by({ lead: "race", raceTo: 50, seats: seats(51, 44) }), "reached 50 first");
  assert.equal(by({ lead: "streak", seats: seats(13, 9) }), "with 13 right in a row");
  assert.equal(by({ lead: "still-in", cut: true, seats: seats(1, 0) }), "last one standing");
  assert.equal(by({ lead: "head-to-head", final: "the final", seats: seats(9, 7) }), "in the final");
  assert.equal(by({ lead: "points-race", seats: [{ place: 1, value: 9 }, { place: 1, value: 9 }] }), null);
  assert.equal(byWords(null), null);
});

test("on one line", () => {
  assert.equal(wonLine("Riley won", "by 6 points"), "Riley won by 6 points");
  assert.equal(wonLine("You won", "last one standing"), "You won · last one standing");
  assert.equal(wonLine("All 4 tied", null), "All 4 tied");
});
