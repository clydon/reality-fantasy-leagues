// Home's sports card folded (src/lib/sports/fold-line.ts): its title and its tally, held results only ever counted. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const F = jiti("../src/lib/sports/fold-line.ts");

const c = (o) => ({ games: 9, right: 0, wrong: 0, hidden: 0, live: 0, ...o });

test("the title: the league and how many games", () => {
  assert.equal(F.foldTitle("NFL", 9), "NFL · 9 games");
  assert.equal(F.foldTitle("NBA", 1), "NBA · 1 game");
});

test("showing scores: right and wrong, no zeros", () => {
  assert.equal(F.foldTally(c({ right: 4, wrong: 4 })), "4 right · 4 wrong");
  assert.equal(F.foldTally(c({ right: 4 })), "4 right");
  assert.equal(F.foldTally(c({ wrong: 2 })), "2 wrong");
});

test("holding: only how many are hidden", () => {
  assert.equal(F.foldTally(c({ hidden: 3 })), "3 results hidden");
  assert.equal(F.foldTally(c({ hidden: 1 })), "1 result hidden");
  assert.equal(F.foldTally(c({ right: 4, wrong: 1, hidden: 3 })), "4 right · 1 wrong · 3 hidden");
});

test("nothing settled: on now, else nothing settled yet", () => {
  assert.equal(F.foldTally(c({ live: 2 })), "2 on now");
  assert.equal(F.foldTally(c({})), "Nothing settled yet");
  assert.equal(F.foldTally(c({ hidden: 2, live: 1 })), "2 results hidden · 1 on now");
});

test("at most three parts: on now goes first", () => {
  assert.equal(F.foldTally(c({ right: 1, wrong: 1, hidden: 1, live: 1 })), "1 right · 1 wrong · 1 hidden");
  assert.equal(F.foldTally(c({ right: 1, wrong: 1, live: 2 })), "1 right · 1 wrong · 2 on now");
});

test("folds from three rows", () => {
  assert.equal(F.FOLD_FROM, 3);
});
