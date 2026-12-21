// The gallery pass, How long up front (docs/design-round/gallery-pass-shape.md G2; the user, 2026-12-20: "It could come up as the
// show is about to end so you make a one episode game, or maybe 2-3 episodes"): the runs a show's first view offers and the one
// preset, from where the season is. Pure (src/new/couch/gallery-bold/model.ts howLongOf, read through jiti). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { howLongOf, lengthId, earlyFits } = jiti("../src/new/couch/gallery-bold/model.ts");

const at = (from, total) => ({ from, total, ep: "episode", eps: "episodes", names: null, listed: [{ number: from, airAt: "2026-12-24T01:00:00Z" }] });
const ids = (h) => h.options.map((o) => o.id);

test("early in the season: the whole run preset, said 'Whole season' before the second episode, and Next 3 offered", () => {
  const h = howLongOf(at(1, 13));
  assert.deepEqual(ids(h), ["next", "few", "rest"]);
  assert.equal(h.preset, "rest");
  assert.equal(h.options[2].label, "Whole season");
  assert.equal(h.options[2].line, "Episode 1 to the finale · 13 episodes");
  assert.deepEqual(h.options[1].span, { from: 1, to: 3 });
  assert.equal(howLongOf(at(6, 13)).options[2].label, "To the finale");
});

test("with three left: the last three preset ('Last 3'), and no Next 3 that would be the same run", () => {
  const h = howLongOf(at(6, 8));
  assert.deepEqual(ids(h), ["next", "rest"]);
  assert.equal(h.preset, "rest");
  assert.equal(h.options[1].label, "Last 3");
  assert.deepEqual(h.options[1].span, { from: 6, to: null });
});

test("finale week: just the finale, alone (no control to set)", () => {
  const h = howLongOf(at(13, 13));
  assert.deepEqual(ids(h), ["next"]);
  assert.equal(h.preset, "next");
  assert.match(h.options[0].line, /^Just the finale/);
});

test("a season of unknown length: all three, the whole run preset", () => {
  const h = howLongOf(at(4, null));
  assert.deepEqual(ids(h), ["next", "few", "rest"]);
  assert.equal(h.options[2].line, "Episode 4 to the finale");
});

test("the base screen reads the first view's Next 3 as its own length", () => {
  assert.equal(lengthId({ from: 6, to: 8 }, { from: 6, playoffs: null }), "few");
  assert.equal(lengthId({ from: 6, to: 6 }, { from: 6, playoffs: null }), "next");
});

test("Call the finale early on a run no longer than its lock: a call made before the game starts (BACKLOG 617)", () => {
  const spec = { ask: [{ id: "w", ask: "Who wins?", asked: "once", closes: "finale", early: 2 }, { id: "o", ask: "Other", asked: "once" }] };
  // Three left from Ep 6 (a season of 8), early 2: the lock is the game's first, so it's said and kept as before it starts.
  const fit = earlyFits(spec, { from: 6, to: null }, 8);
  assert.deepEqual(fit.ask[0], { id: "w", ask: "Who wins?", asked: "once" });
  assert.equal(fit.ask[1], spec.ask[1]);
  // More left than the lock needs: unchanged; a run that ends before the finale, or a season of unknown length: unchanged.
  assert.equal(earlyFits(spec, { from: 6, to: null }, 13), spec);
  assert.equal(earlyFits(spec, { from: 6, to: 8 }, 8), spec);
  assert.equal(earlyFits(spec, { from: 6, to: null }, null), spec);
});
