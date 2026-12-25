// Creating a game, step B1 (docs/PLAN-create-a-game.md decisions 1, 2, 16, 17): the sheet's chips and squares, and Every kind of
// game, from the catalog's categories and each game's verdict on the season (start-gallery/menu.js). Survivor 51's page from the
// game-words fixture, a sport's from the sports catalog's own rows. No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const verdict = new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v.state]));
const show = { bases: C.BASES, cats: C.CATS, state: (id) => verdict.get(id) };

test("For now on Survivor 51: one game from each of the chips people reach for, leads first, at most five (Your own makes six)", () => {
  const now = M.chipBases("now", show).map((b) => b.id);
  assert.deepEqual(now, ["fantasy", "pool", "overunder", "sheet", "bingo"]);
  assert.ok(now.length <= 5);
  assert.equal(new Set(now).size, now.length, "never one game twice");
});

test("each chip holds only games that play here, its category's leads first; a chip with nothing that plays is left out", () => {
  for (const chip of M.chipsFor(show)) {
    if (chip.n === null) continue;
    const list = M.chipBases(chip.id, show);
    assert.equal(list.length, chip.n, chip.id);
    for (const b of list) assert.equal(verdict.get(b.id), "plays", `${chip.id}: ${b.id}`);
  }
  assert.equal(M.chipBases("fantasy", show)[0].id, "fantasy", "the category's lead first");
  // A season where nothing in Betting plays: its chip goes.
  const noBets = { ...show, state: (id) => (C.BASES.find((b) => b.id === id)?.cat === "bets" ? "off" : verdict.get(id)) };
  assert.ok(!M.chipsFor(noBets).some((c) => c.id === "bets"));
  assert.deepEqual(M.chipsFor(show).map((c) => c.id).slice(0, 1), ["now"]);
  assert.equal(M.chipsFor(show).at(-1).id, "saved");
});

test("a story show (nobody leaves) leads For now with its own leads, and never offers a game that doesn't play", () => {
  const story = M.chipBases("now", { ...show, story: true, state: (id) => (["pool", "lives", "norepeat"].includes(id) ? "off" : verdict.get(id)) });
  assert.ok(!story.some((b) => ["pool", "lives", "norepeat"].includes(b.id)));
  assert.equal(story[1].id, "picks", "Pools' story lead");
});

test("Every kind of game: the catalog's categories, the playing games first and the coming ones dashed after, each game counted once", () => {
  const every = M.everyKind(show);
  assert.ok(!every.some((c) => c.id === "community"));
  const rank = { plays: 0, needs: 1, coming: 2 };
  for (const c of every) {
    const ranks = c.bases.map((b) => rank[verdict.get(b.id)]);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), c.id);
    for (const b of c.bases) assert.ok(b.id in Object.fromEntries(C.BASES.map((x) => [x.id, 1])));
  }
  const count = M.everyCount(show);
  assert.equal(count, C.BASES.filter((b) => verdict.get(b.id) !== "off").length);
});

test("a sport's chips go by how long a game runs: this game, this week, the season", () => {
  const bases = SP.SPORT_BASES;
  const sport = { bases, cats: SP.SPORT_CATS, state: () => "plays", sport: true };
  const ids = (chip) => M.chipBases(chip, sport).map((b) => b.id);
  assert.ok(ids("game").includes("sp-squares"));
  assert.ok(ids("week").includes("sp-week-draft"));
  assert.ok(ids("season").includes("sp-league"));
  for (const b of bases) assert.ok(["game", "week", "season"].some((c) => ids(c).includes(b.id)), `${b.id} (${b.len}) is on a chip`);
});

test("B5 (e-week): a sport's This week holds its week's pick'em and confidence pool beside its one-week games", () => {
  const ids = ["sp-pickem", "sp-confidence", "sp-week-draft", "sp-league"];
  const bases = SP.SPORT_BASES.filter((b) => ids.includes(b.id));
  const sport = { bases, cats: SP.SPORT_CATS, state: () => "plays", sport: true };
  const week = M.chipBases("week", sport).map((b) => b.id);
  assert.ok(week.includes("sp-pickem") && week.includes("sp-confidence") && week.includes("sp-week-draft"), week.join(","));
  assert.ok(!week.includes("sp-league"), "a season league stays The season's");
  assert.ok(M.chipBases("season", sport).some((b) => b.id === "sp-pickem"), "and the season's pick'em stays The season's too");
});

// The gallery pass (docs/design-round/gallery-pass-shape.md; the user took every verdict, 2026-12-20: "take them all").
test("the gallery pass: every base is a tile, an option or moved out, once; 15 tiles, 35 options and Call the finale early", () => {
  const placed = [...M.TILES, ...Object.keys(M.FOLDS), ...Object.keys(M.MOVED)];
  assert.equal(M.TILES.length, 15);
  assert.equal(Object.keys(M.FOLDS).length, 38, "the 35, Call it early (short games), Who's going home and Pick a few (the wall)");
  assert.equal(new Set(placed).size, placed.length, "never placed twice");
  assert.deepEqual(new Set(placed), new Set(C.BASES.map((b) => b.id)), "every base placed");
  for (const f of Object.values(M.FOLDS)) assert.ok(M.TILES.includes(f.into), `${f.as} folds into a tile`);
  for (const [id, home] of Object.entries(M.MOVED)) assert.ok(["watch", "tonight", "dropped"].includes(home), id);
});

test("the gallery pass on Survivor 51: three groups of tiles that play, by how often played; options inside their tile", () => {
  const groups = M.tileGroups(show);
  assert.deepEqual(groups.map((g) => g.id), ["team", "each", "other"]);
  assert.equal(groups[0].bases[0].id, "fantasy", "the most played first");
  for (const g of groups) for (const b of g.bases) assert.ok(M.TILES.includes(b.id), `${g.id}: ${b.id} is a tile`);
  const ways = M.foldsOf("fantasy", show).map((w) => w.base.id);
  assert.ok(ways.includes("guillotine") && ways.includes("auction"), ways.join());
  for (const w of M.foldsOf("bank", show)) assert.equal(verdict.get(w.base.id), "plays", w.base.id);
  assert.equal(M.tileOf("guillotine"), "fantasy");
  assert.equal(M.tileOf("fantasy"), "fantasy");
  assert.equal(M.tileOf("bingo"), null, "moved to the watch along: no tile");
  assert.equal(M.tileOf("twist"), null, "dropped: no tile");
});

test("the gallery pass: a folded option's recipe is its own base's spec, unchanged (typing it still makes the same game)", () => {
  for (const id of Object.keys(M.FOLDS)) {
    const b = C.baseById(id);
    if (verdict.get(id) !== "plays") continue;
    const s = C.baseSpec(b, { from: pg.from, to: null }, pg);
    assert.ok(s && C.check(s, pg).ok, `${id} plays from its own recipe`);
  }
});

// Release 2's review: a series or a talk show has no Prediction sheet or Season predictions (nobody goes home), and lost every question
// game folded into them. Each show's page from its own rulebook (contextOf), as Start a game reads it.
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const { rulebookFor } = require("../src/lib/game/formats/blocks/index.js");
const Samples = require("./fixtures/rulebook-samples.js");
const menuOf = (blocks, aliases = {}) => {
  const page = C.pageFacts({ ctx: { ...contextOf({ blocks, aliases }), show: "the show", couch: 4 }, pack: { cast: [], episodes: { aired: 3, next: { number: 4 }, total: 12 } } });
  const v = new Map(C.galleryFor(page, { from: page.from, to: null }).map((x) => [x.id, x.state]));
  return { bases: C.BASES, state: (id) => v.get(id) };
};
const tilesOf = (o) => M.tileGroups(o).flatMap((g) => g.bases.map((b) => b.id));

test("a tile that can't play here but folds an option that does shows that option in its place, and isn't one of its own ways", () => {
  // (Below Deck's Fantasy league stands for itself: the one moment only the couch can say is left out of its points, never the tile.)
  assert.equal(menuOf(Samples.belowDeck).state("fantasy"), "plays");
  // (A show nobody goes home on has its Prediction sheet since 2026-12-23, asked about its own moments: fitResults.)
  const stand = { belowDeck: ["most"], pluribus: ["most"], snl: ["majority"] };
  for (const [show, want] of Object.entries(stand)) {
    const o = menuOf(Samples[show]);
    const tiles = tilesOf(o);
    assert.equal(o.state("sheet"), show === "snl" ? "off" : "plays", `${show}: a Prediction sheet where research answers who does something`);
    assert.deepEqual(tiles.filter((id) => !M.TILES.includes(id)), want, show);
    for (const id of want) {
      assert.equal(o.state(id), "plays", `${show}: ${id}`);
      assert.equal(M.tileBase(M.tileOf(id), o), null, `${show}: ${id}'s tile isn't one of its ways`);
      assert.ok(M.wayName(id), `${id} has a name of its own`);
    }
    // Every option that plays is on the first view or a way of one that is.
    for (const id of Object.keys(M.FOLDS).filter((x) => o.state(x) === "plays")) assert.ok(tiles.some((t) => M.tileOf(t) === M.tileOf(id)), `${show}: ${id} is reachable`);
  }
});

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

// Rotating host waits for a screen its host can set the questions on (start-gallery/no-screen.js).
const OFFERED = M.TILES.filter((t) => t !== "host");
test("Survivor, The Traitors and The Challenge keep the tiles they had: thirteen (no secret roles on The Challenge, so no Secret Traitors), no option standing in", () => {
  assert.deepEqual(tilesOf(show), OFFERED, "Survivor 51");
  for (const id of ["survivor", "traitors", "challenge"]) {
    const r = rulebookFor(id);
    assert.deepEqual(tilesOf(menuOf(r.blocks, r.aliases)), id === "challenge" ? OFFERED.filter((t) => t !== "traitors") : OFFERED, id);
  }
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
