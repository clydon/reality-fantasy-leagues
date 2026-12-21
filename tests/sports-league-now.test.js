// Where a league's season is today, for its card in Your shows (src/lib/sports/league-now.ts; docs/PLAN-sports-couch.md A2):
// football's own weeks and their playoff names, a daily sport's Monday-to-Sunday weeks and "Playoffs", a soccer league's rounds
// (no week: they need fixtures), the days between two stages still on, and the off-season with when it's back.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { nowOf, weekAt } = jiti("../src/lib/sports/league-now.ts");

// ESPN's instants: a stage or a week runs from 08:00Z on its first day to 07:59Z after its last (the East's days).
const day = (d) => `${d}T08:00Z`;
const nfl = {
  season: 2026,
  label: "2026",
  now: 2,
  stages: [
    { stage: "regular", type: 2, name: "Regular Season", from: day("2026-09-09"), to: day("2027-01-06") },
    { stage: "post", type: 3, name: "Postseason", from: day("2027-01-06"), to: day("2027-02-10") },
  ],
  days: [],
  weeks: [
    { type: 2, label: "Week 11", detail: null, from: day("2026-11-17"), to: day("2026-11-24") },
    { type: 2, label: "Week 12", detail: null, from: day("2026-11-24"), to: day("2026-12-01") },
    { type: 3, label: "Wild Card", detail: null, from: day("2027-01-06"), to: day("2027-01-13") },
  ],
  leagueName: { name: "National Football League", short: "NFL" },
};
const nba = {
  season: 2027,
  label: "2026-27",
  now: 2,
  stages: [
    { stage: "regular", type: 2, name: "Regular Season", from: day("2026-10-20"), to: day("2027-04-12") },
    { stage: "post", type: 3, name: "Postseason", from: day("2027-04-18"), to: day("2027-06-20") },
  ],
  days: ["2026-10-20", "2026-10-21", "2026-10-27", "2026-11-03", "2026-11-17", "2026-11-22", "2027-04-20"],
  weeks: [],
  leagueName: { name: "National Basketball Association", short: "NBA" },
};

test("football says its own week, and the playoffs' name", () => {
  const n = nowOf("football/nfl", nfl, "week", "2026-11-22");
  assert.deepEqual([n.leagueName, n.on, n.stage, n.week, n.back, n.season], ["NFL", true, "regular", "Week 11", null, "2026"]);
  assert.equal(nowOf("football/nfl", nfl, "week", "2027-01-08").week, "Wild Card");
});

test("a daily sport counts Monday-to-Sunday weeks, and calls its playoffs Playoffs", () => {
  // Its days: Oct 20 (week 1), Oct 27 (2), Nov 3 (3), Nov 17 (4), Nov 22 (still 4: the week of Nov 16).
  assert.equal(nowOf("basketball/nba", nba, "week", "2026-11-22").week, "Week 4");
  assert.equal(nowOf("basketball/nba", nba, "week", "2027-04-20").week, "Playoffs");
});

test("the days between the regular season and the playoffs are still on", () => {
  const n = nowOf("basketball/nba", nba, "week", "2027-04-15");
  assert.equal(n.on, true);
  assert.equal(n.back, null);
});

test("a week's days, for a league's page to read (B1): football's as the calendar cuts it, a daily sport's Monday to Sunday", () => {
  const n = nowOf("football/nfl", nfl, "week", "2026-11-22");
  assert.deepEqual([n.from, n.to], ["2026-11-17", "2026-11-23"]);
  const b = nowOf("basketball/nba", nba, "week", "2026-11-22");
  assert.deepEqual([b.from, b.to], ["2026-11-16", "2026-11-22"]);
  const off = nowOf("basketball/nba", nba, "week", "2026-09-30");
  assert.deepEqual([off.from, off.to], [null, null]);
});

test("off-season: not on, no week, and when it's back when the calendar lists it", () => {
  const before = nowOf("basketball/nba", nba, "week", "2026-09-30");
  assert.deepEqual([before.on, before.stage, before.week, before.back], [false, null, null, "2026-10-20"]);
  const after = nowOf("basketball/nba", nba, "week", "2027-07-01");
  assert.deepEqual([after.on, after.back], [false, null]);
});

test("the preseason: off, and its own (fantasy drafts are held then: BACKLOG 469 f); before it and after the season, plain off", () => {
  const withPre = { ...nfl, stages: [{ stage: "pre", type: 1, name: "Preseason", from: day("2026-08-06"), to: day("2026-09-09") }, ...nfl.stages] };
  const aug = nowOf("football/nfl", withPre, "week", "2026-08-20");
  assert.deepEqual([aug.on, aug.pre, aug.back, aug.week], [false, true, "2026-09-09", null]);
  assert.equal(nowOf("football/nfl", withPre, "week", "2026-09-09").pre, false, "the regular season's first day is on");
  assert.equal(nowOf("football/nfl", withPre, "week", "2026-07-20").pre, false, "before the preseason");
  assert.equal(nowOf("football/nfl", nfl, "week", "2026-08-20").pre, false, "a calendar with no preseason listed");
});

test("a league cut by rounds has no week to say", () => {
  const epl = { ...nba, label: "2026-27 English Premier League", stages: [{ stage: null, type: 14308, name: "Season", from: day("2026-08-15"), to: day("2027-05-24") }], leagueName: { name: "English Premier League", short: "EPL" } };
  const n = nowOf("soccer/eng.1", epl, "round", "2026-11-22");
  assert.deepEqual([n.on, n.week, n.season], [true, null, "2026-27"]);
});

test("the Scores tab's switcher (B1 session 2): football's every week in order, a daily sport's game days of its season", () => {
  const n = nowOf("football/nfl", nfl, "week", "2026-11-22");
  assert.deepEqual(n.weeks.map((w) => w.label), ["Week 11", "Week 12", "Wild Card"]);
  assert.deepEqual([n.weeks[0].from, n.weeks[1].from], ["2026-11-17", "2026-11-24"]);
  assert.deepEqual(n.days, []);
  const b = nowOf("basketball/nba", nba, "week", "2026-11-22");
  assert.deepEqual(b.weeks, []);
  assert.deepEqual(b.days, ["2026-10-20", "2026-10-21", "2026-10-27", "2026-11-03", "2026-11-17", "2026-11-22", "2027-04-20"]);
  // Off-season too: the calendar's coming season, so a page can say when it's back without a switcher.
  assert.equal(nowOf("basketball/nba", nba, "week", "2026-09-30").days.length, 7);
});

test("a game's week is the league's, one source for every screen (lane 6 part 39: a game's name said Week 3 beside Week 12)", () => {
  const weeks = nowOf("football/nfl", nfl, "week", "2026-11-22").weeks;
  // A Sunday game in Week 12, whatever season here it's in (a team's started mid-way counted its own: "Week 3").
  assert.equal(weekAt(weeks, "2026-11-29")?.label, "Week 12");
  // Monday night closes its week; the calendar's Tuesday turnover opens the next.
  assert.equal(weekAt(weeks, "2026-11-23")?.label, "Week 11");
  assert.equal(weekAt(weeks, "2026-11-24")?.label, "Week 12");
  assert.equal(weekAt(weeks, "2027-01-10")?.label, "Wild Card");
  // Outside the calendar (another season) and a league by days: no week, so a screen says the date.
  assert.equal(weekAt(weeks, "2025-11-23"), null);
  assert.equal(weekAt(nowOf("basketball/nba", nba, "week", "2026-11-22").weeks, "2026-11-22"), null);
});
