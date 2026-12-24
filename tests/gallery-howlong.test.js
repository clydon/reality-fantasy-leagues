// The gallery pass, How long up front (docs/design-round/gallery-pass-shape.md G2; the user, 2026-12-20: "It could come up as the
// show is about to end so you make a one episode game, or maybe 2-3 episodes"): the runs a show's first view offers and the one
// preset, from where the season is. Pure (src/new/couch/gallery-bold/model.ts howLongOf, read through jiti). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { howLongOf, lengthId, lengthsOf, earlyFits, askedRun, tileRun, savedLength, stretchLine, lockWords } = jiti("../src/new/couch/gallery-bold/model.ts");
const { clockFor } = jiti("../src/new/clock.ts");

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

test("How long wins over the door that opened Start a game on a show; a sport's door keeps its next game", () => {
  const show = { ...at(6, 13), sport: false };
  assert.deepEqual(askedRun({ door: "next", howLong: "next" }, show), { from: 6, to: 6 }, "the door's, until How long is tapped");
  assert.deepEqual(askedRun({ door: "next", howLong: "rest" }, show), { from: 6, to: null }, "To the finale tapped");
  assert.equal(askedRun({ door: "next", howLong: "next", span: { from: 6, to: null } }, show), null, "a tile or a way names its own run");
  assert.equal(askedRun({ door: null, howLong: null }, show), null, "nothing asked: the game's usual length");
  const sport = { ...show, sport: true };
  assert.deepEqual(askedRun({ door: "next", howLong: null, span: { from: 6, to: null } }, sport), { from: 6, to: 6 });
  assert.equal(askedRun({ door: "season", howLong: null }, sport), null);
});

test("finale week: every tile that can play the finale is offered on it, Season predictions among them, still said as the finale", () => {
  const C = require("../src/lib/game/start-gallery/index.js");
  const M = require("../src/lib/game/start-gallery/menu.js");
  const page = JSON.parse(JSON.stringify(require("./fixtures/game-words/small-ask.json").pages.s51));
  page.pack.episodes = { aired: 12, next: { number: 13 }, total: 13 };
  const pg = C.pageFacts(page);
  const input = { ...at(13, 13), sport: false, stages: [], playoffs: null, pg };
  const run = howLongOf(input).options[0].span;
  // (Rotating host waits for its host's screen: start-gallery/no-screen.js.)
  const off = M.TILES.filter((id) => !C.baseById(id).noScreen).filter((id) => {
    const b = C.baseById(id);
    const s = C.baseSpec(b, tileRun(b.spec, run, input), pg);
    return !(s && C.check(s, pg).ok);
  });
  assert.deepEqual(off, ["h2h"], "only Head-to-head needs more episodes");
  assert.deepEqual(tileRun(C.baseById("pool").spec, run, input), run, "a game the finale doesn't settle keeps the one episode");
  assert.deepEqual(tileRun(C.baseById("seasonpred").spec, { from: 6, to: 6 }, at(6, 13)), { from: 6, to: 6 }, "one episode mid-season still can't hold it");
  assert.equal(stretchLine({ from: 13, to: null }, input), "Just the finale");
  assert.equal(stretchLine({ from: 6, to: null }, { ...input, from: 6 }), "Episode 6 to the finale");
  assert.equal(lengthsOf(null, input, C).find((l) => l.id === "rest").label, "The finale");
});

test("a Next 3 game is saved as a few episodes, never the season", () => {
  const input = { ...at(6, 13), playoffs: null };
  assert.equal(savedLength({ from: 6, to: 8 }, input), "few");
  assert.equal(savedLength({ from: 6, to: { phase: "merged" } }, input), "few");
  assert.equal(savedLength({ from: 6, to: 6 }, input), "one");
  assert.equal(savedLength({ from: 6, to: null }, input), "season");
});

// December 24, 2026: a week's picks said "tonight 8:15 PM tonight", and a show at eight would have said "tonight PM tonight".
test("a lock today says its day once: tonight from five, today before, on a show and on a sport's pages", () => {
  const day = (days, h, m = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  for (const sport of [false, true]) {
    clockFor(sport);
    assert.equal(lockWords(day(0, 20)), "8 PM tonight");
    assert.equal(lockWords(day(0, 20, 15)), "8:15 PM tonight");
    assert.equal(lockWords(day(0, 13)), "1 PM today");
    assert.match(lockWords(day(3, 20)), /^[A-Z][a-z]{2} 8 PM$/);
  }
  clockFor(false);
  assert.equal(lockWords(null), null);
});
