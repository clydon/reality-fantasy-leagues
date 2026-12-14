// A stat table in the engine's words (src/lib/game/game-spec/describe.js; the user, 2026-12-13, on a Game-night draft's 30 stats read
// out in one sentence over Start: "unformatted and hard to skim thru, it's also very long"): past four stats the sentence and the rules
// count them, and the table comes as rows for a screen to lay out; four or fewer are said as before. A one-game season's span is "just
// the one game", never "all season". Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { describeSpec } = require("../src/lib/game/game-spec/index.js");

const draft = (points, extra = {}) => ({ spec: 1, get: { by: "draft", each: 3 }, count: { all: true }, score: { by: "stats", points, ...extra } });
const stats = [{ key: "PYDS", label: "passing yard" }, { key: "PTD", label: "passing touchdown" }, { key: "INT", label: "interception thrown" }, { key: "RYDS", label: "rushing yard" }, { key: "RTD", label: "rushing touchdown" }, { key: "FUML", label: "fumble lost" }];
const ctx = { show: "Bills at Patriots", part: { singular: "game", plural: "games" }, stats };

test("a long table is counted in the sentence and the rules, and handed over as rows in its order", () => {
  const d = describeSpec(draft({ PYDS: 0.04, PTD: 4, INT: -1, RYDS: 0.1, RTD: 6, FUML: -2 }), ctx);
  assert.match(d.sentence, /Points for each of 6 stats\./);
  assert.doesNotMatch(d.sentence, /passing yard|0\.04/);
  assert.ok(d.rules.some((r) => /^Points come from 6 of their stats/.test(r)), d.rules.join(" | "));
  assert.ok(!d.rules.some((r) => /0\.04 a passing yard/.test(r)));
  assert.deepEqual(d.table.map((r) => [r.stat, r.label, r.points]), [["PYDS", "passing yard", 0.04], ["PTD", "passing touchdown", 4], ["INT", "interception thrown", -1], ["RYDS", "rushing yard", 0.1], ["RTD", "rushing touchdown", 6], ["FUML", "fumble lost", -2]]);
});

test("four stats or fewer are said as before, with no table", () => {
  const d = describeSpec(draft({ PTD: 4, RTD: 6 }), ctx);
  assert.match(d.sentence, /Scored 4 a passing touchdown and 6 a rushing touchdown\./);
  assert.equal(d.table, null);
});

test("a position's own points ride on its row", () => {
  const d = describeSpec(draft({ PYDS: 0.04, PTD: 4, INT: -1, RYDS: 0.1, RTD: 6 }, { byPosition: { PTD: { QB: 6 } } }), { ...ctx, positions: [{ key: "QB", label: "Quarterback" }] });
  assert.equal(d.table.find((r) => r.stat === "PTD").note, "6 for quarterback");
});

test("a season of one game is just the one game; a longer one is all season", () => {
  assert.match(describeSpec(draft({ PTD: 4 }), { ...ctx, total: 1 }).sentence, /just the one game/);
  assert.doesNotMatch(describeSpec(draft({ PTD: 4 }), { ...ctx, total: 1 }).sentence, /all season/);
  assert.match(describeSpec(draft({ PTD: 4 }), { ...ctx, total: 17 }).sentence, /all season/);
  assert.match(describeSpec(draft({ PTD: 4 }), ctx).sentence, /all season/);
});
