// Lane 6 part 24 (S8): how a bracket stands on a draw as it's been played (src/lib/game/sequence/bracket.js bracketStanding), the
// read the bracket's page, its Games row and its bell line say: each pick right, out or still to play, right of decided, points so
// far and the most still possible, the champion and where they went out, the round on, and a round's picks not in a listed match.
const test = require("node:test");
const assert = require("node:assert/strict");
const Br = require("../src/lib/game/sequence/bracket.js");

// An 8-player draw (3 rounds), listed by time: the quarterfinals all played, one semifinal played, the other and the final not listed.
const field = {
  first: 3,
  entrants: { a: 3, b: 3, c: 3, d: 3, e: 3, f: 3, g: 3, h: 3 },
  matches: { 3: [["a", "b"], ["c", "d"], ["e", "f"], ["g", "h"]], 2: [["a", "d"]] },
  winners: { 3: ["a", "d", "e", "h"], 2: ["d"] },
  over: false,
};
const q = { points: 1, rounds: "double" };

test("each pick right, out or still to play; right of decided; points and the most still possible", () => {
  // Quarterfinals: a, c (out), e, h; semis: a (out in the semi), e; final: e.
  const s = Br.bracketStanding(q, field, { 3: ["a", "c", "e", "h"], 2: ["a", "e"], 1: ["e"] });
  assert.equal(s.right, 3);
  assert.equal(s.decided, 5);
  // 3 right quarterfinal picks at 1 each; the semis are worth 2, the final 4.
  assert.equal(s.points, 3);
  assert.equal(s.possible, 3 + 2 + 4);
  assert.equal(s.champion, "e");
  assert.equal(s.championOut, null);
  assert.equal(s.now, 2);
  const semi = s.rounds.find((r) => r.k === 2);
  assert.deepEqual(semi.matches, [{ a: "a", b: "d", winner: "d", mine: "a" }]);
  assert.deepEqual(semi.picks, [{ id: "a", state: "out" }, { id: "e", state: "open" }]);
  // Your pick not in a listed match: the round's `still`.
  assert.deepEqual(semi.still, [{ id: "e", state: "open" }]);
  assert.equal(s.rounds.find((r) => r.k === 3).done, true);
});

test("a champion out early is out for every later round, and says to whom", () => {
  const s = Br.bracketStanding(q, field, { 3: ["c", "b", "f", "g"], 2: ["c", "f"], 1: ["c"] });
  assert.deepEqual(s.championOut, { k: 3, by: "d" });
  assert.equal(s.right, 0);
  // Every pick is decided: each lost in the quarterfinals.
  assert.equal(s.decided, 7);
  assert.equal(s.possible, 0);
  assert.deepEqual(s.rounds.find((r) => r.k === 1).picks, [{ id: "c", state: "out" }]);
});

test("nothing to read without a draw or a bracket", () => {
  assert.equal(Br.bracketStanding(q, null, { 1: ["a"] }), null);
  assert.equal(Br.bracketStanding(q, field, null), null);
});

// The words, through jiti (a TS module): the glance on the plate, the Games row and the bell.
test("the glance: your champion first, then how many are right; held, nothing past your champion", () => {
  const path = require("node:path");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const W = jiti("../src/lib/sports/bracket-words.ts");
  const s = Br.bracketStanding(q, field, { 3: ["a", "c", "e", "h"], 2: ["a", "e"], 1: ["e"] });
  assert.equal(W.bracketGlance({ champion: "Elena Ruiz", held: false, tally: W.tallyOf(s) }), "Ruiz alive · 3 of 5 right");
  assert.equal(W.bracketGlance({ champion: "Elena Ruiz", held: true, tally: W.tallyOf(s) }), "Your champion: Ruiz · results hidden");
  assert.equal(W.bracketGlance({ champion: "Elena Ruiz", held: false, tally: { right: 0, decided: 0, out: false, over: false } }), "Your champion: Ruiz");
  const out = Br.bracketStanding(q, field, { 3: ["c", "b", "f", "g"], 2: ["c", "f"], 1: ["c"] });
  assert.equal(W.bracketGlance({ champion: "Cal Ono", held: false, tally: W.tallyOf(out) }), "Ono out · 0 of 7 right");
  assert.equal(W.championLine(out, "c", (id) => ({ d: "Dee Park" })[id] ?? id), "Out in the quarterfinals to Park");
  assert.equal(W.championLine(s, "e", (id) => id), "Still in · into the semifinals");
  assert.equal(W.pointsLine(s), "3 points so far · 9 possible");
  assert.equal(W.bracketPlate({ champion: "Elena Ruiz", held: true, tally: null }, 4), "4 playing · results hidden");
  assert.equal(W.bracketPlate({ champion: "Elena Ruiz", held: false, tally: W.tallyOf(s) }, 4), "3 of 5 right");
});
