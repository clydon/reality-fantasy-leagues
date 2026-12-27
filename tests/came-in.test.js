// Somebody who only comes in partway through a season (BACKLOG 1095; state-logic.js ComeInLogic, db/who-is-in.js toCome): nobody short of the episode they come in at is shown them, or a team that isn't
// there yet, and nobody can pick them before they're in. Whoever a team has already stays.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const { whoIsInOf } = require("../db/who-is-in.js");

const CAST = [
  { id: "r1", name: "Sam Orr", tribeName: "Orla", photoUrl: null },
  { id: "r2", name: "Rose Quill", tribeName: "Orla", photoUrl: null },
  { id: "r3", name: "Kim Dale", tribeName: "Kim & Zeebo", photoUrl: null },
  { id: "r4", name: "Zed Later", goesBy: "Zeebo", tribeName: "Kim & Zeebo", photoUrl: null, shownFrom: 5 },
];
function season() {
  const s = S.defaultState();
  S.migrateLeagueState(s);
  S.applySeasonCast(s, CAST, { withTribes: true });
  S.addPlayer(s, "Ada");
  S.addPlayer(s, "Mo");
  for (let n = 1; n <= 7; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const names = (s) => s.castaways.map((c) => c.name).sort();
const groups = (s) => s.tribes.map((t) => t.name).sort();
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const who = (s, name) => s.castaways.find((c) => c.name === name);

test("a copy as far as Episode 4 hasn't got them, nor the team named after them; one as far as 5 has", () => {
  const s = season();
  assert.equal(who(s, "Zed Later").inFrom, 5);
  assert.deepEqual(names(S.SpoilerLogic.viewThrough(s, 4)), ["Kim Dale", "Rose Quill", "Sam Orr"]);
  assert.deepEqual(groups(S.SpoilerLogic.viewThrough(s, 4)), ["Orla"]);
  assert.equal(who(S.SpoilerLogic.viewThrough(s, 4), "Kim Dale").tribeId, null);
  assert.deepEqual(names(S.SpoilerLogic.viewThrough(s, 5)), ["Kim Dale", "Rose Quill", "Sam Orr", "Zed Later"]);
  assert.deepEqual(groups(S.SpoilerLogic.viewThrough(s, 5)), ["Kim & Zeebo", "Orla"]);
  assert.equal(names(s).length, 4, "and the league itself keeps them");
});

test("a team first moved into past a mark isn't there; one that already was is", () => {
  const s = season();
  S.addGroupChange(s, ep(s, 6).id, who(s, "Sam Orr").id, "Quorn");
  S.addGroupChange(s, ep(s, 6).id, who(s, "Kim Dale").id, "Orla");
  S.addElimination(s, ep(s, 6).id, who(s, "Rose Quill").id, "Voted out");
  assert.deepEqual(groups(S.SpoilerLogic.viewThrough(s, 5)), ["Kim & Zeebo", "Orla"]);
  assert.deepEqual(groups(S.SpoilerLogic.viewThrough(s, 6)), ["Kim & Zeebo", "Orla", "Quorn"]);
});

test("nobody's to pick till the results have got to them, or the copy has", () => {
  const s = season();
  const free = (x) => S.PoolLogic.offered(x).map((c) => c.name);
  assert.ok(!free(s).includes("Zed Later"));
  S.addElimination(s, ep(s, 5).id, who(s, "Rose Quill").id, "Voted out");
  assert.ok(free(s).includes("Zed Later"));
  // (A viewer who's seen Episode 5 of a game with nothing in it for that episode has got to them all the same.)
  assert.ok(free(S.SpoilerLogic.viewThrough(season(), 5)).includes("Zed Later"));
});

test("whoever's drafted them keeps them", () => {
  const s = season();
  S.Core.addOwner(s, who(s, "Zed Later").id, s.players[0].id);
  assert.ok(names(S.SpoilerLogic.viewThrough(s, 2)).includes("Zed Later"));
});

test("a lineup set past the mark says nothing of them", () => {
  const s = season();
  ep(s, 7).lineups = { [s.players[1].id]: [who(s, "Zed Later").id] };
  assert.ok(!names(S.SpoilerLogic.viewThrough(s, 4)).includes("Zed Later"));
});

test("a season nobody's said anything about is as it was, the same object where nothing's hidden", () => {
  const s = S.defaultState();
  S.migrateLeagueState(s);
  S.applySeasonCast(s, CAST.map(({ shownFrom, ...c }) => (void shownFrom, c)), { withTribes: true });
  assert.equal(S.SpoilerLogic.viewThrough(s, 1), s);
  assert.ok(!s.castaways.some((c) => "inFrom" in c));
});

test("the season's word reaches a game that has them, and is taken back", () => {
  const s = season();
  S.applySeasonCast(s, CAST.map((c) => ({ ...c, shownFrom: null })), { withTribes: true });
  assert.ok(!("inFrom" in who(s, "Zed Later")));
  S.applySeasonCast(s, CAST, { withTribes: true });
  assert.equal(who(s, "Zed Later").inFrom, 5);
  // A reader that doesn't say leaves it.
  S.applySeasonCast(s, CAST.map(({ id, name }) => ({ id, name })), {});
  assert.equal(who(s, "Zed Later").inFrom, 5);
});

test("a team's name is made of somebody's only as a pair's is", () => {
  const has = S.ComeInLogic.nameHas;
  assert.ok(has("Bananas & Tony", { name: "Tony Vale" }));
  assert.ok(has("Kim and Zeebo", { name: "Zed Later", goesBy: "Zeebo" }));
  assert.ok(!has("Road Rules", { name: "Rules Moss" }));
  assert.ok(!has("Orla", { name: "Orla Finch" }));
});

test("who's in at an episode, by the results alone", () => {
  const at = (through) => whoIsInOf([{ n: 2, name: "Rose Quill" }], [["Zed Later", 5]], through);
  assert.equal(at(Infinity).playedIn("Zed Later", 4), false);
  assert.equal(at(Infinity).playedIn("zed later", 5), true);
  assert.equal(at(4).playedIn("Zed Later", 5), false, "as the episode they come in at begins, nobody's met them");
  assert.equal(at(4).toCome("Zed Later"), true);
  assert.equal(at(5).toCome("Zed Later"), false);
  assert.equal(at(4).playedIn("Rose Quill", 3), false);
});
