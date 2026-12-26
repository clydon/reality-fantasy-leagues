// A pick tapped before it closed with no signal and sent late (src/lib/server/late-pick.ts; the user, 2026-12-25): who's been heard from, and a
// lineup judged as of the tap by the engine's own checks. The routes and somebody trying to cheat with it: scripts/dev-test/check-late-picks.js.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { heardFrom, heardBetween } = jiti("../src/lib/server/heard.ts");
const S = require("../src/lib/game/state-logic.js");
const { meaning } = jiti("../src/lib/outbox.ts");

const T = Date.parse("2026-12-27T18:00:00Z");
const MIN = 60_000;

test("heard from between the tap and just before it came, or not", () => {
  heardFrom("ann", T - 2 * MIN);
  heardFrom("ann", T + 3 * MIN);
  assert.equal(heardBetween("ann", T - MIN, T + 2 * MIN), false, "silent through the start");
  heardFrom("ann", T + 3 * MIN + 1_000);
  assert.equal(heardBetween("ann", T + 3 * MIN + 500, T + 4 * MIN), false, "a moment later is the same moment");
  heardFrom("ann", T + 4 * MIN);
  assert.equal(heardBetween("ann", T + 3 * MIN + 500, T + 5 * MIN), true);
  assert.equal(heardBetween("bo", T, T + MIN), false, "nothing known of them: believed");
});

test("a lineup and a captain as of the tap: open then, locked now", () => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 6; i++) S.addCastaway(s, `C${i}`);
  s.players = [{ id: "ann", name: "ann", color: "#000" }];
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { preset: "weekly-lineup", get: { by: "draft", each: 4, order: "snake", own: "exclusive" }, count: { start: 2 }, score: { by: "moments", points: null, captain: { times: 2 } } }), []);
  s.castaways.forEach((c, i) => { c.ownerIds = i < 4 ? ["ann"] : []; });
  S.ensureEpisodeNumber(s, 1, false);
  const ep = s.episodes[0];
  ep.airsAt = new Date(T).toISOString();
  const two = s.castaways.slice(0, 2).map((c) => c.id);
  const A = S.ActiveRosterLogic;
  assert.match(A.validateLineup(s, ep.id, "ann", two, T + 3 * MIN), /started/);
  assert.equal(A.validateLineup(s, ep.id, "ann", two, T - 1), null);
  assert.match(A.validateCaptain(s, ep.id, "ann", two[0], two, T + 3 * MIN), /started/);
  assert.equal(A.validateCaptain(s, ep.id, "ann", two[0], two, T - 1), null);
  assert.equal(A.setLineup(s, ep.id, "ann", two, T - 1), true);
  assert.equal(A.setCaptain(s, ep.id, "ann", two[0], T - 1), true);
  assert.deepEqual([ep.lineups.ann, ep.captains.ann], [two, two[0]]);
});

test("a pick put, as the phone's keeper reads its answer: in, a no, or asked again", () => {
  assert.equal(meaning({ status: 200, body: {}, date: null }, "PUT"), "yes");
  assert.equal(meaning({ status: 400, body: { error: "It reached us too late to count" }, date: null }, "PUT"), "no");
  assert.equal(meaning({ status: 404, body: {}, date: null }, "PUT"), "no");
  assert.equal(meaning({ status: 0, body: {}, date: null }, "PUT"), "again");
});
