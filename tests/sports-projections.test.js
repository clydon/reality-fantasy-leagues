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

test("a ruled-out player's projection doesn't stand, on his row nor in a side's total (lane 6 part 58)", () => {
  const { sitsOut } = jiti("../src/lib/server/sports/projections.ts");
  const at = (code, statLines) => sitsOut({ castInjuries: code ? { hunt: { code } } : {}, episodes: [{ number: 12, ...(statLines ? { statLines } : {}) }] }, 12, "hunt");
  for (const code of ["O", "IR", "PUP", "SUSP", "IL10"]) assert.equal(at(code), true, code);
  for (const code of ["Q", "D", "DTD", null]) assert.equal(at(code), false, `${code} still counts`);
  // Ruled out and the week played without him: still out of it. Hurt in the game (he has a line): what he was projected stays.
  assert.equal(at("O", { allen: { PYDS: 250 } }), true);
  assert.equal(at("O", { hunt: { RYDS: 12 } }), false);
});

test("a projection scores at any game's table: most touchdowns counts only its touchdowns", () => {
  const nfl = sportOf("football/nfl");
  const tds = { by: "stats", points: { RTD: 1, RECTD: 1, RETTD: 1, FRTD: 1 } };
  assert.equal(statLine(tds, nfl.full(fromSleeper(QB))).points, 0.5, "the quarterback's rushing touchdown only");
  assert.equal(statLine(tds, nfl.full(fromSleeper(WR))).points, 0.5);
  const yards = { by: "stats", points: { RYDS: 1, RECYDS: 1 } };
  assert.equal(statLine(yards, nfl.full(fromSleeper(WR))).points, 80);
});

test("each side's players' projected yards, and a leader's by side and surname (BACKLOG 551)", () => {
  const { playersOf, projectedYards } = jiti("../src/lib/sports/projections.ts");
  const row = (id, first, last, team, pos, stats) => ({ player_id: id, team, stats, player: { first_name: first, last_name: last, position: pos, team } });
  const rows = [
    row("1", "Dak", "Prescott", "DAL", "QB", { pass_yd: 264.6, rush_yd: 12.2 }),
    row("2", "Jaxson", "Dart", "NYG", "QB", { pass_yd: 221.4, rush_yd: 30.1 }),
    row("3", "Marvin", "Harrison Jr.", "ARI", "WR", { rec_yd: 70 }),
    row("4", "Terry", "McLaurin", "WAS", "WR", { rec_yd: 61.5 }),
    row("DAL", null, null, "DAL", "DEF", { sack: 2 }),
  ];
  const players = playersOf(rows, [
    { id: "6", abbreviation: "DAL" },
    { id: "28", abbreviation: "WSH" },
  ]);
  // A defense never; another team's player never; ESPN's WSH is Sleeper's WAS.
  assert.deepEqual(players.map((p) => p.name), ["Dak Prescott", "Terry McLaurin"]);
  assert.equal(projectedYards(players, "6", "Prescott", "PYDS"), 265);
  assert.equal(projectedYards(players, "28", "McLaurin", "RECYDS"), 62);
  assert.equal(projectedYards(players, "6", "Prescott", "RECYDS"), null);
  assert.equal(projectedYards(players, "28", "Prescott", "PYDS"), null);
  assert.equal(projectedYards(players, "6", "Prescott", "TD"), null);
  // As projected, never rounded before a screen says it (who's most, and how close two are: ask-people.ts); no roster read, no id.
  assert.deepEqual([players[0].PYDS, players[0].id], [264.6, null]);
});
