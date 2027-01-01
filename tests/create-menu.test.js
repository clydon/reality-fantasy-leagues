// Which kinds of game a show has at Start a game, and what each is called and says of itself (src/lib/game/start-gallery/menu.js), on Survivor 51's page from the game-words fixture and other
// shows' own rulebooks. No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const verdict = new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v.state]));
const show = { bases: C.BASES, state: (id) => verdict.get(id) };

// The gallery pass (docs/design-round/gallery-pass-shape.md; the user took every verdict, 2026-12-20: "take them all").
test("the gallery pass: every base is a tile, an option or moved out, once; 14 tiles and a story's own, 35 options and Call the finale early", () => {
  const placed = [...M.TILES, ...Object.keys(M.FOLDS), ...Object.keys(M.MOVED)];
  assert.equal(M.TILES.length, 15, "the 14, and What happens next? (a story's: docs/PLAN-story-games.md)");
  assert.equal(Object.keys(M.FOLDS).length, 38, "the 35, Call it early (short games), Who's going home and Pick a few (the wall)");
  assert.equal(new Set(placed).size, placed.length, "never placed twice");
  assert.deepEqual(new Set(placed), new Set(C.BASES.map((b) => b.id)), "every base placed");
  for (const f of Object.values(M.FOLDS)) assert.ok(M.TILES.includes(f.into), `${f.as} folds into a tile`);
  for (const [id, home] of Object.entries(M.MOVED)) assert.ok(["watch", "tonight", "dropped"].includes(home), id);
});

test("the gallery pass: a folded option's recipe is its own base's spec, unchanged (typing it still makes the same game)", () => {
  for (const id of Object.keys(M.FOLDS)) {
    const b = C.baseById(id);
    if (verdict.get(id) !== "plays") continue;
    const s = C.baseSpec(b, { from: pg.from, to: null }, pg);
    assert.ok(s && C.check(s, pg).ok, `${id} plays from its own recipe`);
  }
});

// Each show's page from its own rulebook (contextOf), as Start a game reads it.
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const Samples = require("./fixtures/rulebook-samples.js");

test("a show whose results don't say who goes home asks about its own moments: a sheet, bets and playing together, never the same moment twice", () => {
  const page = C.pageFacts({ ctx: { ...contextOf({ blocks: Samples.belowDeck, aliases: {} }), show: "the show", couch: 4 }, pack: { cast: [], episodes: { aired: 3, next: { number: 4 }, total: 12 } } });
  for (const id of ["sheet", "bank", "double", "pot", "jackpot", "coop"]) {
    const s = C.baseSpec(C.baseById(id), { from: 4, to: null }, page);
    assert.ok(C.check(s, page).ok, `${id}: ${C.check(s, page).problems}`);
    const about = s.ask.map((q) => q.settle.moment).filter(Boolean);
    assert.ok(!s.ask.some((q) => q.settle.by === "results"), id);
    assert.equal(new Set(about).size, about.length, `${id}: ${about}`);
    assert.doesNotMatch(s.ask[0].ask, /Who does it:/, id);
  }
  // The stake, the split and the rollover are the kind's own still; a call on who wins has nothing to stand in for it.
  assert.equal(C.baseSpec(C.baseById("pot"), { from: 4, to: null }, page).ask[0].share, "split");
  assert.equal(C.baseSpec(C.baseById("jackpot"), { from: 4, to: null }, page).ask[0].rollover, true);
  assert.equal(C.galleryFor(page, { from: 4, to: null }).find((x) => x.id === "seasonpred").state, "off");
  // Survivor's own is as it was.
  assert.equal(C.baseSpec(C.baseById("sheet"), { from: pg.from, to: null }, pg).ask[0].ask, "Who goes home?");
});

test("every kind is in one group, once, with a line that fits under its picture", () => {
  const all = M.KIND_GROUPS.flatMap((g) => g.kinds);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...M.TILES, ...Object.keys(M.FOLDS)].filter((id) => !all.includes(id)), []);
  for (const id of all) assert.ok(M.KIND_LINES[id] && M.KIND_LINES[id].length <= 16, `${id}: ${M.KIND_LINES[id]}`);
  assert.deepEqual(M.kindGroups(show).map((g) => g.id), ["team", "each", "bets", "season", "twist"]);
});

test("Call the finale early taken off: a call locks as the game starts again, unless it opens late or is worth more early", () => {
  const s = C.baseSpec(C.baseById("seasonpred"), { from: pg.from, to: null }, pg);
  const back = C.dropChange(C.applyChange(s, "callearly", pg), "callearly", pg);
  const says = (x) => C.check(x, pg).rules.find((r) => /^Change your answers/.test(r));
  assert.equal(says(back), says(s));
  assert.ok(back.ask.every((q) => q.early === undefined && q.closes !== "finale"));
  const seal = C.baseSpec(C.baseById("seal"), { from: pg.from, to: null }, pg);
  const sealed = C.dropChange(C.applyChange(seal, "callearly", pg), "callearly", pg);
  assert.equal(sealed.ask[0].closes, "finale", "worth more early needs the finale's lock");
  assert.ok(C.check(sealed, pg).ok);
});
