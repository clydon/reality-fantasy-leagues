/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dayOnly, dayStart, saysNoHour } = jiti("../src/lib/game/day-only.ts");
const C = jiti("../src/new/clock.ts");
const W = jiti("../src/new/show/tonight/words.ts");
const { startWords } = jiti("../src/lib/game/coming.ts");

// Harry Potter's listing (2026-12-25): eight days and no hour, each given as noon UTC.
const LISTED = ["2026-12-25T12:00:00Z", "2026-12-25T12:00:00Z", "2027-01-03T12:00:00Z", "2027-01-10T12:00:00Z"];

test("a listing that knows only the days: every start noon UTC, and no hour said for the season", () => {
  assert.equal(saysNoHour(null, LISTED), true);
  assert.equal(saysNoHour("21:00", LISTED), false, "somebody has said the hour");
  assert.equal(saysNoHour(null, [...LISTED, "2027-01-18T01:00:00Z"]), false, "one with an hour of its own");
  assert.equal(saysNoHour(null, []), false);
  assert.equal(saysNoHour(null, [null, "not a date"]), false);
});

test("the mark: a day alone is told from a real noon, and compares as the noon it was", () => {
  const day = dayStart("2027-01-03").getTime();
  assert.equal(dayOnly(day), true);
  assert.equal(dayOnly(Date.parse("2027-01-03T12:00:00Z")), false);
  assert.equal(dayOnly(Date.parse("2027-01-03T12:00:01.001Z")), false);
  assert.equal(day - Date.parse("2027-01-03T12:00:00Z"), 1);
  assert.equal(dayStart("2027-01-03T12:00:00.000Z").getTime(), day);
});

test("nothing says an hour nobody gave", () => {
  const now = new Date(2026, 11, 25, 15, 22).getTime();
  const out = dayStart("2026-12-25").getTime(), next = dayStart("2027-01-03").getTime(), soon = dayStart("2026-12-27").getTime();
  const all = [C.airTime(next), C.lockTime(next, now), C.comingTime(next, now), C.comingTime(soon, now), C.calmWhen(next, now), W.when(next, now), W.when(soon, now), W.airedWords(out, now), W.until(soon, now), startWords({ at: next, premiere: null, network: "HBO Max" }, now).line];
  for (const words of all) assert.doesNotMatch(words, /\d\s?[AP]M|\bmin\b|\bhr\b|:\d\d/, words);
  assert.equal(W.airedWords(out, now), "Out today");
  assert.equal(C.ticks(soon, new Date(2026, 11, 26, 20).getTime()), false, "nothing to count down to");
  const a = W.answerOf({ mark: 2, total: 8, complete: false, next: { n: 3, at: next, live: false }, aired: 2 }, now);
  assert.equal(a.big, "Ep 3 \u00b7 Sun Jan 3");
  assert.equal(a.after, "in 9 days");
  assert.equal(W.answerOf({ mark: 2, total: 8, complete: false, next: { n: 3, at: next, live: false }, aired: 2 }, new Date(2027, 0, 3, 6).getTime()).big, "Ep 3 today");
  // One with an hour says it, as ever.
  assert.match(W.when(new Date(2026, 11, 26, 20).getTime(), now), /8 PM$/);
});
