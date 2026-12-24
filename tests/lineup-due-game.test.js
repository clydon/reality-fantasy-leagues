// Which of a player's games a lineup is about, in a week his team plays several (src/lib/game/game-view.ts dueGame): the NBA's rows said the first listed,
// so somebody free to move said "Started". Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dueGame } = jiti("../src/lib/game/game-view.ts");

const day = (d) => ({ at: `2026-12-${d}T20:00:00-05:00`, until: `2026-12-${d + 1}T00:00:00-05:00` });
const starts = { fri: day(25), mon: day(21), wed: day(23) };
const at = (s) => Date.parse(s);

test("today's once it's begun, till its day's over; else the next to come; else his last", () => {
  const week = ["fri", "wed", "mon"];
  assert.equal(dueGame(week, starts, at("2026-12-21T12:00:00-05:00")), "mon", "before any: the first to come, whatever the list's order");
  assert.equal(dueGame(week, starts, at("2026-12-22T12:00:00-05:00")), "wed", "a day off: the next");
  assert.equal(dueGame(week, starts, at("2026-12-23T19:00:00-05:00")), "wed", "that evening, still to come");
  assert.equal(dueGame(week, starts, at("2026-12-23T23:50:00-05:00")), "wed", "that night: his game's day isn't over");
  assert.equal(dueGame(week, starts, at("2026-12-24T00:00:01-05:00")), "fri", "past midnight: the next");
  assert.equal(dueGame(week, starts, at("2026-12-27T12:00:00-05:00")), "fri", "all played: his last");
  assert.equal(dueGame(["gone"], starts, at("2026-12-21T12:00:00-05:00")), null);
});

test("two in a day: the one on, not the one over", () => {
  const two = { a: { at: "2026-07-04T13:00:00-04:00", until: "2026-07-05T00:00:00-04:00" }, b: { at: "2026-07-04T19:00:00-04:00", until: "2026-07-05T00:00:00-04:00" } };
  assert.equal(dueGame(["b", "a"], two, at("2026-07-04T15:00:00-04:00")), "a");
  assert.equal(dueGame(["b", "a"], two, at("2026-07-04T20:00:00-04:00")), "b");
});
