// The NFL's clock between ESPN's updates (src/lib/sports/nfl-clock.ts): what stops it, how it runs, the play clock's cap; and the
// NBA's (nba-clock.ts). Its accuracy on whole games is scripts/dev-test/nfl-clock-eval.js's (83% within 5 s on 2026-11-29's 14).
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

test("the estimate: running on from the anchor, held where it stops, never past the play clock", () => {
  const at = 1_000_000;
  const run = { clock: 600, at, quarter: 2, play: { text: "J.Mason up the middle for 4 yards.", clock: 600, at } };
  assert.equal(C.estimateNflClock(run, at + 10_000), 590, "runs in real time");
  assert.equal(C.estimateNflClock(run, at + 120_000), 600 - C.PLAY_CLOCK_MS / 1000, "no further than the play clock");
  const inc = { ...run, play: { ...run.play, text: "J.Goff pass incomplete short left." } };
  assert.equal(C.estimateNflClock(inc, at + 30_000), 595, "an incompletion: its own seconds off, then held");
  assert.equal(C.estimateNflClock({ ...run, clock: 3 }, at + 10_000), 0, "never below 0");
  assert.equal(C.nflSeconds("12:22"), 742);
  assert.equal(C.nflSeconds("soon"), null);
});

test("the NBA's: a whistle holds it, a live ball runs it (a steal, a rebound), a made basket stops it only in the last two minutes", () => {
  const B = jiti("../src/lib/sports/nba-clock.ts");
  const after = (t, q = 2, c = 300) => B.nbaAfter(t, q, c).hold;
  assert.equal(after("Jalen Brunson shooting foul (Jaylen Brown draws the foul)"), true);
  assert.equal(after("Celtics Full timeout"), true);
  assert.equal(after("Josh Green out of bounds bad pass turnover"), true);
  assert.equal(after("Khaman Maluach lost ball turnover (Josh Okogie steals)"), false, "a steal: the ball's live");
  assert.equal(after("Jaylen Brown defensive rebound"), false);
  assert.equal(after("Suns defensive team rebound"), true, "a team rebound: out of bounds");
  assert.equal(after("Jalen Brunson makes 18-foot pullup jump shot"), false);
  assert.equal(after("Jalen Brunson makes 18-foot pullup jump shot", 4, 90), true, "the last two minutes");
  assert.equal(after("Austin Reaves makes free throw 2 of 2"), false, "the last free throw made: runs from the inbound");
  assert.equal(after("Austin Reaves makes free throw 1 of 2"), true);
  const at = 1_000_000;
  const a = { clock: 300, at, quarter: 2, play: { text: "Jaylen Brown defensive rebound", clock: 300, at } };
  assert.equal(B.estimateNbaClock(a, at + 10_000), 290);
  assert.equal(B.estimateNbaClock(a, at + 60_000), 300 - B.SHOT_CLOCK_MS / 1000, "no further than the shot clock");
  assert.equal(B.nbaSeconds("41.3"), 41.3);
  assert.equal(B.nbaSeconds("5:32"), 332);
});

test("live: held until the snapped play's in, through breaks, a few seconds off after a stop, never past LIVE_RUN_S", () => {
  const t = 1_000_000;
  const at = (clock, text, playSince = t + 10_000, quarter = 2) => ({ clock: 600, changedAt: t, quarter: 2, play: text ? { text, clock, quarter } : null, playSince });
  const run = "J.Mason up the middle for 4 yards.";
  assert.equal(C.liveNflClock(at(640, run), t + 20_000), 600, "the play snapped at 10:00 isn't in yet (the newest is the one before): held");
  assert.equal(C.liveNflClock(at(600, run), t + 20_000), 580, "it's in and it runs: from the change of ESPN's clock");
  assert.equal(C.liveNflClock(at(600, run), t + 120_000), 600 - C.LIVE_RUN_S, "then no further than LIVE_RUN_S");
  assert.equal(C.liveNflClock(at(600, "J.Goff pass incomplete short left."), t + 30_000), 595, "a stop: its own seconds off, held");
  assert.equal(C.liveNflClock(at(600, "Official Timeout at 10:00."), t + 90_000), 600, "a TV break: held");
  assert.equal(C.liveNflClock(at(600, "Timeout #1 by CLV at 10:00."), t + 90_000), 600, "a team's timeout: held");
  assert.equal(C.liveNflClock(at(600, "Two-Minute Warning"), t + 90_000), 600, "the two-minute warning: held");
  // After a break the next snap's at the same clock (no change of ESPN's): it runs from when that play came in.
  assert.equal(C.liveNflClock(at(600, run, t + 200_000), t + 210_000), 590, "a play after a break: from when it came in");
  // The list ahead of the scoreboard: a timeout at 9:40 after ESPN's 10:00 is the anchor.
  assert.equal(C.liveNflClock(at(580, "Timeout #2 by LV at 09:40.", t + 30_000), t + 60_000), 580, "a newer play than ESPN's clock");
  // The last quarter's end stays newest into the next's first snap: not ahead of 15:00.
  assert.equal(C.liveNflClock({ ...at(0, "END QUARTER 1", t + 5_000, 1), clock: 900, quarter: 2 }, t + 30_000), 900, "the last quarter's play isn't this one's");
});
