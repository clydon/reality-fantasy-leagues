// The season graph's numbers (src/lib/sports/race.ts; lane 6 part 2): a running total a step from only what the viewer has seen,
// the leader, and end labels set apart without crossing. Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickemRace, seasonRace, seasonRaceOf, leadersOf, spreadLabels } = jiti("../src/lib/sports/race.ts");

const people = [
  { id: "a", name: "You", you: true, picks: { g1: "x", g2: "y", g3: "x" } },
  { id: "j", name: "Jordan", you: false, picks: { g1: "x", g2: "x", g3: "x" } },
];

test("a Pick'em counts only the finals seen, in the order given; a void scores nobody", () => {
  const games = [
    { id: "g1", sides: ["x", "y"], result: "x" },
    { id: "g2", sides: ["x", "y"], result: null }, // live or hidden: not a step
    { id: "g3", sides: ["x", "y"], result: "void" },
  ];
  const r = pickemRace(people, games, (id) => id.toUpperCase());
  assert.deepEqual(r.steps, ["G1", "G3"]);
  assert.deepEqual(r.lines.map((l) => l.totals), [[0, 1, 1], [0, 1, 1]]);
  assert.deepEqual([...leadersOf(r)].sort(), ["a", "j"]);
});

test("nobody leads before anyone scores", () => {
  const r = pickemRace(people, [{ id: "g1", sides: ["x", "y"], result: "y" }], String);
  assert.equal(leadersOf(r).size, 0);
});

test("a season by its weeks starts at 0 and holds a short row's last total", () => {
  const r = seasonRace([{ id: "a", name: "You", you: true }, { id: "b", name: "Bo", you: false }], { a: [10, 25, 31], b: [12, 20] }, (w) => `Wk ${w}`);
  assert.deepEqual(r.steps, ["Wk 1", "Wk 2", "Wk 3"]);
  assert.deepEqual(r.lines[1].totals, [0, 12, 20, 20]);
  assert.deepEqual([...leadersOf(r)], ["a"]);
});

test("labels: apart by the gap, the order kept, inside the room, near their lines", () => {
  const ys = spreadLabels([50, 50, 51, 120], 22, 10, 130);
  const sorted = [...ys].slice(0, 3);
  for (let k = 1; k < 3; k++) assert.ok(sorted[k] - sorted[k - 1] >= 22 - 1e-9);
  assert.ok(ys[3] - ys[2] >= 22 - 1e-9);
  assert.ok(ys.every((y) => y >= 10 && y <= 130));
  // The level cluster sits around 50, not all pushed below it.
  assert.ok(ys[0] < 50);
  // Near the floor: pushed back up, still apart.
  const low = spreadLabels([128, 129, 130], 22, 0, 130);
  assert.deepEqual(low.map(Math.round), [86, 108, 130]);
  // Room for everyone left alone.
  assert.deepEqual(spreadLabels([10, 60, 110], 22, 0, 130), [10, 60, 110]);
});

test("a season's race: head to head runs wins (a tie a half), else points; two weeks seen at least", () => {
  const table = [{ playerId: "p1", userId: "u1", name: "Alex Smith" }, { playerId: "p2", userId: null, name: "Riley Jones" }];
  const sq = (episode, r, total) => ({ episode, points: null, total, ...(r ? { result: { r } } : {}) });
  const h = seasonRaceOf({ episodes: [1, 2, 3], rows: { p1: [sq(1, "W"), sq(2, "T"), sq(3, "L")], p2: [sq(1, "L"), sq(2, "T"), sq(3, "W")] }, table, you: "p1" });
  assert.equal(h.h2h, true);
  assert.deepEqual(h.race.lines.map((l) => [l.id, l.name, l.totals]), [["u1", "You", [0, 1, 1.5, 1.5]], ["p2", "Riley", [0, 0, 0.5, 1.5]]]);
  assert.equal(h.top, 3);
  const pts = seasonRaceOf({ episodes: [1, 2], rows: { p1: [sq(1, null, 90), sq(2, null, 200)], p2: [sq(1, null, 110)] }, table, you: "p1" });
  assert.deepEqual(pts.race.lines[1].totals, [0, 110, 110]);
  assert.deepEqual(pts.labels, ["Wk 1", "Wk 2"]);
  assert.equal(seasonRaceOf({ episodes: [1], rows: {}, table, you: "p1" }), null);
});

// Lane 6 part 46 (the main session): a season's graph plots what decides its winner. A categories season ranked by categories runs
// categories won (a tie a half, as its record counts), so the line on top is the leader; ranked by its record it keeps wins; roto
// plots roto points; and only a season ranked by its record has the Wins | Points switch.
test("a season's race measure: categories won where categories decide it, wins by record, roto points", () => {
  const { raceMeasure, raceWords } = jiti("../src/lib/sports/race.ts");
  const table = [{ playerId: "ann", userId: "u1", name: "Ann Lee" }, { playerId: "bo", userId: "u2", name: "Bo Diaz" }];
  // Week 1 Ann beats Bo 5-4; week 2 Ann beats Bo 5-3-1. Bo takes the median weeks big: by categories Bo leads, by wins Ann does.
  const c = (won) => ({ stat: "PTS", a: 1, b: 1, won });
  const cats = (a) => [...Array(9)].map((_, i) => c(i < a ? "a" : "b"));
  const v = {
    by: "categories",
    stats: ["PTS"],
    better: {},
    rates: [],
    weeks: [
      { episode: 1, a: "ann", b: "bo", median: false, round: null, cats: cats(5) },
      { episode: 2, a: "ann", b: "bo", median: false, round: null, cats: [...cats(5).slice(0, 8), c(null)] },
      { episode: 3, a: "bo", b: null, median: true, round: null, cats: cats(9) },
      { episode: 3, a: "ann", b: null, median: true, round: null, cats: cats(0) },
    ],
  };
  const sq = (episode, r) => ({ episode, points: null, total: null, result: { r } });
  const rows = { ann: [sq(1, "W"), sq(2, "W"), sq(3, "L")], bo: [sq(1, "L"), sq(2, "L"), sq(3, "W")] };
  const r = seasonRaceOf({ episodes: [1, 2, 3], rows, table, you: "ann", cats: v });
  assert.equal(r.measure, "categories");
  assert.deepEqual(r.race.lines.map((l) => [l.name, l.totals]), [["You", [0, 5, 10.5, 10.5]], ["Bo", [0, 4, 7.5, 16.5]]]);
  assert.equal(r.top, undefined, "no wins ceiling");
  // Ranked by its record: wins, as before.
  assert.equal(seasonRaceOf({ episodes: [1, 2, 3], rows, table, you: "ann", cats: { ...v, by: "matchups" } }).measure, "wins");
  assert.equal(raceMeasure({ h2h: false, by: "roto" }), "roto");
  assert.equal(raceMeasure({ h2h: true, points: true }), "points");
  assert.equal(raceMeasure({ h2h: false }), "points");
  assert.deepEqual(raceWords("categories", "week", false), { caption: "Categories won, week by week", unit: "Categories won" });
  assert.deepEqual(raceWords("roto", "week", false), { caption: "Roto points, week by week", unit: "Roto points" });
  assert.deepEqual(raceWords("points", "week", true), { caption: "Your points, week by week", unit: "Points" });
});

// Lane 6 part 50: a season won by weeks won (the gallery's Weekly high score, a show's Weeks Won) plots weeks won, one rule for sports
// and shows (the main session): each week a seat's side won is a step up, and the y top is the weeks played.
test("a season won by weeks won runs weeks won, its words in the step's word", () => {
  const { raceWords, raceMeasure } = jiti("../src/lib/sports/race.ts");
  const table = [{ playerId: "p1", userId: "u1", name: "Ann" }, { playerId: "p2", userId: "u2", name: "Bo" }];
  const sq = (episode, points, total, won) => ({ episode, points, total, won });
  const rows = { p1: [sq(1, 149.8, 149.8, true), sq(2, 179.2, 329, true), sq(3, 148.9, 477.9, false)], p2: [sq(1, 122.5, 122.5, false), sq(2, 119.2, 241.7, false), sq(3, 152.3, 394, true)] };
  const r = seasonRaceOf({ episodes: [1, 2, 3], rows, table, you: "p2" });
  assert.equal(r.measure, "weeks");
  assert.deepEqual(r.race.lines.map((l) => [l.name, l.totals]), [["Ann", [0, 1, 2, 2]], ["You", [0, 0, 0, 1]]]);
  assert.equal(r.top, 3);
  // A game not won by weeks (its squares carry no `won`): points, as before.
  const plain = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.map(({ won, ...x }) => x)]));
  assert.equal(seasonRaceOf({ episodes: [1, 2, 3], rows: plain, table, you: "p2" }).measure, "points");
  assert.deepEqual(raceWords("weeks", "episode", false).unit, "Episodes won", "a show's word");
  assert.equal(raceMeasure({ h2h: false, weeks: true }), "weeks");
  assert.deepEqual(raceWords("weeks", "week", false), { caption: "Weeks won, week by week", unit: "Weeks won" });
});
