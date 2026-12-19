// A game's team stats and line score at your own moment (src/lib/sports/moment-stats.ts: the watch along's Stats tab), counted from the
// players' lines as of that moment, never the live box. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/sports/moment-stats.ts");

const TEAM = { qbA: "A", rbA: "A", qbH: "H", wrH: "H" };
const lines = {
  qbA: { CMP: 12, PATT: 18, PYDS: 140, SACKED: 2, SACKYDS: 11, INT: 1 },
  rbA: { RATT: 9, RYDS: 47, FUML: 1 },
  qbH: { CMP: 9, PATT: 15, PYDS: 102, RATT: 3, RYDS: 20 },
  wrH: { REC: 4, RECYDS: 60 },
  A: { PEN: 3 },
  H: { PEN: 1 },
};

test("football's rows add each side's players and its own counts, passing net of sacks", () => {
  const rows = M.momentRows("football/nfl", ["A", "H"], lines, (p) => TEAM[p] ?? null);
  const by = Object.fromEntries(rows.map((r) => [r.key, r]));
  assert.deepEqual(by.netPassingYards.value, [129, 102]);
  assert.deepEqual(by.rushingYards.value, [47, 20]);
  assert.deepEqual(by.totalYards.value, [176, 122]);
  assert.deepEqual(by.completions.shown, ["12/18", "9/15"]);
  assert.deepEqual(by.totalOffensivePlays.value, [29, 18]);
  assert.deepEqual(by.turnovers.value, [2, 0]);
  assert.equal(by.turnovers.lower, true);
  assert.deepEqual(by.totalPenaltiesYards.value, [3, 1]);
  assert.deepEqual(rows.filter((r) => r.group === "lead").map((r) => r.key), ["totalYards", "netPassingYards", "rushingYards"]);
});

test("a sport without rows gives none", () => {
  assert.deepEqual(M.momentRows("baseball/mlb", ["A", "H"], lines, () => null), []);
});

test("the line score by period from the plays' running scores, a period begun counting what's in it so far", () => {
  const plays = [
    { period: 1, score: { A: 0, H: 7 } },
    { period: 1, score: { A: 3, H: 7 } },
    { period: 2, score: { A: 3, H: 7 } },
    { period: 3, score: { A: 10, H: 7 } },
  ];
  assert.deepEqual(M.lineScoreOf(plays, ["A", "H"]), [[3, 0, 7], [7, 0, 0]]);
  assert.deepEqual(M.lineScoreOf([], ["A", "H"]), [[], []]);
});
