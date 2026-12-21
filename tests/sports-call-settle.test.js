// When a call on one game is settled (src/lib/sports/call-settle.ts; lane 6 part 40): the watch along's ticks and the early-settle
// push read the same rule. An Over comes true the moment the total passes its line, an Under only at the end; a part once its last
// period has ended (the 2nd half only at the final); early, only what came true. Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { totalState, partState, settledEarly, passedAt } = jiti("../src/lib/sports/call-settle.ts");
const { callTruePush } = jiti("../src/lib/sports/game-push.ts");

const sides = ["phi", "nyj"];
const at = (score, ends = [], over = false) => ({ sides, score, ends, over });

test("the total: Over the moment it passes the line, Under only at the end", () => {
  assert.equal(totalState("over", 41.5, at({ phi: 21, nyj: 17 })), null, "38 so far: nothing settled");
  assert.equal(totalState("over", 41.5, at({ phi: 24, nyj: 21 })), "right", "45 passes 41.5 mid-game");
  assert.equal(totalState("under", 41.5, at({ phi: 24, nyj: 21 })), "wrong");
  assert.equal(totalState("under", 41.5, at({ phi: 21, nyj: 17 }, [], true)), "right", "an Under only at the final");
  assert.equal(totalState("over", 41.5, at({ phi: 21, nyj: 17 }, [], true)), "wrong");
});

test("a part: its margin while on, settled once its last period has ended", () => {
  const h1 = { periods: [1, 2], toEnd: false };
  assert.deepEqual(partState(h1, "phi", at({ phi: 7, nyj: 3 }, [{ phi: 7, nyj: 3 }])), { margin: 4, state: null }, "in the 2nd quarter");
  // At the half (two ends passed) the part's score is the half's, not the score since.
  const half = [{ phi: 7, nyj: 3 }, { phi: 14, nyj: 10 }];
  assert.deepEqual(partState(h1, "phi", at({ phi: 14, nyj: 17 }, [...half, { phi: 14, nyj: 17 }])), { margin: 4, state: "right" });
  assert.deepEqual(partState(h1, "nyj", at({ phi: 14, nyj: 10 }, half)), { margin: -4, state: "wrong" });
  // The 2nd half runs to the end: its score from the half on, settled only at the final.
  const h2 = { periods: [3, 4], toEnd: true };
  assert.deepEqual(partState(h2, "nyj", at({ phi: 21, nyj: 24 }, [...half, { phi: 21, nyj: 17 }, { phi: 21, nyj: 24 }])), { margin: 7, state: null });
  assert.deepEqual(partState(h2, "nyj", at({ phi: 21, nyj: 24 }, [...half, { phi: 21, nyj: 17 }, { phi: 21, nyj: 24 }], true)), { margin: 7, state: "right" });
  // A part tied: nobody's right.
  assert.equal(partState(h1, "phi", at({ phi: 10, nyj: 10 }, [{ phi: 3, nyj: 3 }, { phi: 10, nyj: 10 }])).state, "wrong");
});

test("settled early: only what came true, never at the final, never a part that runs to the end", () => {
  assert.equal(settledEarly({ line: 41.5 }, at({ phi: 21, nyj: 17 })), null);
  assert.deepEqual(settledEarly({ line: 41.5 }, at({ phi: 24, nyj: 21 })), { answer: "over", score: { phi: 24, nyj: 21 } });
  assert.equal(settledEarly({ line: 41.5 }, at({ phi: 24, nyj: 21 }, [], true)), null, "the final's own line tells it");
  const h1 = { part: { periods: [1, 2], toEnd: false } };
  assert.equal(settledEarly(h1, at({ phi: 7, nyj: 3 }, [{ phi: 7, nyj: 3 }])), null, "the half not over");
  assert.deepEqual(settledEarly(h1, at({ phi: 14, nyj: 17 }, [{ phi: 7, nyj: 3 }, { phi: 14, nyj: 10 }, { phi: 14, nyj: 17 }])), { answer: "phi", score: { phi: 14, nyj: 10 } });
  assert.equal(settledEarly(h1, at({ phi: 10, nyj: 10 }, [{ phi: 3, nyj: 3 }, { phi: 10, nyj: 10 }])), null, "a tied half: nothing came true");
  assert.equal(settledEarly({ part: { periods: [3, 4], toEnd: true } }, at({ phi: 21, nyj: 24 }, [{ phi: 7, nyj: 3 }, { phi: 14, nyj: 10 }, { phi: 21, nyj: 17 }])), null);
  // Baseball's first 5 innings: settled once the 5th has ended.
  const f5 = { part: { periods: [1, 5], toEnd: false } };
  const five = [1, 1, 2, 2, 3].map((n, i) => ({ phi: n, nyj: i }));
  assert.equal(settledEarly(f5, at({ phi: 3, nyj: 3 }, five.slice(0, 4))), null);
  assert.deepEqual(settledEarly(f5, at({ phi: 3, nyj: 5 }, [...five, { phi: 3, nyj: 5 }])), { answer: "nyj", score: { phi: 3, nyj: 4 } });
});

test("passedAt: the first play whose total is over the line", () => {
  const plays = [
    { at: "2026-12-20T18:10:00Z", score: { phi: 21, nyj: 17 } },
    { at: "2026-12-20T18:20:00Z" },
    { at: "2026-12-20T18:30:00Z", score: { phi: 24, nyj: 21 } },
    { at: "2026-12-20T18:40:00Z", score: { phi: 31, nyj: 21 } },
  ];
  assert.equal(passedAt(plays, 41.5), Date.parse("2026-12-20T18:30:00Z"));
  assert.equal(passedAt(plays, 60.5), null);
});

test("the push: your call came true, the game and how it stands", () => {
  assert.deepEqual(callTruePush({ game: "Eagles at Jets", call: { line: 41.5, total: 45 } }), { title: "Your call came true: Over 41.5", body: "Eagles at Jets · 45 points so far" });
  assert.deepEqual(callTruePush({ game: "Yankees at Red Sox", call: { line: 8.5, total: 9, word: "runs" } }).body, "Yankees at Red Sox · 9 runs so far");
  assert.equal(callTruePush({ game: "Eagles at Jets", which: "Over/under", call: { line: 41.5, total: 45 } }).body, "Over/under · Eagles at Jets · 45 points so far");
  assert.deepEqual(callTruePush({ game: "Eagles at Jets", call: { side: "Eagles", the: "the 1st half", score: [14, 10] } }), { title: "Your call came true: Eagles won the 1st half", body: "Eagles at Jets · 14 to 10" });
});
