// A league's Schedule (src/lib/sports/schedule-day.ts): the day it opens on and what it's called, a day's games in order with nothing given away to somebody
// hiding scores, and what a final says. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dayNow, inDay, finalWords } = jiti("../src/lib/sports/schedule-day.ts");

const at = (s) => Date.parse(s);

test("the day a league by days opens on: tonight's until four in the morning, then the next it plays", () => {
  const nba = ["2026-12-22", "2026-12-23", "2026-12-25", "2026-12-26"];
  assert.deepEqual(dayNow(nba, at("2026-12-24T04:50:00Z")), { day: "2026-12-23", word: "Today" }, "11:50 PM in New York");
  // The night's West Coast games are still on.
  assert.deepEqual(dayNow(nba, at("2026-12-24T05:30:00Z")), { day: "2026-12-23", word: "Tonight" }, "half past midnight");
  assert.deepEqual(dayNow(nba, at("2026-12-24T09:30:00Z")), { day: "2026-12-25", word: null }, "half past four");
  assert.deepEqual(dayNow(nba, at("2026-12-25T18:00:00Z")), { day: "2026-12-25", word: "Today" });
});

test("a day nobody plays: the next one by its date, never as today", () => {
  const nhl = ["2026-12-22", "2026-12-26", "2026-12-27"];
  assert.deepEqual(dayNow(nhl, at("2026-12-23T22:00:00Z")), { day: "2026-12-26", word: null });
  // Past midnight into a day it does play, after one it didn't.
  assert.deepEqual(dayNow(nhl, at("2026-12-26T05:30:00Z")), { day: "2026-12-26", word: "Today" });
  // Past the last one: that one, by its date.
  assert.deepEqual(dayNow(nhl, at("2027-01-05T22:00:00Z")), { day: "2026-12-27", word: null });
  assert.deepEqual(dayNow([], at("2027-01-05T22:00:00Z")), { day: null, word: null });
});

test("the nights the clocks change are one night each", () => {
  // Back at 2 AM on Sunday, November 1, 2026: 1:30 AM comes twice, both still Saturday night's.
  const days = ["2026-10-31", "2026-11-01"];
  assert.equal(dayNow(days, at("2026-11-01T05:30:00Z")).day, "2026-10-31");
  assert.equal(dayNow(days, at("2026-11-01T06:30:00Z")).day, "2026-10-31");
  assert.equal(dayNow(days, at("2026-11-01T15:00:00Z")).day, "2026-11-01");
  // Forward at 2 AM on Sunday, March 14, 2027.
  const spring = ["2027-03-13", "2027-03-14"];
  assert.equal(dayNow(spring, at("2027-03-14T05:30:00Z")).day, "2027-03-13");
  assert.equal(dayNow(spring, at("2027-03-14T15:00:00Z")).day, "2027-03-14");
});

const NIGHT = at("2026-12-24T04:50:00Z");
const game = (id, start, state) => ({ id, at: start, state, final: state === "post" });
const night = [game("cle", "2026-12-24T00:00:00Z", "post"), game("por", "2026-12-24T00:30:00Z", "post"), game("den", "2026-12-24T03:00:00Z", "in"), game("gs", "2026-12-24T03:30:00Z", "in"), game("late", "2026-12-24T05:00:00Z", "pre")];
const ids = (xs) => xs.map((g) => g.id).join(" ");

test("a day in order: what's on as it began, what's to come, then what's over, the latest first; one you play leads", () => {
  assert.equal(ids(inDay(night, { now: NIGHT, held: () => false })), "den gs late por cle");
  assert.equal(ids(inDay(night, { now: NIGHT, held: () => false, first: (g) => g.id === "cle" })), "cle den gs late por");
});

test("the same day held says nothing: the latest to begin first, whatever has ended", () => {
  const held = () => true;
  const as = (state) => night.map((g) => (g.state === "pre" ? g : { ...g, state, final: state === "post" }));
  assert.equal(ids(inDay(night, { now: NIGHT, held })), "gs den por late cle");
  assert.equal(ids(inDay(as("in"), { now: NIGHT, held })), ids(inDay(as("post"), { now: NIGHT, held })));
});

test("a final says how it ended: overtime, a shootout, extra innings, a tie", () => {
  const f = (league, a, b, n, won = 0) => finalWords({ league, sides: [a, b].map((score, i) => ({ score: String(score), winner: a === b ? false : i === won, by: Array(n).fill(0) })) });
  assert.equal(f("basketball/nba", 129, 102, 4), "Final");
  assert.equal(f("basketball/nba", 107, 104, 5), "Final · OT");
  assert.equal(f("basketball/nba", 141, 139, 6), "Final · 2OT");
  assert.equal(f("football/nfl", 20, 20, 5), "Tie");
  assert.equal(f("hockey/nhl", 3, 2, 4), "Final · OT");
  assert.equal(f("hockey/nhl", 3, 2, 5), "Final · SO");
  assert.equal(f("baseball/mlb", 5, 4, 11), "Final · 11 innings");
  assert.equal(finalWords({ league: "baseball/mlb", sides: [{ score: "5", winner: true }, { score: "4", winner: false }] }), "Final", "no points by period kept");
});
