// The NFL's clock between ESPN's updates (src/lib/sports/nfl-clock.ts): what stops it, how it runs, the play clock's cap and
// ESPN's still clock. Its accuracy on whole games is scripts/dev-test/nfl-clock-eval.js's (83% within 5 s on 2026-11-29's 14).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = jiti("../src/lib/sports/nfl-clock.ts");

test("what stops the clock: incompletions, scores, kicks, turnovers, timeouts, pre-snap fouls; out of bounds only late in a half", () => {
  const stops = (t, q = 2, c = 600) => C.clockStopsAfter(t, q, c);
  assert.equal(stops("(Shotgun) J.Goff pass incomplete short left to J.Gibbs."), true);
  assert.equal(stops("C.McCaffrey up the middle to SF 20 for 5 yards (Ma.Wilson)."), false);
  assert.equal(stops("B.Purdy pass short left to M.Evans for 23 yards, TOUCHDOWN."), true);
  assert.equal(stops("B.Gillikin punts 41 yards to end zone, Touchback."), true);
  assert.equal(stops("Timeout #2 by NE at 10:19."), true);
  assert.equal(stops("PENALTY on GB-K.Johnson, False Start, 5 yards, enforced at GB 30 - No Play."), true);
  assert.equal(stops("P.Mahomes FUMBLES (Aborted) at KC 31, and recovers at KC 30."), false, "its own side falls on it");
  assert.equal(stops("A.Abdullah right end pushed ob at TEN 37 for 8 yards.", 2, 600), false, "out of bounds early: it restarts");
  assert.equal(stops("A.Abdullah right end pushed ob at TEN 37 for 8 yards.", 2, 90), true, "in the last two minutes of the half");
  assert.equal(stops("A.Abdullah right end pushed ob at TEN 37 for 8 yards.", 4, 290), true, "in the last five of the game");
});

test("the estimate: running on from the anchor, held where it stops, never past the play clock, held when ESPN's clock is still", () => {
  const at = 1_000_000;
  const run = { clock: 600, at, quarter: 2, play: { text: "J.Mason up the middle for 4 yards.", clock: 600, at } };
  assert.equal(C.estimateNflClock(run, at + 10_000), 590, "runs in real time");
  assert.equal(C.estimateNflClock(run, at + 120_000), 600 - C.PLAY_CLOCK_MS / 1000, "no further than the play clock");
  const inc = { ...run, play: { ...run.play, text: "J.Goff pass incomplete short left." } };
  assert.equal(C.estimateNflClock(inc, at + 30_000), 595, "an incompletion: its own seconds off, then held");
  assert.equal(C.estimateNflClock({ ...run, stillSince: at - 9_000 }, at + 20_000), 600, "ESPN's clock still for 9 s: held");
  assert.equal(C.estimateNflClock({ ...run, clock: 3 }, at + 10_000), 0, "never below 0");
  assert.equal(C.nflSeconds("12:22"), 742);
  assert.equal(C.nflSeconds("soon"), null);
});
