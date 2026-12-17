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
