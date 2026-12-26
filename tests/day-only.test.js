/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { dayOnly, dayStart, markedStart, saysNoHour } = jiti("../src/lib/game/day-only.js");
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

// ---- everywhere a time is put into a sentence by hand ----
const H = jiti("../src/lib/hub/words.ts");
const { guideWeek } = jiti("../src/lib/game/guide.ts");
const { sayTime } = require("../src/lib/game/due-words.js");
const { remindMessage } = require("../src/lib/server/remind-moves.js");
const { windowFor } = require("../db/reminders.js");
const HOUR_SAID = /\d\s?[AP]M|:\d\d|\bminutes?\b|\bhours?\b|tonight at/;
const FRI = new Date(2026, 11, 25, 15, 22).getTime();
const day = (d) => dayStart(d).getTime();

test("a game's own start is marked the same, and stays the moment it was", () => {
  const dates = { 3: "2027-01-03T12:00:00Z", 4: "2027-01-10T12:00:00Z" };
  const at = new Date("2027-01-03T12:00:00Z");
  assert.equal(markedStart(at, { airTime: null }, dates).getTime() - at.getTime(), 1);
  assert.equal(markedStart(at, { airTime: "07:00" }, dates), at, "somebody set its hour");
  assert.equal(markedStart(at, { airTime: null, sport: true }, dates), at, "a noon kickoff is one");
  const eight = new Date("2027-01-04T01:00:00Z");
  assert.equal(markedStart(eight, { airTime: null }, dates), eight, "worked out from another's: it locks when it did");
  assert.equal(markedStart(null, { airTime: null }, dates), null);
});

test("Home", () => {
  const cases = [
    [H.when(day("2026-12-25"), FRI), "today"],
    [H.when(day("2026-12-26"), FRI), "tomorrow"],
    [H.when(day("2026-12-26"), new Date(2026, 11, 26, 6, 30).getTime()), "today"],
    [H.when(day("2026-12-30"), FRI), "Wednesday"],
    [H.when(day("2027-01-03"), FRI), "January 3"],
    [H.startsIn(day("2027-01-10"), FRI).join(" / "), "Starts in two weeks / Sunday, January 10"],
    [H.startsIn(day("2026-12-30"), FRI)[0], "Starts Wednesday"],
    [H.agoOf(day("2026-12-25"), FRI), "today"],
    [H.agoOf(day("2026-12-24"), FRI), "yesterday"],
    [H.newOut(day("2026-12-25"), FRI), "New today"],
    [H.byWords({ kind: "lineup", deadline: dayStart("2026-12-30").toISOString() }, FRI), "by Wednesday"],
    [H.shortDay(day("2026-12-30"), FRI), "Wed"],
  ];
  for (const [said, want] of cases) {
    assert.equal(said, want);
    assert.doesNotMatch(said, HOUR_SAID);
  }
});

test("Home's week: out that day, any time, and never on now", () => {
  const show = { seasonId: "s", name: "HP", artUrl: null, tie: "watches", faces: [], release: "weekly", week: [{ number: 3, airAt: dayStart("2026-12-25").toISOString(), runtimeMin: 60 }] };
  const at = Date.parse("2026-12-25T12:20:00Z");
  const card = guideWeek([show], at)[0].cards[0];
  assert.equal(card?.live, false);
  assert.equal(guideWeek([{ ...show, week: [{ number: 3, airAt: "2026-12-25T12:00:00Z", runtimeMin: 60 }] }], at)[0].cards[0].live, true, "one with an hour is");
});

test("a push's time is the screen's", () => {
  for (const d of ["2026-12-25", "2026-12-26", "2026-12-30", "2027-01-03"]) assert.equal(sayTime(day(d), FRI), C.lockTime(day(d), FRI), d);
  assert.equal(sayTime(day("2027-01-03"), FRI, "Asia/Tokyo"), "Sun, Jan 3", "the same day wherever you are");
});

test("the reminder: once, the evening before in the reader's own zone, and it says tonight", () => {
  const airs = dayStart("2027-01-03");
  const at = (iso, tz) => windowFor(airs, new Date(iso), tz)?.id ?? null;
  // Saturday the 2nd: 6 PM in New York, 5:59, 9:59 PM, 10 PM.
  assert.equal(at("2027-01-02T23:00:00Z", "America/New_York"), "24h");
  assert.equal(at("2027-01-02T22:59:00Z", "America/New_York"), null);
  assert.equal(at("2027-01-03T02:59:00Z", "America/New_York"), "24h");
  assert.equal(at("2027-01-03T03:00:00Z", "America/New_York"), null);
  // Then it isn't evening in Los Angeles yet, and it's been and gone in London.
  assert.equal(at("2027-01-02T23:00:00Z", "America/Los_Angeles"), null);
  assert.equal(at("2027-01-03T02:30:00Z", "America/Los_Angeles"), "24h");
  assert.equal(at("2027-01-02T23:00:00Z", "Europe/London"), null);
  // Nothing in the last two hours before a moment nobody knows, and nobody's zone we can't read is left out.
  assert.equal(at("2027-01-03T11:45:00Z", "America/New_York"), null);
  assert.equal(at("2027-01-02T23:00:00Z", "Not/AZone"), "24h");
  assert.equal(windowFor(new Date("2027-01-03T01:00:00Z"), new Date("2027-01-02T23:30:00Z")).id, "2h", "one with an hour, as ever");
  const move = [{ leagueId: "L", leagueName: "Couch Cup", text: "Set your lineup", kind: "lineup", episode: 3 }];
  const say = (now) => remindMessage(move, { id: "s", label: "Harry Potter", tz: "America/New_York" }, { number: 3, airAt: airs.toISOString() }, null, new Date(now));
  const eve = say("2027-01-02T23:00:00Z");
  assert.equal(eve.title, "Set your lineup tonight");
  assert.equal(eve.body, "Harry Potter · Couch Cup · Ep 3 is out tomorrow");
  assert.equal(say("2026-12-30T23:00:00Z").title, "Set your lineup by Sun");
  for (const m of [eve, say("2027-01-03T08:00:00Z"), say("2026-12-28T12:00:00Z")]) assert.doesNotMatch(`${m.title} ${m.body}`, HOUR_SAID);
});

// ---- a game played live closes at midnight, as that day begins ----
const Air = require("../src/lib/game/air-schedule.js");
const { shutBy } = C;
const HP = { premiereDate: "2026-12-25", airTime: null, airTz: "America/New_York" };
const HP_DATES = { 1: "2026-12-25T12:00:00Z", 2: "2026-12-25T12:00:00Z", 3: "2027-01-03T12:00:00Z" };

test("the lock: midnight in the show's zone as its day begins; one not dated yet, or with an hour, as before", () => {
  assert.equal(Air.dayLock(HP, 3, HP_DATES).toISOString(), "2027-01-03T05:00:00.000Z");
  assert.equal(Air.dayLock({ ...HP, airTz: "Europe/London" }, 3, HP_DATES).toISOString(), "2027-01-03T00:00:00.000Z");
  assert.equal(Air.dayLock({ ...HP, airTz: null }, 3, HP_DATES).toISOString(), "2027-01-03T05:00:00.000Z");
  assert.equal(Air.dayLock(HP, 4, HP_DATES), null, "the listing hasn't dated it");
  assert.equal(Air.episodeAirTime(HP, 4, HP_DATES).toISOString(), "2027-01-11T01:00:00.000Z", "which keeps its 8 PM");
  assert.equal(Air.dayLock({ ...HP, airTime: "21:00" }, 3, HP_DATES), null);
  assert.equal(Air.dayLock({ ...HP, sport: true }, 3, HP_DATES), null);
  // Across the clocks going forward (March 14, 2027) it's still midnight on the clock.
  assert.equal(Air.dayLock(HP, 3, { 3: "2027-03-15T12:00:00Z" }).toISOString(), "2027-03-15T04:00:00.000Z");
});

test("midnight is the night it ends, in every sentence", () => {
  const lock = new Date(2027, 0, 3).getTime();
  const at = (...d) => new Date(...d).getTime();
  assert.equal(C.lockTime(lock, at(2027, 0, 2, 13)), "midnight tonight");
  assert.equal(C.lockTime(lock, at(2026, 11, 31, 9)), "Saturday, midnight");
  assert.equal(C.lockTime(lock, at(2026, 11, 20, 9)), "Sat, Jan 2, midnight");
  assert.equal(C.airTime(lock), "Sat midnight");
  assert.equal(C.calm(lock, at(2026, 11, 31, 9)), "in 2 days");
  assert.equal(H.byWords({ kind: "lineup", deadline: new Date(lock).toISOString() }, at(2027, 0, 2, 13)), "by midnight tonight");
  assert.equal(H.byWords({ kind: "lineup", deadline: new Date(lock).toISOString() }, at(2027, 0, 1, 13)), "by midnight tomorrow");
  assert.equal(H.byWords({ kind: "lineup", deadline: new Date(lock).toISOString() }, at(2026, 11, 29, 13)), "by Saturday, midnight");
  assert.equal(shutBy(new Date(lock).toISOString()), "midnight");
  assert.equal(shutBy(new Date(2027, 0, 2, 20).toISOString()), "airtime");
  const ny = Date.parse("2027-01-03T05:00:00Z");
  for (const [now, tz, said] of [["2027-01-02T23:00:00Z", "America/New_York", "midnight tonight"], ["2027-01-02T23:00:00Z", "America/Los_Angeles", "9 PM tonight"], ["2026-12-30T23:00:00Z", "America/New_York", "Saturday, midnight"], ["2026-12-20T23:00:00Z", "America/New_York", "Sat, Jan 2, midnight"]])
    assert.equal(sayTime(ny, Date.parse(now), tz), said);
});

test("the reminder says the lock, and when it's out", () => {
  const move = [{ leagueId: "L", leagueName: "Couch Cup", text: "Set your lineup", kind: "lineup", episode: 3 }];
  const next = { number: 3, airAt: "2027-01-03T05:00:00.000Z", out: dayStart("2027-01-03").toISOString() };
  const say = (now, tz, moves = move) => remindMessage(moves, { id: "s", label: "Harry Potter", tz: "America/New_York" }, next, null, new Date(now), undefined, tz);
  assert.equal(say("2027-01-02T23:00:00Z").title, "Set your lineup by midnight tonight");
  assert.equal(say("2027-01-02T23:00:00Z").body, "Harry Potter · Couch Cup · Ep 3 is out tomorrow");
  assert.equal(say("2027-01-03T02:30:00Z", "America/Los_Angeles").title, "Set your lineup by 9 PM tonight");
  assert.equal(say("2026-12-30T23:00:00Z").title, "Set your lineup by Saturday, midnight");
  assert.equal(say("2027-01-02T23:00:00Z", null, [{ ...move[0], ownPace: true }]).title, "Set your lineup before you watch");
});
