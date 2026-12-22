// Which show Home's hero is (src/new/hub/next-show.ts; the main session, 2026-12-21): with nothing due, nothing to reveal and nothing on
// air, a show you play on leads one you only follow, unless the one you follow airs today. And what "play on" is (action-items.js
// playsOn): a game that can still move for you, not over and not one you're out of. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { nextShow } = jiti("../src/new/hub/next-show.ts");
const { playsOn } = require("../src/lib/game/action-items.js");
const S = require("../src/lib/game/state-logic.js");

const NOON = new Date(2026, 11, 21, 12).getTime(); // a Monday, on this machine's clock
const airs = (days, hour = 20) => new Date(2026, 11, 21 + days, hour).toISOString();
const game = (o = {}) => ({ leagueId: "l1", yourRole: "member", ...o });
const show = (id, days, o = {}) => ({ seasonId: id, show: { kind: "competition" }, following: true, release: "weekly", results: {}, upNext: days == null ? null : { number: 6, airAt: airs(days), live: false }, games: [], ...o });
const lead = (...shows) => nextShow({ shows, moves: [] }, NOON)?.seasonId ?? null;

test("riley's week: the show they play on Wednesday leads the one they only follow on Tuesday", () => {
  assert.equal(lead(show("traitors", 1), show("survivor", 2, { games: [game()] })), "survivor");
});

test("the show they follow leads on the day it airs, and the one they play on is back the day after", () => {
  assert.equal(lead(show("traitors", 0), show("survivor", 2, { games: [game()] })), "traitors");
  assert.equal(lead(show("traitors", 7), show("survivor", 1, { games: [game()] })), "survivor");
});

test("both today, or several they play on: the soonest", () => {
  assert.equal(lead(show("traitors", 0, { upNext: { number: 4, airAt: airs(0, 21), live: false } }), show("survivor", 0, { games: [game()] })), "survivor");
  assert.equal(lead(show("a", 3, { games: [game()] }), show("b", 2, { games: [game()] })), "b");
});

test("the finale: a show whose games are all over, or that they're out of everywhere, is one they follow", () => {
  const done = { games: [game({ plays: false }), game({ leagueId: "l2", archived: true })] };
  assert.equal(lead(show("traitors", 1), show("survivor", 2, done)), "traitors");
  assert.equal(lead(show("traitors", 1), show("survivor", 0, done)), "survivor", "still its night");
  assert.equal(lead(show("traitors", 1), show("survivor", null, done)), "traitors", "nothing more to air: the champion plate is above it");
  assert.equal(lead(show("traitors", 1), show("survivor", 2, { games: [game({ plays: false }), game({ leagueId: "l2" })] })), "survivor", "one still going");
});

test("a couch's game they're not in is no game of theirs; a card kept before `plays` counts as playing", () => {
  assert.equal(lead(show("traitors", 1), show("survivor", 2, { games: [game({ yourRole: null })] })), "traitors");
  assert.equal(lead(show("traitors", 1), show("survivor", 2, { games: [game({ plays: undefined })] })), "survivor");
});

test("on air, results to reveal and a move come first, as before", () => {
  const survivor = show("survivor", 2, { games: [game()] });
  assert.equal(lead(show("traitors", 1, { upNext: { number: 4, airAt: airs(0, 11), live: true } }), survivor), "traitors");
  assert.equal(lead(show("traitors", 1, { results: { reveal: { episode: 3 } } }), survivor), "traitors");
  const moved = nextShow({ shows: [survivor, show("race", 5, { games: [game({ leagueId: "l9" })] })], moves: [{ leagueId: "l9", kind: "lineup", deadline: airs(5) }] }, NOON);
  assert.equal(moved.seasonId, "race");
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
