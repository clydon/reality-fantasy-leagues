// The front page's sports, by the date (src/front2/kit/seasons.js): every day of two years, and who's first.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const esbuild = require("esbuild");
const load = (f) => {
  const m = { exports: {} };
  new Function("module", "exports", esbuild.buildSync({ entryPoints: [path.join(__dirname, "..", "src", "front2", f)], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text)(m, m.exports);
  return m.exports;
};
const { sports, lastGame } = load("kit/seasons.js");
const { SIDES } = load("kit/marks.js");
const first = (d) => sports(d)[0].league;
const days = (from, to) => Array.from({ length: (Date.parse(to) - Date.parse(from)) / 864e5 + 1 }, (_, i) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10));

test("football's last game is the second Sunday of February", () => {
  assert.deepEqual([2026, 2027, 2028, 2032].map(lastGame), ["2026-02-08", "2027-02-14", "2028-02-13", "2032-02-08"]);
});

test("who's first, all through the year", () => {
  for (const d of days("2026-08-01", "2026-10-22")) assert.equal(first(d), "nfl", d);
  for (const d of days("2026-10-23", "2026-11-03")) assert.equal(first(d), "mlb", d);
  for (const d of days("2026-11-04", "2027-02-14")) assert.equal(first(d), "nfl", d);
  for (const d of days("2027-02-15", "2027-03-31")) assert.ok(["nba", "nhl"].includes(first(d)), d);
  for (const d of days("2027-04-01", "2027-05-31")) assert.equal(first(d), "mlb", d);
  for (const d of days("2027-06-01", "2027-06-20")) assert.ok(["nba", "nhl"].includes(first(d)), d);
  for (const d of days("2027-06-21", "2027-07-31")) assert.equal(first(d), "mlb", d);
});

test("basketball and hockey take turns, a day each, over the new year too", () => {
  for (const [a, b] of [["2027-02-15", "2027-03-31"], ["2027-06-01", "2027-06-20"]]) {
    const list = days(a, b).map(first);
    list.slice(1).forEach((x, i) => assert.notEqual(x, list[i], `the day after ${days(a, b)[i]}`));
  }
});

test("every day: all four once, nothing that's away ahead of something that's on (but football in August), and the first one's playing", () => {
  for (const d of days("2026-01-01", "2027-12-31")) {
    const l = sports(d);
    assert.equal(new Set(l.map((x) => x.league)).size, 4, d);
    const rest = l.slice(1).map((x) => x.on);
    assert.ok(!rest.some((on, i) => on && rest.slice(0, i).includes(false)), d);
    assert.ok(l[0].on || (l[0].league === "nfl" && d.slice(5, 7) >= "08" && d.slice(5) < "09-08"), `${d}: ${JSON.stringify(l[0])}`);
    for (const x of l) assert.ok(x.says, d);
  }
  assert.deepEqual(sports("2026-12-23").map((x) => x.league).sort(), ["mlb", "nba", "nfl", "nhl"]);
  assert.equal(sports("2026-12-23").at(-1).says, "Back in April");
});

test("each league has a dozen sides, in letters, and never a city that has two", () => {
  const TWO = { nfl: ["NY", "NYG", "NYJ", "LA", "LAR", "LAC"], nba: ["NY", "NYK", "BKN", "LA", "LAL", "LAC"], mlb: ["NY", "NYY", "NYM", "CHI", "CHC", "CWS", "LA", "LAD", "LAA"], nhl: ["NY", "NYR", "NYI", "LA", "ANA"] };
  for (const [league, sides] of Object.entries(SIDES)) {
    assert.ok(Object.keys(sides).length >= 12, league);
    for (const k of Object.keys(sides)) assert.ok(/^[A-Z]{2,3}$/.test(k) && !TWO[league].includes(k), `${league} ${k}`);
  }
});
