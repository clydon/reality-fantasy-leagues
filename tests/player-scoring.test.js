// A player's scoring split by its sign in the game (src/lib/game/player-scoring.ts; lane 2, docs/design-round/l2-shape.md §C): for,
// nothing and against from the moment's points at this game's scoring (never its name), the season's sums, and the glance's words.
// Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { scoringWeeks, scoringSeason, splitWords } = jiti("../src/lib/game/player-scoring.ts");

// Two episodes: Jelly +2 and -0.5 in the first, a moment worth nothing in the second; Ori nothing at all.
const cw = {
  episodes: [1, 2],
  points: { jelly: [1.5, 0], ori: [0, 0] },
  moments: {
    labels: ["Got an idol", "Had an idol used against them", "Went on a journey"],
    keys: ["idol", "idol-used", "journey"],
    of: { jelly: [[[0, 2, 1], [1, -0.5, 1]], [[2, 0, 1]]] },
  },
};

test("each episode splits by the points' sign in this game, biggest first, with the episode's total", () => {
  const w = scoringWeeks(cw, "jelly");
  assert.equal(w.length, 2);
  assert.deepEqual(w[0].for, [{ label: "Got an idol", points: 2, n: 1 }]);
  assert.deepEqual(w[0].against, [{ label: "Had an idol used against them", points: -0.5, n: 1 }]);
  assert.equal(w[0].plus, 2);
  assert.equal(w[0].minus, -0.5);
  assert.equal(w[0].total, 1.5);
  // A moment this game gives nothing for is neutral, whatever its name says.
  assert.deepEqual(w[1].none, [{ label: "Went on a journey", points: 0, n: 1 }]);
  assert.equal(w[1].plus, 0);
});

test("the season sums for and against; a player with no moments has empty weeks; nothing before any results", () => {
  assert.deepEqual(scoringSeason(scoringWeeks(cw, "jelly")), { plus: 2, minus: -0.5, total: 1.5 });
  assert.deepEqual(scoringWeeks(cw, "ori").map((w) => [w.for.length, w.none.length, w.against.length]), [[0, 0, 0], [0, 0, 0]]);
  assert.equal(scoringWeeks(null, "jelly"), null);
});

test("a sport's line (no moments) splits its total by sign", () => {
  const w = scoringWeeks({ episodes: [1, 2], points: { qb: [12.5, -2] } }, "qb");
  assert.deepEqual(w.map((x) => [x.plus, x.minus]), [[12.5, 0], [0, -2]]);
});

test("the glance's words: a true minus sign, the plus first, 0 alone", () => {
  assert.equal(splitWords({ plus: 4, minus: -1 }), "+4 −1");
  assert.equal(splitWords({ plus: 4.5, minus: 0 }), "+4.5");
  assert.equal(splitWords({ plus: 0, minus: -1 }), "−1");
  assert.equal(splitWords({ plus: 0, minus: 0 }), "0");
});
