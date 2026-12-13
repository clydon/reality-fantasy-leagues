// Projected stat lines (BACKLOG 471, the user 2026-12-13: projections "translated to our scoring rubric"): Sleeper's NFL rows into
// football.ts's keys (lib/sports/projections.ts fromSleeper), matched to a season's people by name, by team where two share a name,
// a team defense by its team (matchSleeper), and scored at any game's table as a real line is. Made-up rows in Sleeper's shape. Run
// with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fromSleeper, matchSleeper } = jiti("../src/lib/sports/projections.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const { statLine } = require("../src/lib/game/sequence/stats.js");

const QB = { player_id: "1", team: "BUF", player: { first_name: "Josh", last_name: "Allen", position: "QB" }, stats: { pass_yd: 250, pass_td: 2, pass_int: 1, rush_yd: 30, rush_td: 0.5, pts_half_ppr: 24 } };
const WR = { player_id: "2", team: "NE", player: { first_name: "Stefon", last_name: "Diggs", position: "WR" }, stats: { rec: 6, rec_yd: 80, rec_td: 0.5 } };
const WR2 = { player_id: "3", team: "BUF", player: { first_name: "Stefon", last_name: "Diggs", position: "WR" }, stats: { rec: 1, rec_yd: 10 } };
const DST = { player_id: "NE", team: "NE", player: { first_name: "New England", last_name: "Patriots", position: "DEF" }, stats: { sack: 2.5, int: 1, pts_allow: 21, def_td: 0.1, def_pr_td: 0.05 } };
const EMPTY = { player_id: "4", team: "NE", player: { first_name: "Nobody", last_name: "Here", position: "RB" }, stats: {} };

test("Sleeper's keys in ours: a player's, a team defense's (several of theirs into one of ours)", () => {
  assert.deepEqual(fromSleeper(QB), { PYDS: 250, PTD: 2, INT: 1, RYDS: 30, RTD: 0.5 });
  assert.deepEqual(fromSleeper(DST), { DSTSACK: 2.5, DSTINT: 1, PA: 21, DSTTD: 0.15, DSTG: 1 });
  assert.equal(fromSleeper(EMPTY), null, "nothing projected, no line");
});

test("matched by name, by team where two share one; a team defense by its team; the unprojected left out", () => {
  const cast = [
    { id: "a", name: "Josh Allen", team: "BUF", dst: false },
    { id: "b", name: "Stefon Diggs", team: "NE", dst: false },
    { id: "c", name: "New England Patriots D/ST", team: "NE", dst: true },
    { id: "d", name: "Nobody Here", team: "NE", dst: false },
  ];
  const m = matchSleeper([QB, WR, WR2, DST, EMPTY], cast);
  assert.equal(m.get("a").PYDS, 250);
  assert.equal(m.get("b").REC, 6, "the Patriots' Diggs, not the Bills'");
  assert.equal(m.get("c").DSTSACK, 2.5);
  assert.equal(m.has("d"), false);
});

test("a projection scores at any game's table: most touchdowns counts only its touchdowns", () => {
  const nfl = sportOf("football/nfl");
  const tds = { by: "stats", points: { RTD: 1, RECTD: 1, RETTD: 1, FRTD: 1 } };
  assert.equal(statLine(tds, nfl.full(fromSleeper(QB))).points, 0.5, "the quarterback's rushing touchdown only");
  assert.equal(statLine(tds, nfl.full(fromSleeper(WR))).points, 0.5);
  const yards = { by: "stats", points: { RYDS: 1, RECYDS: 1 } };
  assert.equal(statLine(yards, nfl.full(fromSleeper(WR))).points, 80);
});
