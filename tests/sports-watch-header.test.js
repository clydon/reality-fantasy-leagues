// The watch along's header words (src/lib/sports/watch-header.ts): before the start it says the start, in the sport's word, and never
// "Live" (the main session, 2026-12-21: "Live" under "STARTS 8:07 AM" before the start). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { headerWords, timeOf } = jiti("../src/lib/sports/watch-header.ts");

const startsAt = "2026-12-21T13:07:00.000Z";
const base = { league: "basketball/wnba", clock: { mode: "live" }, awayMs: null, asked: true, started: false, over: false, atEnd: false, startsAt, half: false, here: null, behindMs: 0 };

test("before the start: the start in the sport's word, and never Live", () => {
  for (const [league, word] of [["basketball/wnba", "Tip-off"], ["football/nfl", "Kickoff"], ["hockey/nhl", "Puck drop"], ["baseball/mlb", "First pitch"]]) {
    for (const clock of [{ mode: "live" }, { mode: "synced", running: true }, { mode: "synced", running: false }]) {
      const w = headerWords({ ...base, league, clock });
      assert.equal(w.where, `${word} ${timeOf(startsAt)}`);
      assert.equal(w.state, "Not started");
      assert.notEqual(w.state, "Live");
    }
  }
  assert.deepEqual(headerWords({ ...base, startsAt: null }), { where: "Starts soon", state: "Not started" });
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
  assert.equal(headerWords({ ...base, started: true, asked: false }).where, "");
});
