// Who a game's settings are drawn with (src/lib/game/board-pictures.ts; docs/design-round/game-board-shape.md): what a picture says of somebody is so, or it's nobody. Nobody's struck out,
// knocked out, on a side, drafting first or playing for it at the end that whoever's looking hasn't seen; you come first and then everybody by their seat, never in the order they stand.
// Each is worked out from that person's own copy of the game (GhostLogic.viewFor), as the server hands it over. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { peopleOf, picturesOf } = jiti("../src/lib/game/board-pictures.ts");

const users = { ann: "u-ann", bo: "u-bo", cy: "u-cy" };
const userOf = (id) => users[id] ?? null;
const seen = (s, me, mark) => S.spanView(S.GhostLogic.viewFor(s, me, mark));
const ids = (faces) => faces.map((f) => f?.id ?? null);
const out = (faces) => faces.filter((f) => f?.out).map((f) => f.id);

/** Three of them on a drafted lineup game, three of five playing: b went home in Episode 2 and d in Episode 3, Episode 4 is next. Bo's in the first seat. */
function league(over = {}) {
  const mine = { ann: ["a", "b", "c", "d", "e"], bo: ["f", "g", "h", "i", "j"] };
  const s = S.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, showFormat: "survivor", startEpisode: 1, ownershipMode: "exclusive", ...over },
    players: [{ id: "bo", name: "Bo", color: "#222" }, { id: "ann", name: "Ann", color: "#111" }, { id: "bot", name: "Ada", color: "#333", automated: true }],
    castaways: [...mine.ann, ...mine.bo, "k", "l"].map((id) => ({ id, name: id.toUpperCase(), ownerIds: Object.keys(mine).filter((p) => mine[p].includes(id)), status: "active" })),
    draftLog: Object.entries(mine).flatMap(([playerId, xs]) => xs.map((castawayId, i) => ({ n: i + 1, playerId, castawayId }))),
    episodes: [1, 2, 3, 4].map((n) => ({ id: `ep${n}`, number: n, events: [], lineups: {}, scoringEvents: [] })),
  });
  S.addElimination(s, "ep2", "b", "Voted Out");
  S.addElimination(s, "ep3", "d", "Voted Out");
  s.episodes[3].lineups.ann = ["a", "c", "e"];
  return s;
}

test("you first, then by their seat; a bot's a bot, and a seat with no account on it is nobody's", () => {
  const s = league();
  assert.deepEqual(peopleOf(s, "ann", userOf).map((p) => [p.id, p.userId, !!p.you, !!p.bot]), [["ann", "u-ann", true, false], ["bo", "u-bo", false, false], ["bot", null, false, true]]);
  assert.deepEqual(peopleOf(s, null, userOf).map((p) => p.id), ["bo", "ann", "bot"], "somebody who only watches: by their seats");
  s.players[0].disabled = true;
  assert.deepEqual(peopleOf(s, "ann", userOf).map((p) => p.id), ["ann", "bot"], "whoever's left isn't there");
});

test("your team: who plays next first, a gap where nobody's been put in, then who sits; gone only as far as you've seen", () => {
  const s = league();
  const now = picturesOf(seen(s, "ann", 3), "ann", userOf);
  assert.deepEqual(ids(now.team), ["a", "c", "e", "b", "d"]);
  assert.deepEqual(out(now.team), ["b", "d"]);
  // She's seen Episode 1: nobody's gone, and there's nobody to say has.
  const early = picturesOf(seen(s, "ann", 1), "ann", userOf);
  assert.deepEqual([out(early.team), early.gone, early.came, out(early.others)], [[], null, null, []]);
  // Two put in, of three.
  s.episodes[3].lineups.ann = ["a", "c"];
  assert.deepEqual(ids(picturesOf(seen(s, "ann", 3), "ann", userOf).team), ["a", "c", null, "e", "b", "d"]);
});

test("somebody with no team, or only watching, has none; what's drawn beside it is still in and nobody's of theirs", () => {
  const s = league();
  assert.deepEqual(picturesOf(seen(s, null, null), null, userOf).team, []);
  const p = picturesOf(seen(s, "ann", 3), "ann", userOf);
  assert.ok(p.others.length > 0 && !p.others.some((f) => ["a", "b", "c", "d", "e"].includes(f.id) || f.out), ids(p.others).join());
  // The one struck out is one of yours before anybody's, and the last of them to go.
  assert.equal(p.gone.id, "d");
  assert.equal(picturesOf(seen(s, "bo", 3), "bo", userOf).gone.id, "d", "nobody of his has: the last to go");
});

test("somebody of somebody else's, struck out: only one who's gone, as far as you've seen, with whose they were; never one of yours", () => {
  const theirs = (me, mark, s = league()) => picturesOf(seen(s, me, mark), me, userOf).theirs;
  assert.deepEqual([theirs("bo", 3).face.id, theirs("bo", 3).who], ["d", "ann"], "the last of hers to go");
  assert.equal(theirs("bo", 2).face.id, "b");
  assert.equal(theirs("bo", 1), null, "nobody has yet");
  assert.equal(theirs("ann", 3), null, "nobody of anybody else's has");
  // One you had too was never only theirs.
  const both = league({ ownershipMode: "shared" });
  both.castaways.find((c) => c.id === "d").ownerIds = ["ann", "bo"];
  assert.equal(theirs("bo", 3, both).face.id, "b");
});

test("nobody's on a side, drafting first, or playing for it at the end till they are", () => {
  const s = league();
  const p = picturesOf(seen(s, "ann", 3), "ann", userOf);
  assert.deepEqual([p.sides, p.finals, p.weeks, p.worth, p.captain], [null, null, [], null, null]);
  assert.deepEqual(p.order, s.draftOrder, "it's been drafted, so who went first is known");
  const undrafted = league();
  undrafted.draftLog = [];
  undrafted.draftPicksMade = 0;
  undrafted.castaways.forEach((c) => (c.ownerIds = []));
  assert.equal(S.DraftLogic.isStarted(undrafted), false);
  const q = picturesOf(seen(undrafted, "ann", 3), "ann", userOf);
  assert.equal(q.order, null, "nobody's drafted");
  assert.deepEqual(q.team, []);
});

// ---------- a pool, and who's out of it ----------

const CTX = { moments: [], results: true, winner: true, roles: [], grouped: false, jury: false, phases: [] };
/** A survival pool with one life each: ann's right every episode, bo's wrong in Episode 2. */
function pool() {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "pickem");
  for (let i = 0; i < 10; i++) S.addCastaway(s, `C${i}`);
  s.players = ["bo", "ann"].map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  S.updateSettings(s, "setupComplete", true);
  const g = S.gameOf(s);
  assert.deepEqual(S.setGame(s, { ...g, preset: undefined, score: { ...g.score, lives: 1 }, rank: { by: "standing" } }, { ctx: CTX }), []);
  for (let k = 1; k <= 3; k++) {
    S.ensureEpisodeNumber(s, k, false);
    const ep = s.episodes.find((e) => e.number === k);
    ep.picks = [{ playerId: "ann", castawayId: s.castaways[9 - k].id }, { playerId: "bo", castawayId: s.castaways[k === 2 ? 1 : 9 - k].id }];
    S.addElimination(s, ep.id, s.castaways[k - 1].id, "Voted Out");
  }
  S.ensureEpisodeNumber(s, 4, false);
  return s;
}

test("knocked out of a game: said once they've seen the episode it happened in, and not before", () => {
  const s = pool();
  const outs = (mark) => peopleOf(seen(s, "ann", mark), "ann", userOf).filter((p) => p.out).map((p) => p.id);
  assert.deepEqual(outs(1), [], "Episode 2's still ahead of her");
  assert.deepEqual(outs(3), ["bo"]);
  const p = picturesOf(seen(s, "ann", 3), "ann", userOf);
  assert.deepEqual(p.picks.map((x) => x.right), [true, true, true]);
  assert.ok(p.picks.length <= 3 && p.picks.every((x) => x.id));
  assert.equal(picturesOf(seen(s, "ann", 1), "ann", userOf).picks.length, 1);
  assert.deepEqual(picturesOf(seen(s, "bo", 3), "bo", userOf).picks.map((x) => x.right), [true, false], "his run ends where he went out");
});

test("a point a place: from when the game starts, so one that starts partway counts nobody who'd gone", () => {
  const worth = (startEpisode) => {
    const s = S.migrateLeagueState({
      settings: { leagueTypeId: "classic-draft", teamSize: 2, showFormat: "survivor", startEpisode },
      players: [{ id: "ann", name: "Ann", color: "#111" }, { id: "bo", name: "Bo", color: "#222" }],
      castaways: "abcdefghijkl".split("").map((id) => ({ id, name: id.toUpperCase(), ownerIds: [], status: "active" })),
      episodes: [1, 2, 3, 4].map((n) => ({ id: `ep${n}`, number: n, events: [], lineups: {}, scoringEvents: [] })),
    });
    S.addElimination(s, "ep1", "a", "Voted Out");
    S.addElimination(s, "ep2", "b", "Voted Out");
    return picturesOf(seen(s, "ann", 3), "ann", userOf).places.map((p) => [p.face, p.points]);
  };
  assert.deepEqual(worth(1), [[null, 12], [null, 6], [null, 1]]);
  assert.deepEqual(worth(3), [[null, 10], [null, 5], [null, 1]]);
});
