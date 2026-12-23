// Creating a game, step B0 (docs/PLAN-create-a-game.md decisions 3, 4 and 7): your own question in a season game, in your words, as
// Yes or No, your own choices, a person, a number, or an over/under on a line in a unit, settled by the couch's word or by research
// (a moment its research answers). The couch's word is this game's own, settled by the couch's own moments' rule (the user,
// 2026-12-07: one rule): whoever runs the game alone, otherwise two agreeing (couch-word.js). The grader reads it from facts.couch.
// No server, no database.
// Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../src/lib/game/couch-word.js");
const G = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const H = 3600 * 1000;
const T0 = Date.parse("2026-12-10T03:00:00Z");

test("the couch's word: the couch's own moments' rule: whoever runs the game alone, otherwise two agreeing; one answer waits", () => {
  const say = (by, answer, h) => ({ by, answer, at: T0 + h * H });
  assert.deepEqual(W.wordOf([]), { state: "none" });
  assert.deepEqual(W.wordOf([say("ann", "yes", 0)]), { state: "waiting", answers: [{ answer: "yes", votes: 1 }] }, "one answer waits");
  assert.deepEqual(W.wordOf([say("ann", "yes", 0), say("bo", "yes", 2)]), { state: "final", answer: "yes", by: "agreed" });
  assert.deepEqual(W.wordOf([say("ann", "yes", 0), say("bo", "no", 2)]).state, "waiting", "two different answers: nothing agreed");
  assert.deepEqual(W.wordOf([say("ann", "yes", 0), say("bo", "no", 2), say("cy", "no", 3)]), { state: "final", answer: "no", by: "agreed" });
  assert.deepEqual(W.wordOf([say("ann", "yes", 0), say("bo", "no", 1), say("cy", "no", 2), say("ann", "no", 4)]).answer, "no", "each person's newest answer counts");
  // Whoever runs the game settles it alone, their newest answer.
  assert.deepEqual(W.wordOf([say("ann", "yes", 0), say("bo", "yes", 1), say("jo", "no", 2)], { runners: ["jo"] }), { state: "final", answer: "no", by: "runner" });
  assert.deepEqual(W.wordOf([say("jo", 40, 0)], { runners: ["jo"] }).answer, 40, "alone, you run it: your word stands");
  // Tied on votes: a number takes the lower (as a moment's count does); anything else waits for whoever runs it.
  assert.deepEqual(W.wordOf([say("a", 47, 0), say("b", 47, 1), say("c", 40, 2), say("d", 40, 3)]), { state: "final", answer: 40, by: "agreed" });
  assert.equal(W.wordOf([say("a", "yes", 0), say("b", "yes", 1), say("c", "no", 2), say("d", "no", 3)]).state, "waiting");
});

test("your own question: each kind made, playing on Survivor 51, settled by the couch or by research", () => {
  const s = C.baseSpec(C.baseById("overunder"), { from: pg.from, to: null }, pg);
  const add = (words, o) => C.addOwnQuestion(s, words, o, pg);
  const cases = [
    ["The endurance challenge lasts", { answer: "overUnder", line: 45, unit: "minutes" }, { answer: "overUnder", line: 45.5, unit: "minutes", settle: { by: "couch" } }],
    ["Does someone cry", {}, { answer: "yesNo", points: 1, settle: { by: "couch" } }],
    ["Who cries first", { answer: "person" }, { answer: "person", settle: { by: "couch" } }],
    ["Who wins the reward", { answer: "choice", options: ["Toka", "Dina", "Toka"] }, { answer: "choice", options: ["Toka", "Dina"] }],
    ["How many idols get played", { answer: "number", by: "research", moment: "idolPlayed" }, { answer: "number", settle: { by: "moment", moment: "idolPlayed", take: "count" } }],
    ["Does anyone play an idol", { by: "research", moment: "idolPlayed" }, { settle: { by: "moment", moment: "idolPlayed", take: "happened" } }],
  ];
  for (const [words, o, want] of cases) {
    const r = add(words, o);
    assert.equal(r.added, true, words);
    assert.equal(r.question.own, true);
    assert.ok(r.question.ask.endsWith("?"));
    for (const [k, v] of Object.entries(want)) assert.deepEqual(r.question[k], v, `${words}: ${k}`);
    // The engine plays them all; a new game asks only what research can settle, until there's a screen to say what happened on.
    assert.deepEqual(G.specProblems(r.spec, pg.ctx), [], words);
    assert.equal(C.check(r.spec, pg).ok, r.question.settle.by !== "couch", words);
  }
  assert.equal(add("x", {}).why, "Say it in a few words");
  assert.match(add("Who wins", { answer: "choice", options: ["One"] }).why, /Two to/);
  assert.match(add("Cries", { by: "research", moment: "cried" }).why, /add it as a moment first/);
  assert.match(add("Who wins", { answer: "choice", options: ["A", "B"], by: "research", moment: "idolPlayed" }).why, /not your own choices/);
  assert.match(add("Lasts", { answer: "overUnder", unit: "hours" }).why, /counts in/);
  // Two own questions in different words both go in; the same words twice open the first.
  const one = add("Does someone cry", {});
  assert.equal(C.addOwnQuestion(one.spec, "Does someone quit", {}, pg).added, true);
  assert.equal(C.addOwnQuestion(one.spec, "Does someone cry", {}, pg).added, false);
  // Our check: the couch's word is one answer, never one for each person; a unit only on a count.
  const at = (q) => G.specProblems({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [q] }, pg.ctx).map((p) => p.at);
  const own = cases[1] && add("Does someone cry", {}).question;
  assert.ok(at({ ...own, each: "person" }).includes("ask[0].each"));
  assert.deepEqual(at({ ...own, unit: "minutes" }), ["ask[0].unit"]);
  assert.deepEqual(at({ ...own, beat: { by: "bot" } }), ["ask[0].beat"]);
});

test("grading by the couch's word: known once settled, waiting until then", () => {
  const q = (x) => G.fullQuestion(x);
  const base = { id: "own1", ask: "The challenge lasts?", own: true, points: 2, asked: "each", settle: { by: "couch" } };
  const OU = { ...base, answer: "overUnder", line: 45.5, unit: "minutes" };
  const YN = { ...base, id: "own2", answer: "yesNo" };
  const WHO = { ...base, id: "own3", answer: "person" };
  const ONCE = { ...base, id: "own4", answer: "yesNo", asked: "once" };
  const facts = { from: 1, to: null, over: false, episodes: new Map([[1, { out: [], events: new Map() }]]), names: new Map(), couch: new Map([["own1|1", { answer: 47 }], ["own2|1", { answer: "no" }], ["own3|1", { answer: "c1" }], ["own2|2", { void: true }], ["own4|0", { answer: "yes" }]]) };
  const v = (x, n) => G.verdictOf(q(x), n, facts);
  assert.deepEqual(v(OU, 1), { state: "known", right: [], value: 47 });
  assert.deepEqual(Object.fromEntries(G.pointsFor(q(OU), v(OU, 1), [{ playerId: "ann", answer: "over" }, { playerId: "bo", answer: "under" }], facts)), { ann: 2 });
  assert.deepEqual(v(YN, 1).right, ["no"]);
  assert.deepEqual(v(WHO, 1).right, ["c1"]);
  assert.deepEqual(v(YN, 2), { state: "off", why: "The couch didn't settle it" });
  assert.deepEqual(v(YN, 3), { state: "waiting" });
  assert.deepEqual(v(ONCE, 0).right, ["yes"], "asked once: its one window");
  assert.deepEqual(G.verdictOf(q(OU), 1, { ...facts, couch: undefined }), { state: "waiting" }, "no word read: waits");
});
