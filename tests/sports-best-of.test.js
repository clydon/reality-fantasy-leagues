// A team's best players (src/lib/sports/leaders.ts bestOf), for the team's page: the best at each of the sport's first kinds of number, each player once,
// then the next best at the first. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { bestOf, kindOf, ownWords, seasonBar } = jiti("../src/lib/sports/leaders.ts");
const { sortRows } = jiti("../src/lib/stats/table.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");

const col = (id) => ({ id, short: id, label: id, of: { [id]: 1 }, better: "higher", digits: 0 });
const chip = (key, id) => ({ key, label: key, cols: [col(id)] });
const row = (id, sub, stats) => ({ id, name: id, short: id, photo: null, tag: null, sub, team: "1", games: 10, stats });

test("a sport of three kinds: one at each, in its order", () => {
  const chips = [chip("receiving", "REC"), chip("passing", "PASS"), chip("rushing", "RUSH")];
  const by = [{ key: "QB", label: "Quarterbacks", is: ["QB"], chip: "passing" }, { key: "RB", label: "Running backs", is: ["RB"], chip: "rushing" }, { key: "WR", label: "Receivers", is: ["WR"], chip: "receiving" }, { key: "TE", label: "Tight ends", is: ["TE"], chip: "receiving" }];
  const rows = [row("qb", "QB", { PASS: 300, RUSH: 80 }), row("rb", "RB", { RUSH: 70, REC: 20 }), row("wr", "WR", { REC: 90 }), row("te", "TE", { REC: 60 })];
  // (A quarterback who runs the most is still their passer: each once.)
  assert.deepEqual(bestOf(by, chips, rows).map((x) => [x.row.id, x.chip.key, x.value]), [["qb", "passing", 300], ["rb", "rushing", 70], ["wr", "receiving", 90]]);
  // His own number in words, whatever list he's in; nobody's said to have none.
  const saying = by.map((b) => ({ ...b, say: "yards a game" }));
  assert.equal(ownWords(saying, chips, rows[1]), "70 yards a game");
  assert.equal(ownWords(saying, chips, row("ls", "LS", {})), null);
  assert.equal(ownWords(saying, chips, { ...rows[1], games: 0 }), null);
  assert.equal(kindOf(by, "te").key, "TE");
  assert.equal(kindOf(by, "LS"), null);
});

test("the first kind is whoever leads it; the others their own position's, each once", () => {
  const chips = [chip("scoring", "PTS"), chip("rebounds", "REB")];
  const by = [{ key: "G", label: "Guards", is: ["G"], chip: "scoring" }, { key: "F", label: "Forwards", is: ["F"], chip: "scoring" }, { key: "C", label: "Centers", is: ["C"], chip: "rebounds" }];
  // A center who's their second best scorer is one of the two, not their rebounder beside a worse scorer.
  const rows = [row("jam", "G", { PTS: 26, REB: 4 }), row("nik", "C", { PTS: 24, REB: 13 }), row("rui", "F", { PTS: 14, REB: 6 }), row("big", "C", { PTS: 5, REB: 7 })];
  assert.deepEqual(bestOf(by, chips, rows).map((x) => [x.row.id, x.chip.key]), [["jam", "scoring"], ["nik", "scoring"], ["big", "rebounds"]]);
  // Nobody else to rebound: the place goes back to the scorers.
  assert.deepEqual(bestOf(by, chips, rows.slice(0, 3)).map((x) => x.row.id), ["jam", "nik", "rui"]);
});

test("a sport of two kinds: the next best at the first fills the list; nobody with a nought", () => {
  const chips = [chip("scoring", "PTS"), chip("goalies", "SV")];
  const by = [{ key: "F", label: "Forwards", is: ["C", "LW", "RW"], chip: "scoring" }, { key: "D", label: "Defensemen", is: ["D"], chip: "scoring" }, { key: "G", label: "Goalies", is: ["G"], chip: "goalies" }];
  const rows = [row("a", "C", { PTS: 40 }), row("b", "D", { PTS: 30 }), row("g", "G", { SV: 9 }), row("z", "LW", { PTS: 0 })];
  assert.deepEqual(bestOf(by, chips, rows).map((x) => x.row.id), ["a", "b", "g"]);
  assert.deepEqual(bestOf(by, chips, [rows[2], rows[3]]).map((x) => x.row.id), ["g"]);
  assert.deepEqual(bestOf(by, chips, []), []);
});

test("who leads a season has enough of it, by the league's own bar; early on, or in a list with none, the list's own few", () => {
  const lead = (league, key, rows) => {
    const { chips } = sportOf(league).leaders;
    const c = seasonBar(chips, rows).find((x) => x.key === key);
    return sortRows(rows, c, c.cols[0]).filter((x) => x.rank !== null).map((x) => x.row.id);
  };
  const man = (id, sub, games, stats) => ({ ...row(id, sub, { ...stats, GP: games }), games });
  // 26 hits in 71 at-bats is .366 and leads nobody: 3.1 trips to the plate a game does.
  const bats = [man("callup", "3B", 20, { AB: 71, H: 26, BB: 4 }), man("regular", "SS", 160, { AB: 600, H: 190, BB: 60 }), man("other", "1B", 162, { AB: 560, H: 160, BB: 80 })];
  assert.deepEqual(lead("baseball/mlb", "hitting", bats), ["regular", "other"]);
  // In April, with ten games played, the list's own few (50 at-bats) is still asked.
  const april = [man("hot", "3B", 10, { AB: 40, H: 20, BB: 4 }), man("well", "SS", 10, { AB: 52, H: 18, BB: 3 })];
  assert.deepEqual(lead("baseball/mlb", "hitting", april), ["well"]);
  // Two starts of a season aren't a quarterback's: 14 throws a game.
  const throws = [man("spare", "QB", 3, { PATT: 90, PYDS: 960 }), man("starter", "QB", 14, { PATT: 480, PYDS: 3700 })];
  assert.deepEqual(lead("football/nfl", "passing", throws), ["starter"]);
  // Seven of the NBA's games in ten.
  const nba = [man("hurt", "G", 8, { PTS: 280 }), man("plays", "G", 30, { PTS: 850 })];
  assert.deepEqual(lead("basketball/nba", "scoring", nba), ["plays"]);
  // A count has no bar: home runs are home runs.
  assert.equal(seasonBar(sportOf("baseball/mlb").leaders.chips, bats).find((c) => c.key === "power").bar, undefined);
});
