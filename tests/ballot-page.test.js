// What a ballot's pages make of the server's page (src/new/show/ballot/model.ts): a tap drawn before it's heard back, whose a winner was, and our guesses told apart from what somebody picked.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") }, interopDefault: true });
const M = jiti("../src/new/show/ballot/model.ts");

const nominee = (key, worth = 1) => ({ key, name: key.toUpperCase(), for: "", who: "", sings: null, worth, favorite: false, line: null, picture: null, poster: null, still: null, stills: [], lettering: null, as: null, known: [], cast: [], play: null, work: null, self: key });
const award = (key, o = {}) => ({ key, name: key, called: key, short: key, about: "", kind: "film", onTv: true, first: true, flat: true, nominees: [nominee("a", 1), nominee("b", 4), nominee("c", 9)], pick: null, guess: null, left: false, picked: 0, on: null, leftOn: {}, covered: false, won: null, deserved: null, ...o });
const person = (id, o = {}) => ({ id, userId: id, name: id, color: "#fff", you: false, bot: false, phone: null, yours: false, picked: 0, left: 0, playing: true, same: 0, both: 0, points: 0, right: 0, place: 1, ...o });
const page = (awards, people, o = {}) => ({ leagueId: "l", night: { name: "N", startsAt: null, begun: false }, open: true, ownPace: false, you: people.find((p) => p.you)?.id ?? null, guest: false, longShots: false, leaves: "guess", awards, people, settledBy: null, ended: false, favorites: null, couchAwards: [], ...o });
const won = (winners, o = {}) => ({ winners, final: true, ours: false, mine: false, disputed: false, favorite: null, given: 1, right: null, paid: 0, ...o });

test("a pick's on the page with the tap: yours moves, nobody else's does, and our guess there is gone", () => {
  const p = page([award("x", { pick: "a", picked: 2, on: { a: ["me", "kim"] } }), award("y", { guess: "b" })], [person("me", { you: true, picked: 1 }), person("kim", { picked: 1 })]);
  const moved = M.withPick(p, "x", "b");
  assert.deepEqual([moved.awards[0].pick, moved.awards[0].on, moved.awards[0].picked, moved.people[0].picked], ["b", { a: ["kim"], b: ["me"] }, 2, 1]);
  const first = M.withPick(p, "y", "c");
  assert.deepEqual([first.awards[1].pick, first.awards[1].guess, first.awards[1].picked, first.people[0].picked], ["c", null, 1, 2]);
  assert.equal(p.awards[0].pick, "a", "what was there isn't written over");
});

test("heard back: who's on it, and a guess at every one you've left, never over one you've picked", () => {
  const p = page([award("x", { pick: "a" }), award("y"), award("z", { pick: "c" })], [person("me", { you: true })]);
  const said = M.withSaid(p, { key: "x", pick: "a", picked: 1, on: { a: ["me"] }, guesses: { y: "b", z: "a" } });
  assert.deepEqual(said.awards.map((a) => [a.pick, a.guess]), [["a", null], [null, "b"], ["c", null]]);
});

test("whose a winner was: what they picked, never a guess of ours that came in", () => {
  const people = [person("me", { you: true }), person("kim"), person("theo")];
  const a = award("x", { guess: "b", left: true, on: { b: ["kim"], a: ["theo"] }, leftOn: { b: ["me"] }, won: won(["b"], { favorite: "a", right: true, paid: 1 }) });
  const b = M.ballotFrom(page([a], people)), x = b.awards[0];
  assert.deepEqual(M.calledIt(b, x).map((f) => f.id), ["kim"]);
  assert.deepEqual(people.map((p) => M.paidTo(b, x, p)), [1, 1, 0]);
  assert.equal(M.isUpset(x), true);
  assert.deepEqual(M.madeOf(b, people[0]), { own: 0, mine: 0, ours: 1, guessed: 1, paid: 1 });
});

test("a right one pays its worth where long shots pay more, and a point where they don't", () => {
  const me = person("me", { you: true });
  for (const [flat, pays] of [[false, 9], [true, 1]]) {
    const b = M.ballotFrom(page([award("x", { flat, pick: "c", won: won(["c"]) })], [me], { longShots: !flat }));
    assert.equal(M.paidTo(b, b.awards[0], me), pays);
  }
  // Nobody was expected, and nothing's said of it.
  const b = M.ballotFrom(page([award("x", { pick: "c", won: won(["a"]) })], [me]));
  assert.equal(M.isUpset(b.awards[0]), false);
});
