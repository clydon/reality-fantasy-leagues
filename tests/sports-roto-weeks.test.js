// Roto week by week (lane 6 part 61): each seat's roto points as they stood after each week (RotoLogic.byEpisode, what the season's
// graph and the end slide plot; it drew flat lines), and a seat's place in each category for the reveal's slide (rotoPlaces; it drew
// eighteen faces, each "0"). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const Cats = require("../src/lib/game/sequence/categories.js");
const { rotoPlaces } = jiti("../src/lib/sports/categories-view.ts");
const { seasonRaceOf } = jiti("../src/lib/sports/race.ts");

// A rate counts only its own group's lines (AVG the batters', ERA the pitchers'): the sport's own definitions' shape.
const { sportOf } = jiti("../src/lib/sports/index.ts");
const defs = sportOf("baseball/mlb").categoryDefs();
const CATS = ["R", "HR", "AVG", "ERA", "PK"].filter((k) => defs[k]);
const bat = (o) => ({ AB: 4, H: 1, R: 0, HR: 0, ...o });
const arm = (o) => ({ OUTS: 18, ER: 2, PK: 5, ...o });

test("lines added up say what the lines say, a rate from its own group's alone", () => {
  const lines = [bat({ H: 2, HR: 1 }), bat({ H: 0, R: 1 }), arm({ ER: 0 }), arm({ PK: 9 }), bat({ H: 3, R: 2 })];
  const whole = Cats.categoryTotals(lines, CATS, defs);
  assert.ok(CATS.length >= 4, CATS.join());
  assert.deepEqual(Cats.categoryTotals(Cats.addedLines(lines, defs), CATS, defs), whole);
  // Added up a week at a time, the same: nothing lost by adding to what's added.
  const weekly = lines.reduce((had, l) => Cats.addedLines([...had, l], defs), []);
  assert.deepEqual(Cats.categoryTotals(weekly, CATS, defs), whole);
  assert.ok(weekly.length <= 2);
});

test("the season's graph plots roto points as they stood, rising and falling", () => {
  const table = [{ playerId: "a", userId: "ua", name: "Ann" }, { playerId: "b", userId: "ub", name: "Bo" }];
  const flat = [1, 2, 3].map((episode) => ({ episode, points: 0, total: 12 }));
  const cats = { by: "roto", stats: ["R"], better: {}, rates: [], rotoBy: [{ episode: 1, totals: { a: 9, b: 6 } }, { episode: 2, totals: { a: 7, b: 8 } }, { episode: 3, totals: { a: 8.5, b: 6.5 } }] };
  const r = seasonRaceOf({ episodes: [1, 2, 3], rows: { a: flat, b: flat }, table, you: "a", cats });
  assert.equal(r.measure, "roto");
  assert.deepEqual(r.race.lines.map((l) => l.totals).map((x) => x.slice(-3)), [[9, 7, 8.5], [6, 8, 6.5]]);
});

test("your place in each category, and the week before's", () => {
  const v = (rows) => ({ by: "roto", stats: ["R", "HR"], better: {}, rates: [], roto: rows.map(([playerId, R, HR]) => ({ playerId, total: R + HR, points: { R, HR }, values: {} })) });
  const was = v([["a", 1, 3], ["b", 2, 2], ["c", 3, 1]]);
  const now = v([["a", 3, 2.5], ["b", 1, 2.5], ["c", 2, 1]]);
  assert.deepEqual(rotoPlaces(now, was, "a"), [{ stat: "R", place: 1, was: 3, of: 3 }, { stat: "HR", place: 1, was: 1, of: 3 }]);
  assert.deepEqual(rotoPlaces(now, null, "c").map((x) => [x.place, x.was]), [[2, null], [3, null]]);
  assert.deepEqual(rotoPlaces(now, was, "nobody"), []);
});
