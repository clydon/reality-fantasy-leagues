/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// My moves by when they're due and the show each is on (src/new/hub/due.ts), and what "a show you play on" is (action-items.js playsOn): a game that can
// still move for you, not over and not one you're out of. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { movesByDue, showOfMove } = jiti("../src/new/hub/due.ts");
const { playsOn } = require("../src/lib/game/action-items.js");
const S = require("../src/lib/game/state-logic.js");

const move = (id, o = {}) => ({ kind: "lineup", text: id, leagueId: id, leagueName: id, deadline: null, ...o });
const order = (...moves) => movesByDue(moves).map((m) => m.leagueId);

test("the soonest deadline first, one with none after them all", () => {
  assert.deepEqual(order(move("none"), move("thu", { deadline: "2026-12-24T01:00:00Z" }), move("wed", { deadline: "2026-12-23T01:00:00Z" })), ["wed", "thu", "none"]);
});

test("somebody's waiting on it now: before any deadline, however soon", () => {
  const soon = move("soon", { deadline: "2026-12-21T17:01:00Z" });
  for (const kind of ["draftStart", "draftTurn", "blindDraft"]) assert.deepEqual(order(soon, move("draft", { kind })), ["draft", "soon"], kind);
});

test("level, they stay as they came, and what was asked isn't touched", () => {
  const moves = [move("b", { deadline: "2026-12-23T01:00:00Z" }), move("a", { deadline: "2026-12-23T01:00:00Z" })];
  assert.deepEqual(movesByDue(moves).map((m) => m.leagueId), ["b", "a"]);
  assert.deepEqual(moves.map((m) => m.leagueId), ["b", "a"]);
});

test("the show a move is for: the one with its game on it, or none of mine", () => {
  const home = { shows: [{ seasonId: "traitors", games: [] }, { seasonId: "survivor", games: [{ leagueId: "l1" }, { leagueId: "l2" }] }] };
  assert.equal(showOfMove(home, move("l2")).seasonId, "survivor");
  assert.equal(showOfMove(home, move("l9")), undefined);
});

test("playsOn: not once they're out of it, read at their own mark", () => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 6; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "survival-pool", score: { by: "survive", means: "staysIn", points: 1, lives: 1 } }, {}), []);
  for (let n = 1; n <= 3; n++) S.ensureEpisodeNumber(s, n, false);
  S.setPickEmPick(s, s.episodes[0].id, "ann", s.castaways[0].id);
  S.setPickEmPick(s, s.episodes[0].id, "bo", s.castaways[1].id);
  assert.equal(playsOn(s, "ann"), true);
  S.addElimination(s, s.episodes[0].id, s.castaways[0].id, "Voted Out");
  assert.equal(playsOn(s, "bo", 1), true);
  assert.equal(playsOn(s, "ann", 1), false);
  assert.equal(playsOn(s, null), false);
});
