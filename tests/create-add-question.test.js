// Creating a game, step B0 (docs/PLAN-create-a-game.md, decision 5): Add a question returns the question it added, so the screen
// opens it with Undo, and never adds a silent duplicate. The catalog's addQuestion on Survivor 51's page (the small ask's fixture):
// every kind the season can settle adds a question our check plays, the same kind twice opens the first, a removed question's number
// is reused without clashing keys, and the most questions stops it with why. No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const gameOf = (id) => C.baseSpec(C.baseById(id), { from: pg.from, to: null }, pg);

test("every kind this season can settle adds a question that plays, and says which it added", () => {
  const kinds = C.questionKindsFor(pg);
  assert.ok(kinds.length >= 10, "a show's kinds, not a sport's");
  assert.ok(kinds.every((k) => !k.sport));
  for (const k of kinds) {
    const s = gameOf("overunder");
    const r = C.addQuestion(s, k.id, pg);
    assert.equal(r.added, true, k.id);
    assert.equal(r.index, s.ask.length, `${k.id}: the new one is last`);
    assert.deepEqual(r.spec.ask[r.index], r.question, k.id);
    assert.equal(s.ask.length + 1, r.spec.ask.length, `${k.id}: the spec it was given is untouched`);
    const v = C.check(r.spec, pg);
    assert.ok(v.ok, `${k.id} plays: ${v.problems[0] || v.waits[0] || ""}`);
  }
});

test("the same question twice isn't added again: the one there is returned to open", () => {
  const s = gameOf("overunder");
  const one = C.addQuestion(s, "out", pg);
  const two = C.addQuestion(one.spec, "out", pg);
  assert.equal(two.added, false);
  assert.equal(two.index, one.index);
  assert.equal(two.spec, one.spec, "nothing changed");
  assert.equal(two.why, "Already asked");
});

test("a question taken off leaves its number free, and keys never clash", () => {
  let s = gameOf("overunder");
  const a = C.addQuestion(s, "out", pg);
  const b = C.addQuestion(a.spec, "who", pg);
  s = { ...b.spec, ask: b.spec.ask.filter((q) => q.id !== a.question.id) };
  const c = C.addQuestion(s, "happens", pg);
  const ids = c.spec.ask.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, ids.join());
});

test("past the most questions nothing is added, and why is said", () => {
  let s = gameOf("overunder");
  const kinds = C.questionKindsFor(pg).map((k) => k.id);
  for (let i = 0; s.ask.length < 12 && i < kinds.length; i++) s = C.addQuestion(s, kinds[i], pg).spec;
  assert.equal(s.ask.length, 12);
  const fresh = kinds.find((id) => !s.ask.some((q) => q.id.endsWith(`-${id}`)));
  const r = C.addQuestion(s, fresh, pg);
  assert.equal(r.added, false);
  assert.match(r.why, /up to 12/);
});

test("a kind the season can't settle, or none at all, adds nothing", () => {
  const s = gameOf("overunder");
  assert.equal(C.addQuestion(s, "nope", pg).added, false);
  assert.equal(C.addQuestion(s, "side", { ...pg, sport: false, needs: undefined }).added, true, "a sport's kind is offered only on a sport, but adding it by id still works");
  const noVotes = { ...pg, votes: false };
  assert.equal(C.questionKindsFor(noVotes).some((k) => k.id === "split"), false);
  assert.match(C.addQuestion(s, "split", noVotes).why, /can't settle/);
});
