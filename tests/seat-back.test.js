// Somebody taken out of a game whose seat went whole, put back by Undo or the desk's Put back (src/lib/server/seat-back.ts): their own seat,
// with what they did in it. It used to be a new one: a pool's leader came back with nothing, unable to start. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { missedWhileOut, putSeatBack, seatAsItWas } = jiti("../src/lib/server/seat-back.ts");
const { freeSeat } = jiti("../src/lib/server/backstage-members.ts");
const { restoreMember } = jiti("../src/lib/server/league-changes.ts");
const { missedLine } = jiti("../src/lib/desk-seat-words.ts");
const S = require("../src/lib/game/state-logic.js");

const { GhostLogic } = S;
const CTX = { moments: [{ id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "premerge" }, { id: "merged" }] };

/** A game of ann, bo and cy on ten castaways, eight episodes made; the first `through` have results, each sending the next one home from the end. */
function league(spec, { type = null, through = 0 } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  if (type) S.updateSettings(s, "leagueTypeId", type);
  for (let i = 0; i < 10; i++) S.addCastaway(s, `C${i}`);
  for (const id of ["ann", "bo", "cy"]) S.addPlayer(s, id).id = id;
  s.draftOrder = ["ann", "bo", "cy"];
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  for (let k = 1; k <= 8; k++) S.ensureEpisodeNumber(s, k, false);
  for (let k = 1; k <= through; k++) {
    // ann picks somebody who stays every week, bo and cy only in the first.
    pick(s, k, "ann", k);
    if (k === 1) for (const who of ["bo", "cy"]) pick(s, k, who, k);
    S.addElimination(s, ep(s, k).id, s.castaways[10 - k].id, "Voted Out");
  }
  return s;
}
const ep = (s, k) => s.episodes.find((e) => e.number === k);
const pick = (s, k, who, i) => S.setPickEmPick(s, ep(s, k).id, who, s.castaways[i].id);
const pool = (through) => league({ preset: "survival-pool" }, { type: "pickem", through });
const points = (s) => Object.fromEntries(Object.values(S.computeScores(s)).map((x) => [x.player?.id ?? x.playerId ?? x.id, x.total ?? x.points]));
/** Takes a seat out whole, as freeSeat does where there's been no draft; the line its Undo reads. */
function takeOut(s, id, seen = null) {
  const seat = s.players.find((p) => p.id === id);
  const undo = { playerId: id, name: seat.name, seen, seat: seatAsItWas(s, seat) };
  S.removePlayer(s, id);
  return JSON.parse(JSON.stringify(undo));
}

test("a pool, mid-season: their own seat, with their points, in the same place", () => {
  const s = pool(4);
  const before = structuredClone(s);
  assert.equal(points(s).ann, 4);
  const undo = takeOut(s, "ann", 4);
  assert.equal(points(s).ann, undefined);
  assert.equal(putSeatBack(s, undo), "ann");
  assert.deepEqual(s.players.find((p) => p.id === "ann"), before.players.find((p) => p.id === "ann"));
  assert.deepEqual(s.draftOrder, before.draftOrder);
  assert.deepEqual(points(s), points(before));
  assert.equal(GhostLogic.needsStart(s, "ann"), false);
  // And they play on.
  pick(s, 5, "ann", 0);
  assert.equal(S.PickEmLogic.picked(S.pickEmPickFor(s, ep(s, 5).id, "ann"))[0], s.castaways[0].id);
});

test("an Undo line from before lines kept the seat: its moves are still in the game, so it's theirs again", () => {
  const s = pool(4);
  const { playerId, name, seen } = takeOut(s, "ann", 4);
  assert.equal(putSeatBack(s, { playerId, name, seen }), "ann");
  const seat = s.players.find((p) => p.id === "ann");
  assert.ok(!seat.ghost && !seat.lateJoin && seat.active !== false);
  assert.equal(s.draftOrder.filter((id) => id === "ann").length, 1);
  assert.equal(s.draftOrder.length, 3);
  assert.equal(points(s).ann, 4);
});

test("one from before who had done nothing: a new seat, in from the next episode, not one that can't start", () => {
  const s = pool(4);
  s.players.push({ id: "dee", name: "Dee", color: "#000", active: true });
  S.removePlayer(s, "dee");
  const id = putSeatBack(s, { playerId: "dee", name: "Dee", seen: 2 });
  const seat = s.players.find((p) => p.id === id);
  assert.equal(GhostLogic.needsStart(s, id), false);
  assert.ok(!seat.ghost, "everyone sees them");
  assert.deepEqual(seat.lateJoin, { startEpisode: 5, catchingUp: false, seenThrough: 2 });
});

test("before a draft: their place in its order; once a pick is made, no seat slips into it", () => {
  const s = league({ preset: "outlast" });
  const undo = takeOut(s, "bo");
  assert.deepEqual(s.draftOrder, ["ann", "cy"]);
  const then = structuredClone(s);
  putSeatBack(s, undo);
  assert.deepEqual(s.draftOrder, ["ann", "bo", "cy"]);

  then.draftPicksMade = 1;
  const id = putSeatBack(then, undo);
  assert.notEqual(id, "bo");
  assert.equal(then.players.length, 3);
});

test("a late joiner still catching up: where they were, with whoever nobody has taken since", () => {
  const s = pool(4);
  const p = S.addPlayer(s, "Dee");
  assert.equal(GhostLogic.begin(s, p.id, 2, []), null);
  GhostLogic.lateJoinOf(s, p.id).seenThrough = 2;
  const [mine, theirs] = [s.castaways[0], s.castaways[1]];
  S.Core.addOwner(s, mine.id, p.id);
  S.Core.addOwner(s, theirs.id, p.id);
  const undo = takeOut(s, p.id, 2);
  assert.deepEqual(undo.seat.team.map((x) => x.id), [mine.id, theirs.id]);
  putSeatBack(s, undo);
  assert.deepEqual(GhostLogic.lateJoinOf(s, p.id), { startEpisode: 2, catchingUp: true, seenThrough: 2 });
  assert.ok(s.castaways[0].ownerIds.includes(p.id) && s.castaways[1].ownerIds.includes(p.id));
  assert.ok(!s.draftOrder.includes(p.id), "a ghost has no place in the order");
});

test("the same id is never in a game twice", () => {
  const s = pool(2);
  const undo = takeOut(s, "ann", 2);
  putSeatBack(s, undo);
  putSeatBack(s, undo);
  assert.equal(s.players.filter((p) => p.id === "ann").length, 1);
});

// The two halves the app runs, with a database that has nobody else on the seat and the account still there.
const db = { query: async (sql) => ({ rows: /FROM "user"/.test(sql) ? [{}] : [], rowCount: 0 }) };
const outAndBack = async (s, id) => {
  const seat = s.players.find((p) => p.id === id);
  const was = seatAsItWas(s, seat), name = seat.name;
  const removed = await freeSeat(s, db, "game", seat, "account");
  const between = JSON.stringify(s);
  await restoreMember(s, db, "game", JSON.parse(JSON.stringify({ type: "member", userId: "account", playerId: id, name, role: "member", seen: null, removed, ...(removed ? { seat: was } : {}) })));
  return { removed, between };
};

test("taken out and put straight back, a game is the same byte for byte: a pool, one with lives, a drafted team, a lineup", async () => {
  const drafted = (spec, through) => {
    const s = league(spec);
    s.players.forEach((p, i) => [0, 3, 6].forEach((k) => S.Core.setOwner(s, s.castaways[i + k].id, p.id)));
    s.draftPicksMade = 9;
    for (let k = 1; k <= through; k++) S.addElimination(s, ep(s, k).id, s.castaways[9 - k].id, "Voted Out");
    return s;
  };
  const games = {
    pool: [pool(4), true],
    "a pool with lives": [league({ preset: "survival-pool", score: { by: "survive", lives: 2 } }, { type: "pickem", through: 3 }), true],
    "a drafted team": [drafted({ preset: "outlast" }, 3), false],
    lineup: [drafted({ preset: "weekly-lineup" }, 3), false],
  };
  for (const [what, [s, whole]] of Object.entries(games))
    for (const id of ["ann", "bo", "cy"]) {
      if (what === "lineup") S.ActiveRosterLogic.setLineup(s, ep(s, 4).id, id, s.castaways.filter((c) => c.ownerIds.includes(id) && c.status === "active").slice(0, 1).map((c) => c.id));
      const before = JSON.stringify(s);
      const { removed, between } = await outAndBack(s, id);
      assert.equal(removed, whole, `${what}: ${whole ? "the seat goes whole" : "the seat stays, disabled"}`);
      assert.notEqual(between, before, `${what}: they were out`);
      assert.equal(JSON.stringify(s), before, `${what}, ${id}`);
    }
});

test("an episode played while they were out counts as missed, and it's said", async () => {
  const s = league({ preset: "survival-pool", score: { by: "survive", lives: 2 } }, { type: "pickem", through: 3 });
  pick(s, 4, "ann", 5); // (in before they went: it still stands)
  const undo = takeOut(s, "ann", 3);
  assert.deepEqual(missedWhileOut(s, undo), [], "nothing played yet");
  for (const k of [4, 5]) S.addElimination(s, ep(s, k).id, s.castaways[10 - k].id, "Voted Out");
  assert.deepEqual(missedWhileOut(s, undo), [5]);
  // An older line, with no seat in it: from their last pick on.
  assert.deepEqual(missedWhileOut(s, { playerId: "ann", name: "ann", seen: 3 }), [5]);
  putSeatBack(s, undo);
  assert.equal(points(s).ann, 4, "Episode 4's pick counts, Episode 5 has none");
  // Not in a game with nothing to pick each episode, nor for a seat that never went.
  assert.deepEqual(missedWhileOut(s, undo), []);
  const drafted = league({ preset: "outlast" });
  assert.deepEqual(missedWhileOut(drafted, takeOut(drafted, "bo")), []);

  assert.equal(missedLine(["Episode 7"]), "Episode 7 was played while they were out, so it counts as missed.");
  assert.equal(missedLine(["Episode 7", "Episode 8"]), "Episode 7 and Episode 8 were played while they were out, so they count as missed.");
  assert.equal(missedLine([4, 5, 6, 7].map((n) => `Episode ${n}`)), "4 episodes were played while they were out, Episode 4 to Episode 7, so they count as missed.");
});
