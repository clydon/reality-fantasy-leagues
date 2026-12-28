// What football's field says of a play and tells the score over it (src/new/sports/field-motion.js compile): whose points a play's are, what's next after them, and a gain said as one.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { compile } = jiti("../src/new/sports/field-motion.js");

const game = { sides: [{ id: "8", abbr: "DET", color: "0076b6", home: false }, { id: "16", abbr: "MIN", color: "4f2683", home: true }] };
const at = (team, down, distance, yardLine) => ({ team, down, distance, yardLine, text: null });
const play = (o) => compile({ id: "1", type: "Play", period: 4, clock: "14:08", statYardage: null, yardsAfterCatch: null, next: { start: o.end }, ...o }, game).ctx;

test("a pick six is the other side's: the score before it holds till it's in, then it's a touchdown, and a kick's next", () => {
  const x = play({
    text: "(Shotgun) K.Cousins pass deep middle intended for J.Jefferson INTERCEPTED by D.Reed (T.Nowaske) at MIN 32. D.Reed for 32 yards, TOUCHDOWN. J.Bates extra point is GOOD, Center-H.Hatten, Holder-J.Fox.",
    start: at("16", 3, 14, 16), end: at("16", 3, 14, 16), awayScore: 24, homeScore: 17, before: { 8: 17, 16: 17 }, statYardage: 32,
  });
  assert.deepEqual(x.scoreBefore, { 8: 17, 16: 17 });
  assert.equal(x.scorer.id, "8");
  assert.deepEqual(x.result, { l1: "Touchdown", l2: "D. Reed · 32-yd interception", tag: "8" });
  assert.deepEqual([x.after.dd, x.after.team], ["Kickoff", "8"]);
  // With nothing said of the score before it, its words are enough.
  assert.deepEqual(play({ text: "K.Cousins pass deep middle intended for J.Jefferson INTERCEPTED by D.Reed at MIN 32. D.Reed for 32 yards, TOUCHDOWN. J.Bates extra point is GOOD.", start: at("16", 3, 14, 16), end: at("16", 3, 14, 16), awayScore: 24, homeScore: 17 }).scoreBefore, { 8: 17, 16: 17 });
});

test("a kick run back all the way is the side's that caught it", () => {
  const x = play({ text: "W.Reichard kicks 64 yards from MIN 35 to DET 1. J.Small for 99 yards, TOUCHDOWN. J.Bates extra point is GOOD.", start: at("16", 0, 0, 35), end: null, awayScore: 7, homeScore: 0, before: { 8: 0, 16: 0 } });
  assert.deepEqual([x.scorer.id, x.scoreBefore, x.result.l1, x.result.l2], ["8", { 8: 0, 16: 0 }, "Touchdown", "J. Small · 99-yd return"]);
});

test("the side with the ball scores as it did, and no down stands over its points", () => {
  const x = play({ text: "D.Swift left guard for 4 yards, TOUCHDOWN. C.Santos extra point is GOOD.", start: at("16", 3, 4, 96), end: at("16", 3, 4, 96), awayScore: 0, homeScore: 14, before: { 8: 0, 16: 7 }, statYardage: 4 });
  assert.deepEqual([x.scorer.id, x.scoreBefore, x.after.dd], ["16", { 8: 0, 16: 7 }, "Kickoff"]);
});

test("a pass for a loss is a loss, and one for nothing is no gain", () => {
  const pass = (yards) => play({ text: `M.Penix pass short left to B.Robinson to MIN 20 for ${yards} yards (T.Edwards).`, start: at("8", 2, 4, 25), end: at("8", 3, 9, 30), awayScore: 0, homeScore: 7, statYardage: yards }).result.l1;
  assert.equal(pass(-5), "Pass −5");
  assert.equal(pass(0), "Pass · no gain");
  assert.equal(pass(11), "Pass +11");
});

test("caught and thrown back to somebody else: his yards are the play's too, and he's in it", () => {
  // Cardinals at 49ers, September 27, 2026.
  const x = play({ text: "(Shotgun) B.Purdy pass short left to M.Evans to MIN 20 for 2 yards. Lateral to D.Samuel for 80 yards, TOUCHDOWN. E.Pineiro extra point is GOOD.", start: at("16", 3, 12, 18), end: at("16", 3, 12, 18), awayScore: 0, homeScore: 7, before: { 8: 0, 16: 0 }, statYardage: 2 });
  assert.deepEqual([x.result.l1, x.result.l2], ["Touchdown", "B. Purdy \u2192 M. Evans \u2192 D. Samuel \u00b7 82 yds"]);
  const y = play({ text: "B.Purdy pass short left to M.Evans to MIN 20 for 2 yards. Lateral to D.Samuel to MIN 27 for 7 yards (K.Kirk).", start: at("16", 1, 10, 18), end: at("16", 2, 1, 27), awayScore: 0, homeScore: 0, statYardage: 2 });
  assert.equal(y.result.l1, "Pass +9");
});

test("nobody named leaves nothing in their place", () => {
  const x = play({ text: "K.Cousins pass short right intended for J.Addison INTERCEPTED by A.St. Someone-Else at MIN 47.", start: at("16", 3, 9, 27), end: at("8", 1, 10, 21), awayScore: 27, homeScore: 24 });
  assert.ok(!/^ ·/.test(x.result.l2), x.result.l2);
});

test("at the half it's nobody's down", () => {
  const x = play({ text: "END QUARTER 2", type: "End of half", say: "Halftime", start: at("16", 2, 10, 31), end: at("16", 2, 10, 31), awayScore: 10, homeScore: 10 });
  assert.deepEqual([x.after.dd, x.after.at, x.after.down], ["2nd half next", "", null]);
});
