// Each play's Spot (src/lib/sports/sport.ts; set by each sport's reader for the live view's strip, live-strip.tsx): where the game
// stands once it's happened. On the recorded games (tests/fixtures/espn: trimmed, so no shot coordinates or counts: those come
// from the reader's own counting, and a shot without a coordinate has no place).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const { sportOf } = jiti("../src/lib/sports/index.ts");
const NFL = require("./fixtures/espn/nfl-401872958.json");
const MLB = require("./fixtures/espn/mlb-401907924.json");
const NBA = require("./fixtures/espn/nba-401909093.json");
const NHL = require("./fixtures/espn/nhl-401892582.json");

const plays = (league, summary) => sportOf(league).timeline(summary).filter((p) => !p.final);

test("football: every play says who has the ball for the next snap, where, its down and distance, and the drive so far", () => {
  const list = plays("football/nfl", NFL);
  assert.ok(list.every((p) => p.spot?.sport === "football"));
  // McCaffrey's 5-yard run from the SF 15 (2nd & 2): the next snap is SF's, 1st & 10 at the SF 20.
  const run = list.find((p) => /^C\.McCaffrey up the middle to SF 20 for 5 yards/.test(p.text));
  assert.ok(run, "the run is in the recording");
  const s = run.spot;
  assert.equal(s.ball, "25");
  assert.equal(s.yardLine, 20);
  assert.equal(s.down, 1);
  assert.equal(s.distance, 10);
  // Yard lines run 0-100 from the home side's goal line, and a drive counts its snaps from its first.
  for (const p of list) {
    if (p.spot.yardLine != null) assert.ok(p.spot.yardLine >= 0 && p.spot.yardLine <= 100, `${p.text}: ${p.spot.yardLine}`);
    if (p.spot.down == null) assert.equal(p.spot.distance, null);
  }
  assert.ok(list.some((p) => p.spot.drivePlays >= 5));
});

test("baseball: every play says who's on, the outs, the count after it, and who's pitching to whom", () => {
  const list = plays("baseball/mlb", MLB);
  assert.ok(list.every((p) => p.spot?.sport === "baseball"));
  for (const p of list) {
    const s = p.spot;
    assert.ok(s.outs >= 0 && s.outs <= 3);
    assert.ok(s.balls >= 0 && s.balls <= 3 && s.strikes >= 0 && s.strikes <= 2, `${p.text}: ${s.balls}-${s.strikes}`);
    assert.equal(s.bases.length, 3);
  }
  // A pitch's count follows its text ("Pitch 3 : Strike 2 Foul" is two strikes; "Pitch 4 : Ball 1" one ball).
  const foul = list.find((p) => /^Pitch \d+ : Strike 2 Foul/.test(p.text));
  assert.equal(foul.spot.strikes, 2);
  const ball = list.find((p) => /^Pitch \d+ : Ball 2$/.test(p.text));
  assert.equal(ball.spot.balls, 2);
  // An at-bat starts 0-0 with its batter and the pitcher.
  const ab = list.find((p) => p.kind === "at-bat" && p.spot.batter);
  assert.equal(ab.spot.balls + ab.spot.strikes, 0);
  assert.ok(ab.spot.pitcher);
  // A half-inning's third out clears the bases.
  const third = list.find((p) => p.spot.outs === 3);
  assert.deepEqual(third.spot.bases, [false, false, false]);
});

test("basketball: the ball after each play, the other side's once a possession ends, nobody's after a miss", () => {
  const list = plays("basketball/nba", NBA);
  const sides = Object.keys(list[list.length - 1].score);
  assert.ok(list.every((p) => p.spot?.sport === "basketball"));
  for (const p of list) assert.ok(p.spot.ball === null || sides.includes(p.spot.ball));
  const made = list.find((p, i) => i > 0 && p.kind !== "free-throw" && /makes/.test(p.text) && !/free throw/.test(p.text));
  assert.ok(made.spot.ball && made.spot.ball !== made.team, "a made basket gives the ball to the other side");
  const miss = list.find((p) => /misses/.test(p.text) && !/free throw/.test(p.text));
  assert.equal(miss.spot.ball, null);
});

test("hockey: a play's strength says who's on a power play; a shot without a coordinate has no place", () => {
  const list = plays("hockey/nhl", NHL);
  assert.ok(list.every((p) => p.spot?.sport === "hockey"));
  const teams = Object.keys(list[list.length - 1].score);
  for (const p of list) if (p.spot.powerPlay !== undefined) assert.ok(p.spot.powerPlay === null || teams.includes(p.spot.powerPlay));
  assert.ok(list.some((p) => p.spot.powerPlay === null), "even strength is said");
  assert.ok(list.every((p) => p.spot.shot === null), "the recording keeps no coordinates");
});
