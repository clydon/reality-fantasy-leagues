// What a ballot's pages make of the server's page (src/new/show/ballot/model.ts): a tap drawn before it's heard back, whose a winner was, and our guesses told apart from what somebody picked.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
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

// ---------- the games played with the night's films (src/new/show/ballot/films/films.ts) ----------
const F = jiti("../src/new/show/ballot/films/films.ts");
const film = (key, up, o = {}) => ({ key, look: nominee(key), at: { award: up[0], nominee: "a" }, up, favorite: [], ...o });
/** Salt's up for two awards and Tide for one: you have Salt, Kim has Tide, and Theo came in once it had started. */
const films = (awards, o = {}) => {
  const people = [person("me", { you: true }), person("kim"), person("theo")];
  return page(awards.map((a) => ({ ...a, nominees: [{ ...nominee("a"), films: ["salt"] }, { ...nominee("b"), films: ["tide"] }, { ...nominee("c"), films: ["salt", "gone"] }] })), people, {
    films: { how: "hat", are: "films", each: 1, dealt: true, list: [film("salt", ["x", "y"]), film("tide", ["x", "y"]), film("gone", ["y"])], hands: { me: ["salt"], kim: ["tide"], theo: ["gone"] }, from: { theo: 50 }, ...o },
  });
};

test("a film's awards: to come till they're told, then won by whoever has what won, a song with two on it both", () => {
  const b = M.ballotFrom(films([award("x", { won: won(["c"], { given: 60 }) }), award("y")])), x = F.filmsIn(b), [me, kim] = b.page.people;
  const [salt] = F.handOf(x, me), [tide] = F.handOf(x, kim);
  assert.deepEqual(b.awards.map((a) => [F.stands(x, a, salt, me), F.stands(x, a, tide, kim)]), [["won", "lost"], ["open", "open"]]);
  assert.deepEqual([F.wonOf(x, salt, me), F.wonOf(x, tide, kim), F.isOver(salt)], [1, 0, false]);
  assert.deepEqual(F.ownersFor(b, x, b.byKey.x.nominees[2]).map((p) => p.id), ["me", "theo"]);
  assert.deepEqual(F.ownersOf(b, x, "tide").map((p) => p.id), ["kim"]);
});

test("somebody who came once it had started: what was given out before them isn't theirs, and what's given after is", () => {
  for (const [given, stands] of [[40, "lost"], [60, "won"]]) {
    const b = M.ballotFrom(films([award("y", { won: won(["c"], { given }) })])), x = F.filmsIn(b), [me, , theo] = b.page.people;
    assert.equal(F.stands(x, b.byKey.y, x.by.get("gone"), theo), stands);
    assert.equal(F.before(x, b.byKey.y, me), false);
  }
});

test("before they're dealt nobody has any, and a plain ballot has no films at all", () => {
  const b = M.ballotFrom(films([award("x")], { dealt: false, hands: {}, from: {} }));
  assert.deepEqual([F.handOf(F.filmsIn(b), b.page.people[0]), F.ownersOf(b, F.filmsIn(b), "salt")], [[], []]);
  assert.equal(F.filmsIn(M.ballotFrom(page([award("x")], [person("me", { you: true })]))) ?? null, null);
});

test("what they're called: films, shows, or neither where the night's for both", () => {
  const said = (are) => ((w) => [w.yours, w.count(1), w.count(3), w.theirs("Kim"), w.all])(F.wordsFor(are));
  assert.deepEqual(said("films"), ["Your films", "1 film", "3 films", "Kim’s films", "Everybody’s films"]);
  assert.deepEqual(said("shows"), ["Your shows", "1 show", "3 shows", "Kim’s shows", "Everybody’s shows"]);
  assert.deepEqual(said("both"), ["Yours", "1 of them", "3 of them", "Kim’s", "Who had what"]);
});

test("the end of the night with awards still to come: nobody's won yet", () => {
  const say = (o) => M.onTop("Jonah", { many: false, you: false, waits: 0, ...o });
  assert.deepEqual([say({}), say({ you: true }), M.onTop("Jonah and Nadia", { many: true, you: false, waits: 0 })], ["Jonah wins", "You win", "Jonah and Nadia share it"]);
  assert.deepEqual([say({ waits: 16 }), say({ you: true, waits: 1 }), M.onTop("Jonah and Nadia", { many: true, you: false, waits: 16 })], ["Jonah is ahead", "You’re ahead", "Jonah and Nadia are level"]);
  assert.deepEqual([M.stillOut(0), M.stillOut(1), M.stillOut(16)], ["", " One award isn’t in yet.", " 16 awards aren’t in yet."]);
});
