// A late joiner who hasn't played yet (GhostLogic.yetToPlay; BACKLOG 558, the show join's Undo): someone who joined live from the next
// episode has no episode with results until it's in, so leaving takes their seat whole (backstage-members.ts freeSeat), as it does
// for someone still catching up. Once their first episode has results they've played, and leaving keeps their seat in the standings.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");

const { GhostLogic } = S;
const CTX = { moments: [], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }] };

/** A survival pool of ten castaways and two seats, Episodes 1 to 6 made, Episode 1's results in (C5 went home). */
function pool() {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "pickem");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "survival-pool" }, { ctx: CTX }), []);
  for (let k = 1; k <= 6; k++) S.ensureEpisodeNumber(s, k, false);
  results(s, 1, 5);
  return s;
}
const results = (s, k, out) => S.addElimination(s, s.episodes.find((e) => e.number === k).id, s.castaways[out].id, "Voted Out");
const joiner = (s, start) => {
  const p = S.addPlayer(s, `cy${start}`);
  assert.ok(p.lateJoin, "a late joiner: the game is underway");
  assert.equal(GhostLogic.begin(s, p.id, start, []), null);
  return p.id;
};

test("joined live from the next episode: yet to play until that episode has results", () => {
  const s = pool();
  assert.equal(S.SpoilerLogic.latestWithResults(s), 1);
  const cy = joiner(s, 2);
  assert.equal(GhostLogic.isCatchingUp(s, cy), false, "live, not catching up");
  assert.equal(GhostLogic.yetToPlay(s, cy), true, "Episode 2 has no results yet");
  results(s, 2, 6);
  assert.equal(GhostLogic.yetToPlay(s, cy), false, "Episode 2's results are in: they've played");
});

test("someone who was there from the start, or who caught up from Episode 1, isn't yet to play", () => {
  const s = pool();
  assert.equal(GhostLogic.yetToPlay(s, "ann"), false, "no late join");
  const back = joiner(s, 1);
  assert.equal(GhostLogic.yetToPlay(s, back), false, "Episode 1 has results (a catch-up's own first episode)");
});
