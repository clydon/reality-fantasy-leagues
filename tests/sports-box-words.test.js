// A player's stat line in a box score's words (src/lib/sports/box-words.ts statWords; lane 6 part 7, the part 6 check's P1): "246 pass
// yds · 2 pass TD · 0.7 INT", never the engine's nouns ("0.7 interceptions thrown"), in the sport's own order whatever order the stats
// come in, so a pair of players reads across. Pure: no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { statWords, leadLine } = jiti("../src/lib/sports/box-words.ts");

const L = "football/nfl";

test("a quarterback's line: box-score words in the sport's order", () => {
  assert.equal(statWords([{ key: "INT", value: 0.7 }, { key: "PTD", value: 2.2 }, { key: "PYDS", value: 246 }], L), "246 pass yds · 2.2 pass TD · 0.7 INT");
});

test("a receiver's and a back's: rec, rec yds, rush TD, the same order for both sides of a pair", () => {
  assert.equal(statWords([{ key: "RECYDS", value: 61 }, { key: "REC", value: 4.8 }, { key: "RECTD", value: 0.4 }], L), "4.8 rec · 61 rec yds · 0.4 rec TD");
  assert.equal(statWords([{ key: "RECYDS", value: 49 }, { key: "RTD", value: 0.8 }, { key: "RYDS", value: 68 }], L), "68 rush yds · 0.8 rush TD · 49 rec yds");
});

test("a kicker's distance as a field goal, a fumble recovered by its noun, a defense's bracket as what it is", () => {
  assert.equal(statWords([{ key: "FGM40", value: 1 }, { key: "XPM", value: 5 }], L), "1 FG 40-49 · 5 XPM");
  assert.match(statWords([{ key: "FREC", value: 1 }], L), /^1 fumble recovered$/);
  assert.equal(statWords([{ key: "PA14_20", value: 1 }], L), "allowing 14 to 20");
});

test("a line where there's room for a few (leadLine, lane 6 part 47): yards and touchdowns first, never a QB's '9 CMP'", () => {
  const qb = [{ key: "CMP", value: 9 }, { key: "PATT", value: 19 }, { key: "PYDS", value: 151 }, { key: "INT", value: 0 }];
  assert.equal(leadLine(qb, L, 1), "151 pass yds");
  assert.equal(leadLine(qb, L), "151 pass yds · 9 CMP · 19 ATT");
  assert.equal(leadLine([{ key: "REC", value: 4 }, { key: "RECYDS", value: 80 }, { key: "RECTD", value: 1 }], L), "80 rec yds · 1 rec TD · 4 rec");
  assert.equal(leadLine([{ key: "REC", value: 1 }, { key: "TGT", value: 3 }], L), "1 rec · 3 targets", "a target in words, never TGTS");
  assert.equal(leadLine([{ key: "PTS", value: 12 }, { key: "REB", value: 4 }], "basketball/nba", 1), "12 PTS", "no yards: the sport's order");
  assert.equal(leadLine([{ key: "PYDS", value: 0 }], L), null);
});
