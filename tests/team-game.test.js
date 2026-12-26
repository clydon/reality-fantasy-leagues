// Your team's game on its league's Schedule (src/lib/sports/team-game.ts; docs/design-round/schedule-two-shape.md): the one line, the numbers a side and what's
// under them, going in, held, on and over, for a sport with a spread and one without. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { goingIn, underWay } = jiti("../src/lib/sports/team-game.ts");

const NFL = "football/nfl";
const NE = { id: "17", short: "Patriots", abbreviation: "NE" };
const NYJ = { id: "20", short: "Jets", abbreviation: "NYJ" };
const hurt = (name, code, position = "QB") => ({ id: name, name, position, photo: null, code, status: code });
const last = (words) => words.split(" ").map((result, i) => ({ event: `e${i}`, at: null, result, score: [1, 0], home: true, opponent: null }));
const side = (t, o = {}) => ({ id: t.id, short: t.short, record: "8-6", where: { home: t.id === "20", record: "4-3" }, last: last("W L W W L"), points: { scored: 22.4, allowed: 21.9 }, hurt: [], rosterKnown: true, roster: [], sheet: null, season: null, ...o });
const m = (o = {}) => ({
  event: "1",
  line: { favorite: "20", by: 3, even: false, total: 41.5 },
  sides: [side(NE, { hurt: [hurt("Drake Maye", "O"), hurt("Trey Back", "IR", "RB"), hurt("Reggie Gilliam", "O", "FB"), hurt("Tommy DeVito", "Q")] }), side(NYJ, { points: { scored: 21.5, allowed: 23.4 } })],
  meetings: [{ event: "0", at: null, winner: "17", score: [26, 19] }],
  ...o,
});
const labels = (r) => r.stats.map((s) => s.label);

test("going in: who's favored, each side's chance, points for and against, the last five with the latest at the end, who's out, the last meeting", () => {
  const r = goingIn(NFL, [NE, NYJ], { line: "NYJ by 2.5", m: m(), held: false, yours: "17" });
  assert.equal(r.head[0], "Jets favored by 3");
  assert.deepEqual(labels(r), ["To win", "Scores", "Allows"]);
  assert.deepEqual(r.stats[1].shown, ["22.4", "21.5"]);
  assert.equal(r.stats[0].better, 1);
  assert.equal(r.stats[2].better, 0, "fewer allowed is the better");
  assert.deepEqual(r.under[0][0], { label: "Last 5", marks: ["L", "W", "W", "L", "W"] });
  // Those ruled out of this game before those gone for the season; the questionable aren't out.
  assert.deepEqual(r.under[0][1], { label: "Out", words: ["Maye, Gilliam +1", "Maye +2"] });
  assert.deepEqual(r.under[1][1].words, ["Nobody"]);
  assert.equal(r.foot[0], "Last time: Patriots won 26–19");
});

test("held: nothing that's a result, only the odds and who can play", () => {
  const r = goingIn(NFL, [NE, NYJ], { line: null, m: m(), held: true, yours: "17" });
  assert.equal(r.head[0], "Jets favored by 3");
  assert.deepEqual(labels(r), ["To win", "Projected"]);
  assert.equal(r.foot, null);
  assert.deepEqual(r.under[0].map((u) => u.label), ["Out", "Questionable"]);
  assert.deepEqual(r.under[0][1].words, ["DeVito"]);
  assert.equal(goingIn(NFL, [NE, NYJ], { line: null, m: m({ line: null }), held: true, yours: "17" }).head, null, "no odds: no word of how they've been going");
});

test("the week's own odds stand where the matchup's read has none, or isn't in; even odds; a favorite with no number", () => {
  assert.equal(goingIn(NFL, [NE, NYJ], { line: "NE by 1", m: null, held: false, yours: "17" }).head[0], "Patriots favored by 1");
  assert.equal(goingIn(NFL, [NE, NYJ], { line: "Even", m: m({ line: null }), held: false, yours: "17" }).head[0], "Even odds");
  const nhl = goingIn("hockey/nhl", [NE, NYJ], { line: null, m: m({ line: { favorite: "17", by: null, even: false, total: 6 } }), held: false, yours: "17" });
  assert.equal(nhl.head[0], "Patriots favored");
  assert.deepEqual(labels(nhl), ["Scores", "Allows", "Away/home"]);
  assert.equal(goingIn("hockey/nhl", [NE, NYJ], { line: "NYJ favored", m: m({ line: null }), held: false, yours: "17" }).head[0], "Jets favored");
  // In the hundreds, whole.
  const nba = m({ line: null, sides: [side(NE, { points: { scored: 112.9, allowed: 99.96 } }), side(NYJ)] });
  assert.deepEqual(goingIn("basketball/nba", [NE, NYJ], { line: null, m: nba, held: false, yours: "17" }).stats.slice(0, 2).map((s) => s.shown[0]), ["113", "100.0"]);
});

test("nobody favored yet: how your team's been going", () => {
  assert.equal(goingIn(NFL, [NE, NYJ], { line: null, m: m({ line: null }), held: false, yours: "20" }).head[0], "Jets won 3 of their last 5");
  assert.deepEqual(goingIn(NFL, [NE, NYJ], { line: null, m: null, held: false, yours: "17" }), { head: null, stats: [], under: [[], []], foot: null });
});

const game = (state, scores, o = {}) => ({
  id: "1",
  state,
  sides: [NE, NYJ].map((t, i) => ({ id: t.id, name: t.short, score: scores[i], winner: state === "post" ? scores[i] > scores[1 - i] : null, lines: [scores[i], 0] })),
  stats: [
    { key: "totalYards", label: "Total yards", group: "lead", shown: ["336", "265"], value: [336, 265], lower: false },
    { key: "turnovers", label: "Turnovers", group: "lead", shown: ["2", "0"], value: [2, 0], lower: true },
  ],
  leaders: [{ key: "passing", label: "Passing", sides: [{ name: "DeVito", stat: "255 yds", line: "23/36 · 2 TD" }, null] }],
  leadersOf: "game",
  live: state === "in" ? { play: null, down: "2nd & 7", ball: "17" } : null,
  ...o,
});

test("on: who's up, the box's numbers (what each took, not gave away), who has the ball; over: who won and by how many", () => {
  const on = underWay(NFL, [{ ...NE, score: 10 }, { ...NYJ, score: 14 }], { g: game("in", [17, 14]), over: false });
  assert.equal(on.head[0], "Patriots up 3", "the game's own read is the newer");
  assert.deepEqual(on.stats.map((s) => [s.label, ...s.shown, s.better]), [["Yards", "336", "265", 0], ["Takeaways", "0", "2", 1]]);
  assert.deepEqual(on.under[0], [{ label: "DeVito", words: ["255 yds, 2 TD", "255 yds"] }]);
  assert.equal(on.foot[0], "Patriots’ ball · 2nd & 7");
  const over = underWay(NFL, [{ ...NE, score: 27, winner: true }, { ...NYJ, score: 14 }], { g: game("post", [27, 14]), over: true });
  assert.equal(over.head[0], "Patriots won by 13");
  assert.equal(over.foot, null);
  assert.equal(underWay(NFL, [{ ...NE, score: 7 }, { ...NYJ, score: 7 }], { g: null, over: false }).head[0], "Tied");
});

test("a sport whose box has nothing for it: its score by quarter, inning or period, a tenth inning pushing the first out", () => {
  const q = underWay("basketball/nba", [{ ...NE, score: 60, by: [30, 20, 10] }, { ...NYJ, score: 70, by: [20, 25, 25] }], { g: null, over: false });
  assert.deepEqual(q.stats.map((s) => [s.label, ...s.shown]), [["1", "30", "20"], ["2", "20", "25"], ["3", "10", "25"]]);
  const ot = underWay("hockey/nhl", [{ ...NE, score: 3, by: [1, 1, 0, 1] }, { ...NYJ, score: 2, by: [0, 1, 1, 0] }], { g: null, over: true });
  assert.equal(ot.stats[3].label, "OT");
  const long = underWay("baseball/mlb", [{ ...NE, score: 1, by: Array(10).fill(0) }, { ...NYJ, score: 0, by: Array(10).fill(0) }], { g: null, over: false });
  assert.deepEqual([long.stats.length, long.stats[0].label, long.stats[8].label], [9, "2", "10"]);
});
