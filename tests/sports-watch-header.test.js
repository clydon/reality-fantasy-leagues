// The watch along's header words (src/lib/sports/watch-header.ts): before the start it says the start, in the sport's word, and never
// "Live" (the main session, 2026-12-21: "Live" under "STARTS 8:07 AM" before the start). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { aloud, behindFor, behindSaid, endedSaid, headerWords, hereOnClock, ownLines, timeOf } = jiti("../src/lib/sports/watch-header.ts");

const startsAt = "2026-12-21T13:07:00.000Z";
test("where you are in a game you're behind in, off your clock alone (lane 6 part 61)", () => {
  const now = Date.parse("2026-12-21T20:00:00Z");
  const min = 60_000;
  const at = (o) => behindSaid({ wall: now, moment: now - 20 * min, words: "Q2 4:10", running: true, ...o }, now);
  assert.equal(at({}), "At Q2 4:10, 20 min behind");
  assert.equal(at({ words: null }), "20 min behind");
  assert.equal(at({ moment: now - 65 * min }), "At Q2 4:10, 1 h 5 min behind");
  assert.equal(at({ moment: now - 120 * min }), "At Q2 4:10, 2 h behind");
  // Paused, or left longer ago than a clock is taken as running on: where you were alone.
  assert.equal(at({ running: false }), "At Q2 4:10");
  assert.equal(at({ wall: now - 16 * min, moment: now - 36 * min }), "At Q2 4:10");
  // Under a minute is not behind; nothing known, nothing said.
  assert.equal(at({ moment: now - 30_000, words: null }), null);
  assert.equal(at({ moment: null, words: null }), null);
  assert.equal(behindSaid(null, now), null);
});

test("how far behind, on the clock's round button and said aloud", () => {
  const at = (min) => ((s) => [ownLines(s).join(" | "), aloud(s)])(behindFor(min * 60_000));
  assert.deepEqual(at(1), ["1 min | behind", "1 minute behind"]);
  assert.deepEqual(at(12), ["12 min | behind", "12 minutes behind"]);
  assert.deepEqual(at(60), ["1 h | behind", "1 hour behind"]);
  assert.deepEqual(at(101), ["1 h 41 | behind", "1 hour 41 minutes behind"]);
  assert.deepEqual(at(120), ["2 h | behind", "2 hours behind"]);
  assert.deepEqual(at(121), ["2 h 1 | behind", "2 hours 1 minute behind"]);
  assert.deepEqual([ownLines("Your clock"), aloud("Your clock")], [["Your", "clock"], "Your clock"]);
  assert.deepEqual([ownLines("Paused"), aloud("Paused")], [["Paused"], "Paused"]);
});

test("how it ended, at its end on the watch along (lane 6 part 61)", () => {
  const s = (a, b) => [{ short: "Bills", score: a }, { short: "Chiefs", score: b }];
  const nfl = { periods: 4, regulation: 4, word: "quarter" };
  assert.equal(endedSaid(s(27, 24), nfl), "Bills won by 3");
  assert.equal(endedSaid(s(24, 27), nfl), "Chiefs won by 3");
  assert.equal(endedSaid(s(27, 24), { ...nfl, periods: 5 }), "Bills won by 3 in overtime");
  assert.equal(endedSaid(s(5, 4), { periods: 11, regulation: 9, word: "inning" }), "Bills won by 1 in 11 innings");
  assert.equal(endedSaid(s(20, 20), { ...nfl, periods: 5 }), "Tied 20–20");
});

const base = { league: "basketball/wnba", clock: { mode: "live" }, awayMs: null, asked: true, started: false, over: false, atEnd: false, startsAt, half: false, here: null, behindMs: 0 };

test("before the start: the start in the sport's word, and never Live", () => {
  for (const [league, word] of [["basketball/wnba", "Tip-off"], ["football/nfl", "Kickoff"], ["hockey/nhl", "Puck drop"], ["baseball/mlb", "First pitch"]]) {
    for (const clock of [{ mode: "live" }, { mode: "synced", running: true }, { mode: "synced", running: false }]) {
      const w = headerWords({ ...base, league, clock });
      assert.equal(w.where, timeOf(startsAt));
      assert.equal(w.state, word);
      assert.notEqual(w.state, "Live");
    }
  }
  assert.deepEqual(headerWords({ ...base, startsAt: null }), { where: "Starts soon", state: "" });
});

test("once on: Live with the clock's place, then Final and Over", () => {
  assert.deepEqual(headerWords({ ...base, started: true, here: "Q3 4:12" }), { where: "Q3 4:12", state: "Live" });
  assert.deepEqual(headerWords({ ...base, started: true, half: true, here: "Q2 0:00" }), { where: "Halftime", state: "Live" });
  assert.deepEqual(headerWords({ ...base, started: true, over: true, atEnd: true }), { where: "Final", state: "Over" });
});

test("your own clock, away, and ESPN not yet answered", () => {
  const own = { ...base, started: true, here: "Q1 8:00", clock: { mode: "synced", running: true } };
  assert.equal(headerWords({ ...own, behindMs: 12 * 60_000 }).state, "12 min behind");
  assert.equal(headerWords({ ...own, behindMs: 90 * 60_000 }).state, "1 h 30 min behind");
  assert.equal(headerWords({ ...own, clock: { mode: "synced", running: false } }).state, "Paused");
  assert.deepEqual(headerWords({ ...own, awayMs: 5 * 60_000 }), { where: "Hidden", state: "Away 5 min" });
  // Its end reached fifteen minutes after everyone: nothing left to be behind on, the clock running or not.
  for (const running of [true, false]) assert.deepEqual(headerWords({ ...own, clock: { mode: "synced", running }, over: true, atEnd: true, behindMs: 15 * 60_000 }), { where: "Final", state: "Over" });
  assert.equal(headerWords({ ...base, started: true, asked: false }).where, "");
  // Not asked yet is unknown, never "Not started": a game in its 1st quarter said so for the first moment of a visit (lane 6 part 61).
  assert.equal(headerWords({ ...base, started: false, asked: false }).state, "");
});

test("on your own clock it's halftime once the half's last play is in, never as the clock runs down to it", () => {
  // Texans at Eagles, December 24, 2026: a timeout at 0:02, the clock run on to 0:00, then the 42-yard field goal.
  assert.equal(hereOnClock("Q2 0:00", { period: 2, clock: "0:02" }, 2, false), "Q2 0:00");
  assert.equal(hereOnClock("Q2 0:00", { period: 2, clock: "0:00" }, 2, false), "Halftime");
  assert.equal(hereOnClock("Q4 0:00", { period: 4, clock: "0:00" }, 2, false), "Q4 0:00", "the half's own period alone");
  assert.equal(hereOnClock("P2 20:00", { period: 2, clock: "0:00" }, 2, true), "P2 20:00", "a clock that counts up starts at 0:00");
  assert.equal(hereOnClock("Q2 0:00", { period: 2, clock: null }, 2, false), "Q2 0:00");
});
