// The spoiler shield's hold window (src/lib/sports/hold.ts; BACKLOG 427; the user's rule of 2026-12-07): a weekly league holds its
// current week, a daily league its latest day until the next day's first game, anything else three days. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { holdFrom, eastMidnight, eastDay, agedOut } = jiti("../src/lib/sports/hold.ts");

const at = (s) => Date.parse(s);

test("a weekly league holds its current week, from midnight in the East", () => {
  const lnow = { weeks: [{ label: "Week 14", from: "2026-12-09", to: "2026-12-15" }], days: [], from: "2026-12-09" };
  const from = holdFrom(lnow, {}, at("2026-12-14T15:00:00Z"));
  assert.equal(new Date(from).toISOString(), "2026-12-09T05:00:00.000Z", "midnight EST");
  assert.equal(agedOut("2026-12-08T01:15:00Z", from), true, "last week's Monday night game is seen by age");
  assert.equal(agedOut("2026-12-11T01:15:00Z", from), false, "this week's Thursday night game is held");
  // Off-season or between weeks: the last six days.
  const gap = holdFrom({ weeks: lnow.weeks, days: [], from: null }, {}, at("2026-12-14T15:00:00Z"));
  assert.equal(eastDay(gap), "2026-12-08");
});

test("a weekly league's week across a clock change starts at local midnight", () => {
  // Clocks go back Sun 2026-11-01: a week from Wed 2026-10-28 starts at midnight EDT.
  const from = holdFrom({ weeks: [{ label: "Week 8", from: "2026-10-28", to: "2026-11-03" }], days: [], from: "2026-10-28" }, {}, at("2026-11-02T18:00:00Z"));
  assert.equal(new Date(from).toISOString(), "2026-10-28T04:00:00.000Z", "midnight EDT");
  assert.equal(new Date(eastMidnight("2026-11-04")).toISOString(), "2026-11-04T05:00:00.000Z", "midnight EST after it");
});

test("a daily league holds the latest day until the next day's first game begins", () => {
  const lnow = { weeks: [], days: ["2026-07-13", "2026-07-14", "2026-07-15"], from: "2026-07-13" };
  const firstStarts = { "2026-07-14": "2026-07-14T17:05:00Z", "2026-07-15": "2026-07-15T17:05:00Z" };
  // Wednesday 10 AM EDT, before Wednesday's first pitch: Tuesday's games are still held.
  const morning = holdFrom(lnow, firstStarts, at("2026-07-15T14:00:00Z"));
  assert.equal(morning, at("2026-07-14T17:05:00Z"));
  assert.equal(agedOut("2026-07-14T23:05:00Z", morning), false, "Tuesday night's game, held");
  assert.equal(agedOut("2026-07-13T23:05:00Z", morning), true, "Monday's, seen by age");
  // Once Wednesday's first game begins, Tuesday's are seen by age.
  const afternoon = holdFrom(lnow, firstStarts, at("2026-07-15T17:30:00Z"));
  assert.equal(afternoon, at("2026-07-15T17:05:00Z"));
  assert.equal(agedOut("2026-07-14T23:05:00Z", afternoon), true);
});

test("a daily league with no game in three days holds nothing older; a tour holds three days", () => {
  const brk = holdFrom({ weeks: [], days: ["2026-07-10"], from: null }, {}, at("2026-07-15T14:00:00Z"));
  assert.equal(eastDay(brk), "2026-07-13");
  const tour = holdFrom({ weeks: [], days: [], from: null }, {}, at("2026-07-15T14:00:00Z"));
  assert.equal(eastDay(tour), "2026-07-12");
  assert.equal(agedOut(null, tour), false, "a game with no start is never aged");
});
