// A sport's game changed one way at a time (src/lib/sports/game-ways.ts): whose players, what counts, a captain. Each is the game with that changed and nothing else, and one our own check
// still plays. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/lib/sports/game-ways.ts");
const { sportPageContext } = jiti("../src/lib/sports/page.ts");
const C = require("../src/lib/game/start-gallery/index.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const G = require("../src/lib/game/game-spec/index.js");
const NFL = "football/nfl";
sportPageContext(NFL, { part: { singular: "week", plural: "weeks" } });
const draft = () => SP.sportSpec(SP.sportBase("sp-game-draft"), NFL, { from: 1, to: 1 });

test("picked from both teams, or one", () => {
  const s = draft();
  const one = W.fromTeams(s, ["8"]);
  assert.deepEqual([W.onlyTeam(s), W.onlyTeam(one), W.onlyTeam(W.fromTeams(one, ["8", "16"]))], [null, "8", null]);
  assert.deepEqual(W.fromTeams(one, null), s, "both again is as it was");
  const kept = W.fromTeams({ ...s, pool: { of: "cast", where: { positions: ["offense"] } } }, ["8"]);
  assert.deepEqual(kept.pool.where, { positions: ["offense"], teams: ["8"] });
});

test("what counts: fantasy points, or one thing alone, and back", () => {
  const s = draft();
  assert.equal(W.countsStats(s, NFL), true);
  assert.equal(W.countsBy(s, NFL), "fantasy");
  const td = W.countsAs(s, NFL, "touchdowns", s.score.points);
  assert.equal(W.countsBy(td, NFL), "touchdowns");
  assert.ok(Object.values(td.score.points).every((n) => n === 1));
  const too = W.countsToo(td, NFL);
  assert.deepEqual([too.key, too.on], ["PTD", false]);
  const with2 = W.withToo(td, too.key, true);
  assert.deepEqual([W.countsBy(with2, NFL), W.countsToo(with2, NFL).on], ["touchdowns", true]);
  assert.deepEqual(W.countsAs(td, NFL, "fantasy", s.score.points), s);
  assert.equal(W.countsStats({ ...s, score: { by: "stats", categories: ["PYDS"] } }, NFL), false, "the most stats is another game");
});

test("a place nobody can score from goes with what counted for it", () => {
  const s = { ...draft(), get: { by: "draft", each: 4, order: "snake", own: "exclusive", needs: [{ of: "position", value: "RB", n: 1 }, { of: "position", value: "WR", n: 1 }, { of: "position", value: "DEF", n: 1 }] }, count: { start: 3, slots: [] } };
  const td = W.countsAs(s, NFL, "yards", s.score.points);
  assert.deepEqual([td.get.needs.map((n) => n.value), td.get.each, td.count.start], [["RB", "WR"], 3, 2], "the defense's place is gone, the bench stays");
});

test("a captain, where a team's points add up", () => {
  const s = W.withCaptain(draft(), 0);
  assert.equal(W.captainTimes(s), 0);
  assert.equal(W.captainTimes(W.withCaptain(s, 1.5)), 1.5);
  assert.deepEqual(W.withCaptain(W.withCaptain(s, 2), 0), s);
  const twist = { ...s, score: { ...s.score, captain: { times: 2, rest: true } } };
  assert.deepEqual(W.withCaptain(twist, 3).score.captain, { times: 3, rest: true }, "nobody twice in a row stays on");
  assert.equal(W.captainTimes(SP.sportSpec(SP.sportBase("sp-props"), NFL, { from: 1, to: 1 })), null);
  assert.equal(C.kindOf(s), "draft");
  assert.equal(W.captainTimes(SP.sportSpec(SP.sportBase("sp-league"), NFL, { from: 1, to: null })), null, "a lineup that locks a game at a time can't have one");
});

test("a captain: this file's rule is the engine's own (it's written out here to keep the engine off the phone)", () => {
  let n = 0;
  for (const base of SP.SPORT_BASES) {
    for (const own of ["shared", "exclusive"]) for (const count of [null, { all: true }, { best: 2 }, { start: 2 }]) for (const closes of ["start", "game"]) {
      const made = SP.sportSpec(base, NFL, { from: 1, to: 1 });
      if (!made || made.stages || made.get?.by !== "draft") continue;
      const s = { ...made, get: { ...made.get, own }, count: count ?? made.count, closes };
      assert.equal(W.captainTimes(s) !== null, G.canCaptain(s), `${base.id} ${JSON.stringify([own, count, closes])}`);
      n++;
    }
  }
  assert.ok(n > 30, `${n} games asked`);
});
