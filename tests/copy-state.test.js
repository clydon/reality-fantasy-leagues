// A league's state copied person by person (src/lib/game/copy-state.js): the same as structuredClone gives, sharing nothing with what
// it was copied from, so a cached state can't be changed through a caller's copy.
const test = require("node:test");
const assert = require("node:assert/strict");
const { copyState } = require("../src/lib/game/copy-state.js");

const state = () => ({
  settings: { showId: "nfl", wikiSeason: 3, game: { ask: [{ id: "q1", of: ["a", "b"] }] } },
  castaways: [
    { id: "c1", name: "One", status: "active", ownerIds: ["p1", "p2"], exitEpisodeId: null, replenishClaimed: false },
    { id: "c2", name: "Two", status: "active", ownerIds: [], photoUrl: "x", history: [{ ep: 1, tribes: ["t1"] }], props: { job: "Chef" } },
  ],
  episodes: [{ number: 1, results: { out: ["c1"] } }],
  players: [{ id: "p1", name: "Alex" }],
});

/** Every object in `a` that is also, the same one, in `b`. */
function shared(a, b) {
  const seen = new Set();
  const walk = (v, fn) => {
    if (!v || typeof v !== "object") return;
    fn(v);
    Object.values(v).forEach((x) => walk(x, fn));
  };
  walk(a, (v) => seen.add(v));
  let n = 0;
  walk(b, (v) => (n += seen.has(v) ? 1 : 0));
  return n;
}

test("a copy equals structuredClone's, keys in the same order", () => {
  const s = state();
  assert.deepEqual(copyState(s), structuredClone(s));
  assert.equal(JSON.stringify(copyState(s)), JSON.stringify(s));
});

test("a copy shares nothing with the state, a person's lists and objects included", () => {
  const s = state();
  assert.equal(shared(s, copyState(s)), 0);
});

test("changing a copy leaves the state alone", () => {
  const s = state();
  const was = JSON.stringify(s);
  const c = copyState(s);
  c.castaways[0].ownerIds.push("p3");
  c.castaways[0].status = "eliminated";
  c.castaways[1].history[0].tribes.push("t2");
  c.castaways[1].props.job = "Deckhand";
  c.castaways.pop();
  c.settings.game.ask[0].of.pop();
  c.episodes.push({ number: 2 });
  assert.equal(JSON.stringify(s), was);
});

test("a state with no roster, and no state, copy as structuredClone does", () => {
  for (const s of [{ settings: {}, players: [] }, { castaways: null }, {}, null, undefined]) assert.deepEqual(copyState(s), structuredClone(s));
});

// copyJson: the spoiler guard's copies (state-logic.js viewThrough, viewAt; game-view.ts openLate) were JSON.parse(JSON.stringify(state)).
const { copyJson } = require("../src/lib/game/copy-state.js");

test("copyJson gives back what JSON's round trip gives, undefined, functions, dates and numbers that aren't finite included", () => {
  const odd = () => ({
    settings: { a: undefined, f: () => 1, d: new Date(Date.UTC(2026, 11, 17)), n: NaN, i: Infinity, list: [1, undefined, () => 2, NaN] },
    castaways: [
      { id: "c1", name: "One", gone: undefined, f: () => 1, ownerIds: ["p1"], at: new Date(Date.UTC(2026, 0, 2)), score: NaN, nested: { x: undefined, y: [undefined] } },
      null,
      { id: "c2", toJSON: () => ({ id: "c2", as: "json" }) },
    ],
    episodes: [{ number: 1 }],
    missing: undefined,
  });
  assert.deepEqual(copyJson(odd()), JSON.parse(JSON.stringify(odd())));
  assert.equal(JSON.stringify(copyJson(odd())), JSON.stringify(odd()));
  assert.deepEqual(copyJson(state()), JSON.parse(JSON.stringify(state())));
});

test("copyJson shares nothing with the state", () => {
  const s = state();
  const c = copyJson(s);
  assert.equal(shared(s, c), 0);
  c.castaways[0].ownerIds.push("p9");
  assert.deepEqual(s.castaways[0].ownerIds, ["p1", "p2"]);
});

test("the rules a game plays by are the same ones in every copy, the rest of its settings its own, the keys in order", () => {
  const s = { ...state(), settings: { showId: "the-traitors", rulebook: { id: "r", version: 2, data: { events: [{ id: "murder" }] }, reader: "traitors" }, showFormatData: null, game: { ask: [{ id: "q1" }] }, wikiSeason: 3 } };
  for (const copy of [copyState, copyJson]) {
    const c = copy(s);
    assert.equal(c.settings.rulebook, s.settings.rulebook);
    assert.equal(shared({ ...s, settings: s.settings.game }, { ...c, settings: c.settings.game }), 0);
    assert.equal(JSON.stringify(c), JSON.stringify(s));
    c.settings.rulebook = { data: {} };
    assert.equal(s.settings.rulebook.version, 2, "replacing them in a copy leaves the state's");
  }
});

test("a value copied by hand is structuredClone's, dates, maps, undefined and odd keys included", () => {
  const { copyValue } = require("../src/lib/game/copy-state.js");
  const odd = { a: undefined, b: [undefined, null, NaN, -0, { c: "" }], d: new Date(5), m: new Map([["k", { x: 1 }]]), n: Object.assign(Object.create(null), { y: [1] }), p: JSON.parse('{"__proto__":{"z":1},"q":2}') };
  const c = copyValue(odd);
  assert.deepEqual(c, structuredClone(odd));
  assert.equal(shared(odd, c), 0);
  assert.ok(Object.hasOwn(c.p, "__proto__"));
  assert.throws(() => copyValue({ f: () => 1 }), "a state holds no functions: said, as structuredClone says it");
});
