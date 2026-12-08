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
