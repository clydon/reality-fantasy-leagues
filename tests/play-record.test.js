// A night's numbers (src/play/record.ts), for whoever wants them: worked out from the same list as the points, in the order things were settled.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { recordOf, turnsOf, movedOf, saidBy } = jiti("../src/play/record.ts");
const { standings, YOU } = jiti("../src/play/alone.ts");

const said = (who, answer, bet, t) => ({ who, name: who === YOU ? "You" : who, you: who === YOU, answer, bet, t });
// Three questions. The first asked is the last settled: a night isn't in the order it was asked.
const calls = [
  { at: 1_000, odds: { yes: 50, no: 50 }, right: ["yes"], off: false, settled: 9_000, answers: [said(YOU, "no", 40, 1_100), said("Mo", "yes", 20, 1_200)] },
  { at: 2_000, odds: { yes: 50, no: 50 }, right: ["yes"], off: false, settled: 3_000, answers: [said(YOU, "yes", 20, 2_100), said("Mo", "no", 20, 2_200)] },
  { at: 4_000, odds: { yes: 50, no: 50 }, right: null, off: false, settled: null, answers: [said(YOU, "yes", 10, 4_100)] },
];
const others = [{ id: "Mo", name: "Mo" }];
const asked = [{ kind: "total" }, { kind: "scores" }, { kind: "total", of: "player:1" }].map((asks) => ({ q: { make: { part: { asks } } } }));

test("the night's turns are in the order things were settled, with your place at each", () => {
  const turns = turnsOf(calls, others);
  assert.deepEqual(turns.map((t) => t.bank), [220, 180]);
  assert.deepEqual(turns.map((t) => t.place), [1, 2]);
  assert.deepEqual(turns.map((t) => t.right), [true, false]);
});

test("your answers by what was on them and what they were about, and what's still riding", () => {
  const r = recordOf(calls, asked);
  assert.deepEqual(r.stakes, [{ name: "40 on it", right: 0, of: 1, points: -40 }, { name: "20 on it", right: 1, of: 1, points: 20 }]);
  assert.deepEqual(r.kinds.map((k) => [k.name, k.points]), [["Points in all", -40], ["Who scores", 20]]);
  assert.deepEqual([r.riding, r.open], [10, 1]);
  const sum = (xs) => xs.reduce((n, x) => n + x.points, 0);
  assert.equal(sum(r.stakes), sum(r.kinds), "the same points, cut two ways");
});

test("who's gone up and who's gone down since the last one, and what each of them said", () => {
  const now = standings(calls, others);
  assert.deepEqual([...movedOf(calls, others, now)].sort(), [["Mo", 1], [YOU, -1]].sort());
  assert.deepEqual(saidBy(calls, "Mo").map((x) => [x.i, x.points, x.right]), [[0, 20, true], [1, -20, false]]);
});
