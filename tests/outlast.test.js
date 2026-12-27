// Who outlasts whom with everybody in it (the user, 2026-12-26: a question never picks a person out): the pairs at any size of cast, a three's verdict, how an answer's
// counted, a night's own pairs, its words, and a game being made. No database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const G = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const { countPairs, pairStands, pairNights } = jiti("../src/lib/game/outlast.ts");

const Q = (pairs, id = "pairs") => G.fullQuestion({ id, ask: "Who outlasts whom?", answer: "pairs", points: 1, pairs, settle: { by: "results", take: "outlast" } });
const cast = (n) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(2, "0")}`);

test("everybody's in one pair and only one, whatever the cast, a three where there's an odd one out", () => {
  for (let n = 2; n <= 40; n++) {
    const pairs = G.pairsFrom(Q("all"), cast(n));
    assert.equal(pairs.length, Math.min(G.MAX_PAIRS, Math.floor(n / 2)), `${n} people`);
    assert.deepEqual(pairs.flat().sort(), cast(n), `${n} people: each once`);
    if (n <= 2 * G.MAX_PAIRS) assert.equal(pairs.filter((p) => p.length === 3).length, n % 2, `${n} people: one three if odd`);
    assert.deepEqual(pairs, G.pairsFrom(Q("all"), cast(n).reverse()), "the same draw, whatever the order");
  }
  assert.deepEqual(G.pairsFrom(Q("all"), ["a"]), []);
  assert.notDeepEqual(G.pairsFrom(Q("all"), cast(20)), G.pairsFrom(Q("all", "other"), cast(20)), "by luck: another game's question draws others");
});

test("a game from before keeps the pairs it has", () => {
  // (As they were drawn before there was "all".)
  assert.deepEqual(G.pairsFrom(Q(3), cast(9)), G.pairsFrom(Q("all"), cast(9)).slice(0, 3).map((p) => p.slice(0, 2)));
  assert.equal(G.pairsFrom(Q(10), cast(18)).length, 9);
  assert.deepEqual(G.specProblems({ spec: 1, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [Q(10)] }), []);
  assert.deepEqual(G.specProblems({ spec: 1, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [Q("all")] }), []);
  assert.equal(G.specProblems({ spec: 1, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [Q("some")] }).length, 1);
});

test("a three: known once one's left, or by who went last", () => {
  const IN = ["a", "b", "c"];
  const facts = (outs, o = {}) => ({ from: 1, to: null, over: false, winner: null, ended: false, order: null, startIn: IN, episodes: new Map(outs.map((out, i) => [i + 1, { out, events: null, in: IN }])), ...o });
  const at = (f) => G.verdictOf(Q("all"), 0, f).each?.["a|b|c"] ?? { state: "waiting" };
  assert.deepEqual(at(facts([["a"]])), { state: "waiting" }, "one gone: two still in it");
  assert.deepEqual(at(facts([["a"], ["b"]])), { state: "known", right: ["c"] });
  assert.deepEqual(at(facts([["a"], ["b", "c"]])), { state: "off", why: "They went home the same night" });
  assert.deepEqual(at(facts([["b", "c"]])), { state: "known", right: ["a"] });
  assert.deepEqual(at(facts([["a"]], { to: 1, over: true })), { state: "off", why: "Both made it to the end" });
  assert.deepEqual(at(facts([[]], { to: 1, over: true })), { state: "off", why: "All three made it to the end" });
  assert.deepEqual(at(facts([["a"], ["b", "c"]], { over: true, order: ["c", "b", "a"] })), { state: "known", right: ["c"] }, "to the season's end: where they finished");
  const v = G.verdictOf(Q("all"), 0, facts([["a"], ["b"]]));
  assert.deepEqual(Object.fromEntries(G.pointsFor(Q("all"), v, [{ playerId: "sam", answer: { "a|b|c": "c" } }, { playerId: "mo", answer: { "a|b|c": "a" } }], facts([["a"], ["b"]]))), { sam: 1 });
});

test("how an answer stands, and a night's own pairs", () => {
  const known = (id) => ({ state: "known", right: [id] });
  const pairs = [["a", "b"], ["c", "d"], ["e", "f", "g"], ["h", "i"], ["j", "k"]].map((p) => ({ key: p.join("|"), faces: p.map((id) => ({ id })) }));
  const verdict = { state: "known", right: [], each: { "a|b": known("a"), "c|d": known("d"), "e|f|g": known("g"), "h|i": { state: "waiting" }, "j|k": { state: "off", why: "They went home the same night" } } };
  const mine = { "a|b": "a", "c|d": "c", "e|f|g": "g", "h|i": "h" };
  assert.deepEqual(countPairs(pairs, mine, verdict), { of: 5, picked: 4, right: 2, wrong: 1, left: 1, off: 0 });
  assert.deepEqual(countPairs(pairs, mine), { of: 5, picked: 4, right: 0, wrong: 0, left: 4, off: 0 });
  assert.deepEqual(countPairs(pairs, null), { of: 5, picked: 0, right: 0, wrong: 0, left: 0, off: 0 });
  assert.equal(pairStands(verdict, "j|k", { "j|k": "j" }), "off");
  const outAt = new Map([["b", 1], ["c", 2], ["e", 1], ["f", 2], ["a", 3], ["j", 2], ["k", 2]]);
  const night = (n) => pairNights(pairs, mine, verdict, outAt, 3).filter((p) => p.night === n).map((p) => p.key);
  assert.deepEqual([night(1), night(2), night(3)], [["a|b"], ["c|d", "e|f|g"], []], "a three's is the night its second went; a winner's own going settles nothing again");
});

test("a game being made pairs up everybody, however it was typed; its words say so", () => {
  const typed = C.everybodyPaired({ get: { by: "none" }, score: { by: "answers" }, ask: [Q(4), { id: "w", ask: "Who wins?", answer: "person" }] });
  assert.deepEqual([typed.ask[0].pairs, "pairs" in typed.ask[1]], ["all", false]);
  assert.equal(C.everybodyPaired({ stages: [{ id: "a", game: { ask: [Q(4)] } }, { id: "b", game: { preset: "outlast" } }] }).stages[0].game.ask[0].pairs, "all");
  const base = C.baseById("pairs");
  assert.equal(base.spec.ask[0].pairs, "all");
  assert.equal(C.QUESTION_KINDS.find((k) => k.id === "pairs").pairs, "all");
  assert.match(JSON.stringify(G.describeSpec({ ...base.spec, spec: 1, span: { from: 1, to: null } }, {})), /Everybody still in, paired up by luck, the same for everyone: 1 point for each one you call\./);
});
