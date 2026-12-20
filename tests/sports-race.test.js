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
