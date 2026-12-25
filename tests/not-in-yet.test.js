// The card over what's still on its way names what isn't in, and nothing that is (src/lib/game/not-in-yet.ts, said by epList in show-words.ts). Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { notInYet } = jiti("../src/lib/game/not-in-yet.ts");
const { epList, showWords } = jiti("../src/lib/game/show-words.ts");

const W = showWords({ episode: "Episode" });
const upTo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const asks = (status, ...ns) => ns.map((episode) => ({ episode, status }));
/** What the card says, and the tiles under it. */
const card = (x) => {
  const { about, told } = notInYet({ blank: [], missing: [], asked: [], ...x });
  return [about.length ? epList(W, about) : null, told.map((a) => a.episode).join(" ")];
};

test("two of a season's twelve not in: those two, though its first eight were asked for and 9 and 10 came in by themselves", () => {
  assert.deepEqual(card({ asked: asks("done", ...upTo(1, 8)), missing: [11, 12] }), ["Episodes 11 and 12", ""]);
});

test("a season under way: from the first that isn't in to the last that's aired", () => {
  assert.deepEqual(card({ asked: asks("done", 1, 2, 3, 4), missing: upTo(7, 11) }), ["Episodes 7–11", ""]);
  assert.deepEqual(card({ asked: asks("done", 1, 2, 3, 4), missing: upTo(5, 11) }), ["Episodes 5–11", ""], "seven of them");
  assert.deepEqual(card({ asked: asks("done", 1, 2, 3, 4), missing: [5] }), ["Episode 5", ""]);
});

test("none missing: nothing to name", () => {
  assert.equal(card({})[0], null);
  assert.equal(card({ asked: asks("done", ...upTo(1, 12)) })[0], null);
  // Every result's in and one has no write-up: that one, with the results' own tiles all lit.
  assert.deepEqual(card({ asked: asks("done", 1, 2, 3), blank: [3] }), ["Episode 3", "1 2 3"]);
});

test("all missing: the whole season, once each, whoever it is that's short", () => {
  assert.deepEqual(card({ missing: upTo(1, 12) }), ["Episodes 1–12", ""]);
  assert.deepEqual(card({ missing: upTo(1, 12), blank: upTo(1, 12) }), ["Episodes 1–12", ""]);
});

test("while they're looked up: the ones still out, over a tile for each that was asked for", () => {
  assert.deepEqual(card({ asked: [...asks("done", ...upTo(1, 8)), ...asks("asking", 11), ...asks("waiting", 12)] }), ["Episodes 11 and 12", "1 2 3 4 5 6 7 8 11 12"]);
  assert.deepEqual(card({ asked: asks("waiting", ...upTo(1, 12)) }), ["Episodes 1–12", upTo(1, 12).join(" ")]);
  assert.deepEqual(card({ asked: [...asks("done", 1, 2, 3), ...asks("waiting", 4)] }), ["Episode 4", "1 2 3 4"]);
});

test("one that couldn't be found is named, never the ones between it and the next", () => {
  assert.deepEqual(card({ asked: [...asks("done", ...upTo(1, 7)), ...asks("failed", 8)], missing: [11, 12] }), ["Episodes 8, 11 and 12", "1 2 3 4 5 6 7 8"]);
});
