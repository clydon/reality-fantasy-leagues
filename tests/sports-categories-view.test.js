// A sport's categories game as its page shows it (src/lib/sports/categories-view.ts; lane 6 of the game-type plan, S4): a week's
// categories turned to one seat (whom they played, each category theirs first, how many they took) and each value as a box score
// says it. Pure. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { weekFor, catValue } = jiti("../src/lib/sports/categories-view.ts");

const v = {
  by: "categories",
  stats: ["FG%", "PTS", "TO"],
  better: { "FG%": "higher", PTS: "higher", TO: "lower" },
  rates: ["FG%"],
  weeks: [
    { episode: 1, a: "ann", b: null, median: true, round: null, cats: [{ stat: "FG%", a: 0.45, b: 0.44, won: "a" }, { stat: "PTS", a: 200, b: 210, won: "b" }, { stat: "TO", a: 20, b: 20, won: null }] },
    { episode: 1, a: "bo", b: "cy", median: false, round: null, cats: [{ stat: "FG%", a: 0.4, b: 0.5, won: "b" }, { stat: "PTS", a: 230, b: 210, won: "a" }, { stat: "TO", a: 18, b: 25, won: "a" }] },
  ],
};

test("a week turned to the second seat: their values first, the categories they took", () => {
  const w = weekFor(v, "cy", 1);
  assert.equal(w.against, "bo");
  assert.deepEqual(w.cats.map((c) => [c.stat, c.us, c.them, c.won]), [["FG%", 0.5, 0.4, "us"], ["PTS", 210, 230, "them"], ["TO", 25, 18, "them"]]);
  assert.deepEqual([w.won, w.lost, w.tied], [1, 2, 0]);
});

test("the odd one out plays the others' middle, a tie counted as one", () => {
  const w = weekFor(v, "ann", 1);
  assert.equal(w.against, null);
  assert.equal(w.median, true);
  assert.deepEqual([w.won, w.lost, w.tied], [1, 1, 1]);
  assert.equal(weekFor(v, "ann", 2), null);
});

test("values as a box score says them: a share the sport's way, another rate to two places, a middle to a tenth", () => {
  // Lane 6 part 36: each stat's format from its sport (StatDef shows): FG% a percent as everywhere, AVG without its 0.
  const { sportOf } = jiti("../src/lib/sports/index.ts");
  const stat = (league, key) => ({ rate: true, ...(sportOf(league).stat(key)?.shows ? { shows: sportOf(league).stat(key).shows } : {}) });
  assert.equal(catValue(0.4557, stat("basketball/nba", "FG%")), "45.6%");
  assert.equal(catValue(0.553, stat("baseball/mlb", "AVG")), ".553");
  assert.equal(catValue(0.854, stat("baseball/mlb", "WHIP")), "0.85");
  assert.equal(catValue(1.8954, stat("baseball/mlb", "ERA")), "1.90");
  assert.equal(catValue(14.5, { rate: false }), "14.5");
  assert.equal(catValue(226, { rate: false }), "226");
  assert.equal(catValue(null, stat("basketball/nba", "FG%")), "–");
});
