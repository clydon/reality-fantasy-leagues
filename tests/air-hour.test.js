// A listing's episode with a day and no hour (docs/BACKLOG.md 1097): how it's kept (src/lib/game/listed-days.ts, listing.ts episodesOf), when it's out, for whom, and through the clocks changing
// (src/lib/server/schedule.ts over src/lib/game/day-only.js), and what our bot's asked about its hour (formats/air-hour.js). Pure: made-up listings, no network, no bot. What's kept in the database and
// what every page says of it: scripts/dev-test/check-air-hour.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const L = jiti("../src/lib/game/listing.ts");
const { placeListed } = jiti("../src/lib/game/listed-days.ts");
const S = jiti("../src/lib/server/schedule.ts");
const { foldFor } = jiti("../src/lib/game/chat-fold.ts");
const { dayStart } = require("../src/lib/game/day-only.js");
const { airHourPrompt, readAirHour } = require("../src/lib/game/formats/air-hour.js");
const Research = require("../db/episode-research.js");

const iso = (t) => (t === null ? null : new Date(t).toISOString());
const ep = (number, airdate, airtime = "", airstamp = `${airdate}T12:00:00+00:00`) => ({ id: number, season: 1, number, type: "regular", airdate, airtime, airstamp, runtime: 60 });
const WEEKLY = [ep(1, "2026-12-25"), ep(2, "2026-12-25"), ep(3, "2027-01-03"), ep(4, "2027-01-10")];

test("a listing read: a day with no hour is that day, its evening; one with an hour, and a sport's, as they say", () => {
  assert.deepEqual(L.episodesOf(WEEKLY).map((e) => [e.number, e.day, e.airAt]), [
    [1, "2026-12-25", "2026-12-26T02:00:00.001Z"], [2, "2026-12-25", "2026-12-26T02:00:00.001Z"], [3, "2027-01-03", "2027-01-04T02:00:00.001Z"], [4, "2027-01-10", "2027-01-11T02:00:00.001Z"],
  ]);
  const said = [ep(1, "2027-01-03", "20:00", "2027-01-04T01:00:00+00:00"), ep(2, "2027-01-10", "07:00", "2027-01-10T12:00:00+00:00")];
  assert.deepEqual(L.episodesOf(said).map((e) => [e.day, e.airAt]), [[null, "2027-01-04T01:00:00.000Z"], [null, "2027-01-10T12:00:00.000Z"]], "7 in the morning, said, is 7 in the morning");
  assert.deepEqual(L.episodesOf(WEEKLY, true).map((e) => [e.day, e.airAt]).at(-1), [null, "2027-01-10T12:00:00.000Z"], "a sport's");
  // All of it on one day: out that morning, as it was.
  const drop = [1, 2, 3].map((n) => ep(n, "2027-01-08"));
  assert.deepEqual(L.episodesOf(drop).map((e) => [e.day, e.airAt])[0], ["2027-01-08", "2027-01-08T12:00:00.001Z"]);
});

test("kept: as it is while its day's the same, moved when that moves, and never off the moment it had once its day's begun", () => {
  const [, , three] = L.episodesOf(WEEKLY);
  const before = Date.parse("2026-12-30T12:00:00Z"), after = Date.parse("2027-01-03T14:00:00Z");
  const fresh = placeListed(null, three, before);
  assert.deepEqual({ ...fresh, at: iso(fresh.at) }, { at: "2027-01-04T02:00:00.000Z", noHour: true, day: "2027-01-03", moved: false });
  const found = { at: Date.parse("2027-01-04T01:00:00Z"), noHour: false, day: "2027-01-03" };
  assert.deepEqual(placeListed(found, three, before), { ...found, moved: false }, "the hour we've found stays");
  const other = placeListed({ ...found, day: "2027-01-02" }, three, before);
  assert.deepEqual([iso(other.at), other.noHour, other.moved], ["2027-01-04T02:00:00.000Z", true, true]);
  // One from before it was kept so: a bare noon. Still to come it goes to its evening; its day begun, it stays.
  const noon = { at: Date.parse("2027-01-03T12:00:00Z"), noHour: false, day: null };
  assert.deepEqual([iso(placeListed(noon, three, before).at), placeListed(noon, three, before).moved], ["2027-01-04T02:00:00.000Z", false]);
  assert.deepEqual([iso(placeListed(noon, three, after).at), placeListed(noon, three, after).noHour], ["2027-01-03T12:00:00.000Z", true]);
  // The listing gives an hour at last: that's what it is.
  const [say] = L.episodesOf([ep(3, "2027-01-03", "20:00", "2027-01-04T01:00:00+00:00")]);
  assert.deepEqual(placeListed({ at: fresh.at, noHour: true, day: "2027-01-03" }, say, before), { at: Date.parse("2027-01-04T01:00:00Z"), noHour: false, day: null, moved: false });
});

const season = (day, over = {}) => ({ release: "weekly", dropAt: null, airTz: "America/New_York", episodeCount: 8, episodes: [
  { number: 2, airAt: "2026-06-01T01:00:00.000Z", said: true, runtimeMin: 60, title: "Two", note: null },
  { number: 3, airAt: dayStart(day).toISOString(), locksAt: "x", said: true, runtimeMin: 60, title: "Three", note: null, ...over },
] });

test("out at nine that evening, winter and summer, and on the nights the clocks change; sayable from its midnight", () => {
  // [the day, its midnight in New York, 9 PM there]: an ordinary winter's day, a summer's, and Sunday, March 14 and Sunday, November 7, 2027, when the clocks go forward and back.
  for (const [day, midnight, nine] of [
    ["2027-01-03", "2027-01-03T05:00:00Z", "2027-01-04T02:00:00Z"],
    ["2027-06-06", "2027-06-06T04:00:00Z", "2027-06-07T01:00:00Z"],
    ["2027-03-14", "2027-03-14T05:00:00Z", "2027-03-15T01:00:00Z"],
    ["2027-11-07", "2027-11-07T04:00:00Z", "2027-11-08T02:00:00Z"],
  ]) {
    const s = season(day), min = 60_000;
    const at = (t, off) => new Date(Date.parse(t) + off);
    const says = (now, seen = 2) => { const mine = S.outFor(s, seen, now); return [S.latestAired(mine, now), S.latestEnded(mine, now), S.latestBegun(mine, now), S.upNext(mine, now)?.number ?? null]; };
    assert.deepEqual(says(at(midnight, -min)), [2, 2, 2, 3], `${day}, the night before`);
    for (const h of [6, 8, 20]) assert.deepEqual(says(at(midnight, h * 60 * min)), [2, 2, 3, 3], `${day}, ${h} hours in: nobody's told it's out, and somebody may say so`);
    assert.deepEqual(says(at(nine, -min)), [2, 2, 3, 3], `${day}, 8:59 PM`);
    assert.deepEqual(says(at(nine, min)), [3, 3, 3, null], `${day}, 9:01 PM`);
    // For somebody who's seen it: out as its day began, and what's next is the one after.
    assert.deepEqual(says(at(midnight, 8 * 60 * min), 3), [3, 3, 3, null], `${day}, seen at 8 in the morning`);
    assert.deepEqual(says(at(midnight, -min), 3), [2, 2, 2, 3], `${day}: nobody's seen it the night before`);
  }
});

test("one with an hour is out at that, and nothing about it is anybody's to say sooner", () => {
  const s = season("2027-01-03", { airAt: "2027-01-04T01:00:00.000Z", locksAt: undefined });
  const says = (t, seen = 2) => { const now = new Date(t), mine = S.outFor(s, seen, now); return [S.latestAired(mine, now), S.latestBegun(mine, now)]; };
  assert.deepEqual(says("2027-01-04T00:59:00Z"), [2, 2]);
  assert.deepEqual(says("2027-01-04T00:59:00Z", 3), [2, 2]);
  assert.deepEqual(says("2027-01-04T01:00:00Z"), [3, 3]);
  assert.equal(S.outFor(s, 3, new Date("2027-01-03T14:00:00Z")), s, "the same schedule, not a copy");
});

test("what's said about it is kept from whoever hasn't seen it from its midnight, not from nine", () => {
  const at = (t) => foldFor(season("2027-01-03").episodes, 2, Date.parse(t));
  assert.equal(at("2027-01-03T04:59:00Z"), null);
  assert.deepEqual(at("2027-01-03T13:00:00Z"), { episode: 3, latest: 3, from: "2027-01-03T05:00:00.002Z", mark: 2 });
  assert.equal(at("2027-01-03T13:00:00Z").from, at("2027-01-05T13:00:00Z").from, "and from the same moment after");
});

test("research that gives the next one's day alone, on a season nobody knows the hour of, says no hour either", () => {
  const now = new Date("2026-12-28T12:00:00Z");
  const at = (airsAt, o = {}) => iso(Research.nextEpisodeFrom({ airsAt }, { now, ...o }).airAt);
  assert.equal(at("2027-01-03"), "2027-01-04T02:00:00.001Z");
  assert.equal(at("2027-01-03", { airTime: "20:00" }), "2027-01-04T01:00:00.000Z");
  assert.equal(at("2027-01-03T20:00:00-05:00"), "2027-01-04T01:00:00.000Z");
});

const GOOD = { date: "2027-01-03", time: "20:00", every: true, page: "https://press.example.com/schedule", says: "New episodes debut Sundays at 8:00 p.m. ET/PT" };
const read = (over) => readAirHour(`Here it is:\n${JSON.stringify({ ...GOOD, ...over })}`, "2027-01-03");

test("the question: the next one's own hour, its page, and whether the rest are the same; never a guess from habit", () => {
  const q = airHourPrompt({ show: "ZT Harbor", season: "season 1", where: "ZTV Max, 2026", episode: 3, day: "2027-01-03" });
  assert.match(q, /Episode 3 of ZT Harbor season 1 \(ZTV Max, 2026\) come out, in US Eastern time\?/);
  assert.match(q, /Sunday, January 3, 2027/);
  assert.match(q, /earlier ones may have come out at another hour/);
  assert.match(q, /time is null: that's a good answer/);
  assert.ok(q.length < 1700, `${q.length} letters`);
});

test("an answer: only a time with a page and the words on it that say one", () => {
  assert.deepEqual(read({}), { time: "20:00", shift: 0, every: true, page: GOOD.page, says: GOOD.says });
  assert.equal(read({ date: "2027-01-02", time: "21:00", says: "drops Saturday at 9pm ET" }).shift, -1, "the evening before the day the listing has");
  assert.equal(read({ every: "yes" }).every, false, "only yes is yes");
  for (const [over, why] of [
    [{ time: null }, /no page gives a time/], [{ time: "8 PM" }, /isn't a time/], [{ page: "" }, /no page/], [{ page: "HBO Max" }, /no page/], [{ page: "javascript:alert(1)" }, /no page/],
    [{ says: "" }, /no time in them/], [{ says: "New episodes every Sunday" }, /no time in them/], [{ date: "2027-01-04" }, /isn't the day asked about/], [{ date: "" }, /isn't the day/],
  ]) assert.match(read(over).why ?? "", why, JSON.stringify(over));
  assert.throws(() => readAirHour("I couldn't find it.", "2027-01-03"));
});
