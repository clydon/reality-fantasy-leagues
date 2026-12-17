// Which games need their season's people (game-spec's needsPeople; docs/PLAN-settle-once.md step 1): a game that doesn't is stored and
// sent without them (db.ts storedWithoutPeople, game-view.ts). Wrong one way, a game loses people it names; so every kind not known to
// need nobody keeps them. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const Spec = require("../src/lib/game/game-spec/index.js");
const Gallery = require("../src/lib/game/start-gallery/index.js");
const SPORTS = require("../src/lib/game/start-gallery/sports.json").bases;

const side = { id: "winner", ask: "Who wins?", answer: "side", points: 1, settle: { by: "final", take: "winner" } };
const ou = { id: "ou", ask: "Over or under?", answer: "overUnder", line: 44.5, points: 1, settle: { by: "final", take: "total" } };
const call = { id: "call", ask: "The next drive?", answer: "choice", options: ["Touchdown", "Field goal", "Punt", "Turnover"], points: 1, settle: { by: "final", take: "call" } };
const margin = { id: "margin", ask: "By how many?", answer: "number", points: 1, settle: { by: "final", take: "margin" } };
const questions = (...ask) => ({ spec: 1, get: { by: "none" }, score: { by: "answers" }, ask });

test("a game whose every question its game settles needs nobody: who wins, a call, a total, a margin", () => {
  for (const ask of [[side], [ou], [call], [side, margin], [{ ...side, each: "game" }], [{ ...ou, each: "game" }]]) assert.equal(Spec.needsPeople(questions(...ask)), false, JSON.stringify(ask));
});

test("anything that names, holds, counts or filters people needs them, and so does anything it doesn't know", () => {
  const person = { id: "top", ask: "Who scores most?", answer: "person", points: 1, from: "cast", settle: { by: "stat", take: "most" } };
  const cases = {
    "a person answer": questions(side, person),
    "a stat about someone": questions({ ...ou, settle: { by: "final", take: "total", of: ["c_x"] } }),
    "a question about each person": questions({ ...ou, each: "person" }),
    "settled by the season's results": questions({ ...side, answer: "yesNo", settle: { by: "moment", take: "happened", moment: "idolPlayed" } }),
    "a draft": { preset: "outlast" },
    "a lineup": { preset: "active-roster" },
    "a pick each week": { preset: "survival-pool" },
    "a kind of answer it doesn't know": questions({ ...side, answer: "somethingNew" }),
    "a settle it doesn't know": questions({ ...side, settle: { by: "final", take: "somethingNew" } }),
    nothing: null,
  };
  for (const [what, spec] of Object.entries(cases)) assert.equal(Spec.needsPeople(spec), true, what);
});

test("the sports gallery: its Pick'ems and its totals need nobody; its drafts, props and banks do", () => {
  const verdict = Object.fromEntries(SPORTS.filter((b) => b.spec).map((b) => [b.id, Spec.needsPeople(b.spec)]));
  for (const id of ["sp-pickem", "sp-confidence", "sp-h2h-pickem", "sp-ou", "sp-totals", "sp-margin"]) assert.equal(verdict[id], false, id);
  for (const id of ["sp-props", "sp-bank", "sp-parlay", "sp-scorer-pool", "sp-hr-pool", "ev-top"]) assert.equal(verdict[id], true, id);
});

test("every show's base needs its people", () => {
  const shows = Gallery.BASES.filter((b) => b.spec);
  assert.ok(shows.length > 10);
  for (const b of shows) assert.equal(Spec.needsPeople(b.spec), true, b.id);
});

// A game that names nobody is saved without its people only while nothing in it points at one of them (db.ts; scripts/slim-rosters.js):
// StateLogic.peopleNamedIn, castawayInUse for everyone at once. Wrong one way, a pick or an owner would point at someone who's gone.
test("a game written without its people still points at one when an id of theirs is anywhere in it, or one has an owner", () => {
  const StateLogic = require("../src/lib/game/state-logic.js");
  const people = [{ id: "c_ab12cd3", ownerIds: [] }, { id: "c_zz9", ownerIds: [] }];
  const named = (json, list = people) => StateLogic.peopleNamedIn(json, list);
  assert.equal(named(JSON.stringify({ castaways: [], episodes: [{ picks: { p_1: "c_ab12cd3" } }] })), true, "a pick");
  assert.equal(named(JSON.stringify({ notes: { c_zz9: 2 } })), true, "a key");
  assert.equal(named(JSON.stringify({ line: "c_ab12cd3:Josh Allen" })), true, "inside a longer string");
  assert.equal(named(JSON.stringify({ line: "c_ab12cd3x" })), true, "run into other letters");
  assert.equal(named(JSON.stringify({ castaways: [], episodes: [{ picks: { p_1: "c_other12" } }], tribes: [{ id: "t_ab12cd3" }] })), false, "someone else, a group");
  assert.equal(named("{}", [{ id: "c_q", ownerIds: ["p_1"] }]), true, "an owner");
  assert.equal(named(JSON.stringify({ a: "c_ab12cd3" }), []), false, "nobody");
});
