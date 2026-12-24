/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// The days everybody knows (src/lib/sports/big-days.ts): which they are, and when a league's Games tab says one. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { namedDay, isNamedDay, fewPicked, bigDayOf } = jiti("../src/lib/sports/big-days.ts");

test("the fourth Thursday of November, and Christmas, in the leagues that play on them", () => {
  assert.deepEqual(["2025-11-27", "2026-11-26", "2027-11-25", "2028-11-23", "2029-11-22", "2030-11-28"].map((d) => namedDay("football/nfl", d)), Array(6).fill("Thanksgiving"));
  assert.equal(namedDay("football/nfl", "2026-11-19"), null);
  assert.equal(namedDay("basketball/nba", "2026-11-26"), null, "the NBA doesn't play on it");
  assert.deepEqual([namedDay("football/nfl", "2026-12-25"), namedDay("basketball/nba", "2026-12-25"), namedDay("hockey/nhl", "2026-12-25")], ["Christmas", "Christmas", null]);
  assert.deepEqual([isNamedDay("Christmas"), isNamedDay("Week 16")], [true, false]);
});

test("one of a week's games picked by itself, or only Christmas's, isn't a week begun on", () => {
  const [xmas, night, sunday] = ["2026-12-25T18:00:00Z", "2026-12-26T01:15:00Z", "2026-12-27T18:00:00Z"];
  const few = (picked, all = 16, league = "football/nfl") => fewPicked(league, all, picked);
  assert.deepEqual([few([]), few([sunday]), few([xmas, night]), few([xmas, sunday]), few([sunday, sunday])], [false, true, true, false, false]);
  assert.equal(few([sunday], 3), false, "a week of three: one is a start on it");
  assert.equal(few([xmas, night], 16, "hockey/nhl"), false, "no day of theirs by name");
});

const g = (id, at, o = {}) => ({ id, at, called: null, ...o });
const big = (league, games, now, over = []) => {
  const b = bigDayOf(league, games, { now: Date.parse(now), over: (x) => over.includes(x.id) });
  return b && { ...b, games: b.games.map((x) => x.id) };
};

test("from the day before, all of its games in order, till the night's over", () => {
  const week = [g("thu", "2026-12-25T01:15:00Z"), g("a", "2026-12-25T18:00:00Z"), g("c", "2026-12-26T01:15:00Z"), g("b", "2026-12-25T21:30:00Z"), g("sun", "2026-12-27T18:00:00Z")];
  const christmas = { name: "Christmas", day: "2026-12-25", games: ["a", "b", "c"] };
  assert.equal(big("football/nfl", week, "2026-12-23T17:00:00Z"), null, "two days before it's only another week");
  assert.deepEqual(big("football/nfl", week, "2026-12-24T17:00:00Z"), christmas, "the day before; Thursday night's own game isn't in it");
  assert.deepEqual(big("football/nfl", week, "2026-12-26T03:00:00Z", ["thu", "a", "b"]), christmas, "that night, with one still on");
  assert.deepEqual(big("football/nfl", week, "2026-12-26T06:00:00Z", ["thu", "a", "b"]), christmas, "one in the morning, the last one not over");
  assert.equal(big("football/nfl", week, "2026-12-26T06:00:00Z", ["thu", "a", "b", "c"]), null, "all of them over by then");
  assert.equal(big("football/nfl", week, "2026-12-26T10:00:00Z", ["thu", "a", "b"]), null, "and by five in the morning it's gone");
  assert.equal(big("hockey/nhl", week, "2026-12-24T17:00:00Z"), null);
  assert.equal(big("football/nfl", [g("off", "2026-12-25T18:00:00Z", { called: "postponed" })], "2026-12-24T17:00:00Z"), null, "called off, it isn't on");
});
