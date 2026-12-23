// Daylight saving: every schedule edge a clock change touches, so a lineup lock, a reminder or final results never move an
// hour (src/lib/game/air-schedule.js, db/episode-research.js nextEpisodeFrom, src/lib/game/final-results.js). Survivor 51's
// Episode 7 (Wed 2026-11-04, after the clocks went back on Sunday 11-01) was filed by research as "20:00-04:00", Eastern
// daylight time, so it read 7 PM EST and would have locked lineups an hour early: exactInZone reads such a slip as the
// announced time in the season's zone. Add a case here for any new place that turns a season's time into an instant.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const Air = require("../src/lib/game/air-schedule.js");
const Research = require("../db/episode-research.js");
const Final = require("../src/lib/game/final-results.js");
const { nextMorning } = require("../src/lib/next-morning.js");

const iso = (d) => (d ? d.toISOString() : d);
const NY = "America/New_York";

test("a season's time in its zone, on both sides of each clock change", () => {
  // 2026: clocks go back Sun Nov 1; 2027: forward Sun Mar 14.
  assert.equal(iso(Air.zonedToUtc("2026-10-28", "20:00", NY)), "2026-10-29T00:00:00.000Z", "8 PM EDT");
  assert.equal(iso(Air.zonedToUtc("2026-11-04", "20:00", NY)), "2026-11-05T01:00:00.000Z", "8 PM EST");
  assert.equal(iso(Air.zonedToUtc("2027-03-10", "20:00", NY)), "2027-03-11T01:00:00.000Z", "8 PM EST");
  assert.equal(iso(Air.zonedToUtc("2027-03-17", "20:00", NY)), "2027-03-18T00:00:00.000Z", "8 PM EDT");
  // The change's own night: an evening show is past it either way.
  assert.equal(iso(Air.zonedToUtc("2026-11-01", "20:00", NY)), "2026-11-02T01:00:00.000Z");
  assert.equal(iso(Air.zonedToUtc("2027-03-14", "20:00", NY)), "2027-03-15T00:00:00.000Z");
  // The repeated hour (1:30 AM twice) and the skipped one (2:30 AM never): some real instant, within the hour.
  const twice = Air.zonedToUtc("2026-11-01", "01:30", NY).getTime();
  assert.ok([Date.parse("2026-11-01T05:30:00Z"), Date.parse("2026-11-01T06:30:00Z")].includes(twice));
  const never = Air.zonedToUtc("2027-03-14", "02:30", NY).getTime();
  assert.ok(Math.abs(never - Date.parse("2027-03-14T07:00:00Z")) <= 3600 * 1000);
  // Elsewhere: London goes back a week earlier, Sydney's summer is ours' winter, Tokyo never changes.
  assert.equal(iso(Air.zonedToUtc("2026-10-24", "21:00", "Europe/London")), "2026-10-24T20:00:00.000Z", "BST");
  assert.equal(iso(Air.zonedToUtc("2026-10-31", "21:00", "Europe/London")), "2026-10-31T21:00:00.000Z", "GMT");
  assert.equal(iso(Air.zonedToUtc("2026-10-03", "19:30", "Australia/Sydney")), "2026-10-03T09:30:00.000Z", "AEST");
  assert.equal(iso(Air.zonedToUtc("2026-10-10", "19:30", "Australia/Sydney")), "2026-10-10T08:30:00.000Z", "AEDT");
  assert.equal(iso(Air.zonedToUtc("2026-11-04", "21:00", "Asia/Tokyo")), "2026-11-04T12:00:00.000Z");
});

test("a weekly season keeps its time on the clock across each change", () => {
  const fall = { premiereDate: "2026-09-23", airTime: "20:00", airTz: NY };
  assert.equal(iso(Air.episodeAirTime(fall, 6, {})), "2026-10-29T00:00:00.000Z", "Episode 6, Oct 28: 8 PM EDT");
  assert.equal(iso(Air.episodeAirTime(fall, 7, {})), "2026-11-05T01:00:00.000Z", "Episode 7, Nov 4: 8 PM EST");
  const spring = { premiereDate: "2027-02-24", airTime: "20:00", airTz: NY };
  assert.equal(iso(Air.episodeAirTime(spring, 3, {})), "2027-03-11T01:00:00.000Z", "Mar 10: 8 PM EST");
  assert.equal(iso(Air.episodeAirTime(spring, 4, {})), "2027-03-18T00:00:00.000Z", "Mar 17: 8 PM EDT");
  // Weekly on from an exact start before the change: by its date on the clock, not 7 days of hours.
  const dates = { 6: "2026-10-29T00:00:00Z" };
  assert.equal(iso(Air.episodeAirTime(fall, 7, dates)), "2026-11-05T01:00:00.000Z");
  // A nightly season through the change's own weekend.
  const nightly = { premiereDate: "2026-10-30", airTime: "23:35", airTz: NY, release: "nightly" };
  assert.equal(iso(Air.episodeAirTime(nightly, 1, {})), "2026-10-31T03:35:00.000Z", "Fri: 11:35 PM EDT");
  assert.equal(iso(Air.episodeAirTime(nightly, 4, {})), "2026-11-03T04:35:00.000Z", "Mon: 11:35 PM EST");
});

test("an exact start written with the offset from before the change is the announced time in the season's zone", () => {
  // Survivor 51's Episode 7 as research filed it: 8 PM, with October's daylight-time offset.
  assert.equal(iso(Air.exactInZone("2026-11-04T20:00:00-04:00", NY)), "2026-11-05T01:00:00.000Z", "8 PM EST, not 7");
  assert.equal(iso(Air.exactInZone("2027-03-17T20:00:00-05:00", NY)), "2027-03-18T00:00:00.000Z", "spring: 8 PM EDT, not 9");
  // Written right: as it is, a special at another time included.
  assert.equal(iso(Air.exactInZone("2026-11-04T20:00:00-05:00", NY)), "2026-11-05T01:00:00.000Z");
  assert.equal(iso(Air.exactInZone("2026-11-04T19:00:00-05:00", NY)), "2026-11-05T00:00:00.000Z", "a 7 PM special stays at 7");
  assert.equal(iso(Air.exactInZone("2026-10-28T20:00:00-04:00", NY)), "2026-10-29T00:00:00.000Z", "before the change");
  assert.equal(iso(Air.exactInZone("2026-11-05T01:00:00Z", NY)), "2026-11-05T01:00:00.000Z", "UTC is no zone's slip here");
  // Announced in another zone: taken as it is (5 PM Pacific is 8 PM Eastern).
  assert.equal(iso(Air.exactInZone("2026-11-04T17:00:00-08:00", NY)), "2026-11-05T01:00:00.000Z");
  // Other zones: London's winter offset in summer, Sydney's both ways, Tokyo's never wrong.
  assert.equal(iso(Air.exactInZone("2026-07-01T21:00:00+00:00", "Europe/London")), "2026-07-01T20:00:00.000Z", "9 PM BST");
  assert.equal(iso(Air.exactInZone("2026-10-10T19:30:00+10:00", "Australia/Sydney")), "2026-10-10T08:30:00.000Z", "7:30 PM AEDT");
  assert.equal(iso(Air.exactInZone("2026-11-04T21:00:00+09:00", "Asia/Tokyo")), "2026-11-04T12:00:00.000Z");
  // No zone, or not an exact start: as exactAirTime has it.
  assert.equal(iso(Air.exactInZone("2026-11-04T20:00:00-04:00", null)), "2026-11-05T00:00:00.000Z");
  assert.equal(Air.exactInZone("2026-11-04T20:00", NY), null);
  assert.equal(Air.exactInZone(null, NY), null);
});

test("research's next episode, announced before the change for a night after it", () => {
  const now = new Date("2026-10-29T03:00:00Z"); // the night Episode 6 aired
  const clean = (airsAt) => iso(Research.nextEpisodeFrom({ airsAt }, { tz: NY, airTime: "20:00", now }).airAt);
  assert.equal(clean("2026-11-04T20:00:00-04:00"), "2026-11-05T01:00:00.000Z", "the slip: 8 PM EST");
  assert.equal(clean("2026-11-04T20:00:00-05:00"), "2026-11-05T01:00:00.000Z", "written right");
  assert.equal(clean("2026-11-04T20:00"), "2026-11-05T01:00:00.000Z", "no offset: the season's zone");
  assert.equal(clean("2026-11-04"), "2026-11-05T01:00:00.000Z", "a date: the usual start");
});

test("final results at noon the day after, on the clock, across the change", () => {
  assert.equal(iso(Final.finalResultsAt("2026-10-29T00:00:00Z", NY)), "2026-10-29T16:00:00.000Z", "Oct 29, 12 PM EDT");
  assert.equal(iso(Final.finalResultsAt("2026-11-01T00:00:00Z", NY)), "2026-11-01T17:00:00.000Z", "Sat Oct 31's: Sun 12 PM EST");
  assert.equal(iso(Final.finalResultsAt("2026-11-05T01:00:00Z", NY)), "2026-11-05T17:00:00.000Z", "Nov 5, 12 PM EST");
  assert.equal(iso(Final.finalResultsAt("2027-03-14T01:00:00Z", NY)), "2027-03-14T16:00:00.000Z", "Sat Mar 13's: Sun 12 PM EDT");
});

test("a sport's daily and weekly lineup locks group games by the Eastern day and week, a slate's by its episode, across the change", () => {
  const path = require("path");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { locksOf } = jiti("../src/lib/sports/locks.ts");
  // Sat Oct 31, 10:30 PM EDT is Nov 1 02:30 UTC: still Saturday's, so it locks with Saturday's 7 PM EDT game, not Sunday's.
  const starts = [
    { episode: 1, at: "2026-10-31T23:00:00Z" }, // Sat 7 PM EDT
    { episode: 2, at: "2026-11-01T02:30:00Z" }, // Sat 10:30 PM EDT
    { episode: 3, at: "2026-11-01T18:00:00Z" }, // Sun 1 PM EST
    { episode: 4, at: "2026-11-03T01:15:00Z" }, // Mon 8:15 PM EST: still the week from Tue Oct 27
    { episode: 5, at: "2026-11-04T00:30:00Z" }, // Tue 7:30 PM EST: the next week
  ];
  const daily = locksOf(starts, "daily");
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => daily.get(n)), ["2026-10-31T23:00:00.000Z", "2026-10-31T23:00:00.000Z", "2026-11-01T18:00:00.000Z", "2026-11-03T01:15:00.000Z", "2026-11-04T00:30:00.000Z"]);
  const weekly = locksOf(starts, "weekly");
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => weekly.get(n)), [...Array(4).fill("2026-10-31T23:00:00.000Z"), "2026-11-04T00:30:00.000Z"]);
  // L8 part 3: a league's slate whose Monday-to-Sunday week starts on Monday Nov 2 (8:15 PM EST, Nov 3 in UTC) locks at that game,
  // its own first, where the Tuesday-to-Monday calendar puts it in the week from Tue Oct 27, before the change.
  const slate = [
    { episode: 1, at: "2026-10-31T23:00:00Z" }, // Sat 7 PM EDT
    { episode: 1, at: "2026-11-01T18:00:00Z" }, // Sun 1 PM EST
    { episode: 2, at: "2026-11-03T01:15:00Z" }, // Mon 8:15 PM EST
    { episode: 2, at: "2026-11-04T00:30:00Z" }, // Tue 7:30 PM EST
  ];
  const own = locksOf(slate, "weekly", { slate: true });
  assert.deepEqual([own.get(1), own.get(2)], ["2026-10-31T23:00:00.000Z", "2026-11-03T01:15:00.000Z"]);
  assert.equal(locksOf(slate, "daily", { slate: true }).get(2), "2026-11-03T01:15:00.000Z");
});

test("a lineup locking at each game's start holds each holding to the end of its game's Eastern day, across the change", () => {
  const path = require("path");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { gameLocksOf } = jiti("../src/lib/sports/locks.ts");
  const games = [
    { episode: 1, eventId: "sat", at: "2026-11-01T02:30:00Z", teams: ["Hawks"] }, // Sat 10:30 PM EDT: Saturday's, to midnight EDT
    { episode: 1, eventId: "sun", at: "2026-11-01T18:00:00Z", teams: ["hawks", "Bulls"] }, // Sun 1 PM EST: to midnight EST
    { episode: 1, eventId: "spring", at: "2026-03-08T18:00:00Z", teams: ["Bulls"] }, // Sun Mar 8 2 PM EDT, the change's day
    { episode: 2, eventId: "tbd", at: null, teams: ["Hawks"] },
  ];
  const locks = gameLocksOf(games, new Map([["h1", "Hawks"], ["b1", "Bulls"]]));
  const one = locks.get(1);
  assert.deepEqual(one.gameStarts.sat, { at: "2026-11-01T02:30:00.000Z", until: "2026-11-01T04:00:00.000Z" });
  assert.deepEqual(one.gameStarts.sun, { at: "2026-11-01T18:00:00.000Z", until: "2026-11-02T05:00:00.000Z" });
  assert.equal(one.gameStarts.spring.until, "2026-03-09T04:00:00.000Z");
  assert.deepEqual(one.holdingGames, { h1: ["sat", "sun"], b1: ["sun", "spring"] }, "by the team's name, ignoring case");
  assert.equal(locks.has(2), false, "a game with no start has none");
});

test("G3 part 2: a team's \"tonight\" and \"tomorrow\" are days in the East, a calendar day apart across each clock change", () => {
  const path = require("path");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const T = jiti("../src/lib/sports/team-page.ts");
  const day = (at, words) => T.readMatchupAsk({ kind: "day", day: words }, [], Date.parse(at)).day;
  // 00:30 EDT on the day the clocks go back (Sun 2026-11-01): 24 hours on is still Nov 1 in the East; tomorrow is Nov 2.
  assert.equal(day("2026-11-01T04:30:00Z", "tonight"), "2026-11-01");
  assert.equal(day("2026-11-01T04:30:00Z", "tomorrow"), "2026-11-02");
  // 11:30 PM EST the night before the clocks go forward (Sat 2027-03-13): tomorrow is Sunday.
  assert.equal(day("2027-03-14T04:30:00Z", "tonight"), "2027-03-13");
  assert.equal(day("2027-03-14T04:30:00Z", "tomorrow"), "2027-03-14");
  // A 7 PM tip in New York is the next day in UTC's terms, and still tonight.
  assert.equal(day("2026-11-07T23:30:00Z", "tonight"), "2026-11-07");
});

test("the spoiler shield's hold window starts at the East's midnight on both sides of a clock change (src/lib/sports/hold.ts)", () => {
  const path = require("path");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { eastMidnight } = jiti("../src/lib/sports/hold.ts");
  assert.equal(new Date(eastMidnight("2026-10-28")).toISOString(), "2026-10-28T04:00:00.000Z", "midnight EDT");
  assert.equal(new Date(eastMidnight("2026-11-04")).toISOString(), "2026-11-04T05:00:00.000Z", "midnight EST");
  assert.equal(new Date(eastMidnight("2027-03-14")).toISOString(), "2027-03-14T05:00:00.000Z", "the spring change's own day: midnight EST");
  assert.equal(new Date(eastMidnight("2027-03-15")).toISOString(), "2027-03-15T04:00:00.000Z", "midnight EDT after it");
});

// BACKLOG 500: a season's air times are worked out on every read and every game's settle. Each one made new Intl formatters (two an
// episode, one more for every dated episode before an undated one: hundreds a season, 200 to 1,073 ms of a settle on production), so a
// zone's formatters are made once and each answer kept by zone and instant. Kept answers are the same answers, a clock change's too.
test("a season's air times, worked out again, make no new formatter and say the same, across a clock change", () => {
  // A weekly season over 2026's fall back (Nov 1), its dates from a wiki that has some (a week off) and research's exact starts.
  const season = { premiereDate: "2026-09-23", airTime: "20:00", airTz: NY };
  const dates = { 3: "October 7, 2026", 5: "2026-10-21T20:00:00-04:00", 9: "November 25, 2026", 10: "2026-12-02T20:00:00-05:00" };
  const all = () => Array.from({ length: 14 }, (_, i) => iso(Air.episodeAirTime(season, i + 1, dates)));
  const first = all();
  const Real = Intl.DateTimeFormat;
  let made = 0;
  Intl.DateTimeFormat = function (...a) {
    made++;
    return new Real(...a);
  };
  try {
    assert.deepEqual(all(), first, "the same air times");
  } finally {
    Intl.DateTimeFormat = Real;
  }
  assert.equal(made, 0, "no formatter made the second time");
  assert.equal(first[5], "2026-10-29T00:00:00.000Z", "Episode 6, before the clocks go back: 8 PM EDT");
  assert.equal(first[6], "2026-11-05T01:00:00.000Z", "Episode 7, after: 8 PM EST");
});

test("the morning after a game, on someone's own clock (lane 6 part 65): 9 AM, whatever the clocks did overnight", () => {
  const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
  const { morningAfter } = jiti("../src/lib/sports/morning-after.ts");
  const at = (t, tz) => new Date(morningAfter(Date.parse(t), tz)).toISOString();
  assert.equal(at("2026-12-23T03:30:00Z", NY), "2026-12-23T14:00:00.000Z", "over at 10:30 PM: the next day's");
  assert.equal(at("2026-12-23T07:00:00Z", NY), "2026-12-23T14:00:00.000Z", "over at 2 AM: that same morning's");
  assert.equal(at("2026-12-20T17:30:00Z", NY), "2026-12-21T14:00:00.000Z", "a London game over at half past noon: tomorrow's");
  assert.equal(at("2026-11-01T03:30:00Z", NY), "2026-11-01T14:00:00.000Z", "Oct 31, 11:30 PM EDT: 9 AM EST");
  assert.equal(at("2027-03-14T04:30:00Z", NY), "2027-03-14T13:00:00.000Z", "Mar 13, 11:30 PM EST: 9 AM EDT");
  assert.equal(at("2026-12-23T03:30:00Z", "America/Los_Angeles"), "2026-12-23T17:00:00.000Z");
  assert.equal(at("2026-12-23T03:30:00Z", null), "2026-12-23T14:00:00.000Z", "a phone that's never said: Eastern");
});

test("everything off until morning ends at 8 AM where they are, across a clock change", () => {
  const until = (now, tz) => nextMorning(tz, Date.parse(now));
  assert.equal(until("2026-12-23T01:30:00Z", NY), "2026-12-23T13:00:00.000Z", "8:30 PM: 8 AM tomorrow, EST");
  assert.equal(until("2026-12-23T06:30:00Z", NY), "2026-12-23T13:00:00.000Z", "1:30 AM: 8 AM the same day");
  assert.equal(until("2026-12-23T11:30:00Z", NY), "2026-12-24T13:00:00.000Z", "6:30 AM: not in an hour and a half, tomorrow");
  assert.equal(until("2026-11-01T01:00:00Z", NY), "2026-11-01T13:00:00.000Z", "Sat 9 PM EDT, the clocks go back: 8 AM EST");
  assert.equal(until("2027-03-14T02:00:00Z", NY), "2027-03-14T12:00:00.000Z", "Sat 9 PM EST, the clocks go forward: 8 AM EDT");
  assert.equal(until("2026-12-23T11:00:00Z", "Australia/Sydney"), "2026-12-23T21:00:00.000Z", "Sydney, 10 PM: 8 AM AEDT");
  assert.equal(until("2026-12-23T01:30:00Z", null), "2026-12-23T13:00:00.000Z", "no zone kept yet: Eastern");
});
