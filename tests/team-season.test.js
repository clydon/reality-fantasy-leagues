// A lineup game's season castaway by castaway for one seat (src/lib/game/team-season.ts, lane 7 part 7 (2)): Final's "Your team"
// reads it once a game is over: points while started, the bench's, the most named reason, and who else held them (said only when
// it's unusual). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { teamSeasonOf, othersWords, predictionsOf } = jiti("../src/lib/game/team-season.ts");

// Each label's points split evenly over its episode's labels (the view sums each label's items).
const wk = (episode, started, bench = [], predictions = 0) => ({ episode, total: 0, predictions, started: started.map(([id, points, why = []]) => ({ id, points, why, whyPts: why.map(() => points / why.length) })), bench: bench.map(([id, points]) => ({ id, points })) });

const rows = [
  {
    playerId: "you",
    weeks: [
      wk(1, [["ori", 4, ["Immunity win"]], ["mike", 1, ["Journey"]]], [["jelly", 3]]),
      wk(2, [["ori", 3, ["Immunity win", "Journey"]], ["jelly", -3, ["Voted out"]]], [["mike", 0]]),
      wk(3, [["ori", 0], ["mike", 2, ["Immunity win"]]], [["kim", 1]], 12),
    ],
  },
  { playerId: "jordan", weeks: [wk(1, [["ori", 4]], [["kim", 0]])] },
  { playerId: "sam", weeks: [wk(1, [["mike", 1]], [["ori", 4]])] },
];

test("points while started, the bench's apart, most points for you first, never started last", () => {
  const t = teamSeasonOf(rows, "you");
  assert.deepEqual(t.map((x) => x.id), ["ori", "mike", "jelly", "kim"]);
  const ori = t[0];
  assert.equal(ori.points, 7);
  assert.equal(ori.starts, 3);
  assert.equal(ori.held, 3);
  assert.deepEqual(ori.why, { label: "Immunity win", times: 2 });
  // The reason that scored most, not the one named most: Mike's Journey (1) and Immunity win (2) once each.
  assert.deepEqual(t.find((x) => x.id === "mike").why, { label: "Immunity win", times: 1 });
  // A castaway down on the season is named by what cost most.
  assert.deepEqual(t.find((x) => x.id === "jelly").why, { label: "Voted out", times: 1 });
  const jelly = t.find((x) => x.id === "jelly");
  assert.equal(jelly.points, -3);
  assert.equal(jelly.bench, 3);
  assert.equal(jelly.starts, 1);
  const kim = t.find((x) => x.id === "kim");
  assert.equal(kim.starts, 0);
  assert.equal(kim.bench, 1);
  assert.equal(kim.why, null);
});

test("who else held them: started or benched", () => {
  const t = teamSeasonOf(rows, "you");
  assert.deepEqual(t.find((x) => x.id === "ori").others, ["jordan", "sam"]);
  assert.deepEqual(t.find((x) => x.id === "jelly").others, []);
  assert.deepEqual(t.find((x) => x.id === "kim").others, ["jordan"]);
});

test("a seat with no scored episode has no team season", () => {
  assert.deepEqual(teamSeasonOf([{ playerId: "you", weeks: [] }], "you"), []);
  assert.deepEqual(teamSeasonOf(rows, "casey"), []);
});

test("others said only when unusual", () => {
  const name = (id) => ({ jordan: "Jordan", sam: "Sam", riley: "Riley" })[id];
  assert.equal(othersWords([], 4, name), "only yours");
  assert.equal(othersWords([], 1, name), null);
  assert.equal(othersWords(["jordan"], 4, name), "also Jordan's");
  assert.equal(othersWords(["jordan", "sam"], 4, name), "also Jordan's and Sam's");
  assert.equal(othersWords(["jordan", "sam", "riley"], 4, name), null);
  assert.equal(othersWords(["jordan"], 2, name), null);
});

test("your predictions, apart, so the section adds up to your total", () => {
  assert.equal(predictionsOf(rows, "you"), 12);
  assert.equal(predictionsOf(rows, "jordan"), 0);
  const t = teamSeasonOf(rows, "you");
  // Every point the lineup earned is a row's: started points plus predictions is the season's lineup total.
  const lineup = rows[0].weeks.reduce((a, w) => a + w.started.reduce((b, s) => b + s.points, 0), 0);
  assert.equal(t.reduce((a, x) => a + x.points, 0), lineup);
});
