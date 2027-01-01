// The catalog's "Who scores each week" (start-gallery's size change, BACKLOG 412): each way written as the engine plays it, on
// Survivor 51's page. A game scored by place counts everyone, whatever's asked; one scored by moments counts everyone as its best N
// of N, which reads back as everyone counting (and hides "How many of them"). Before, the segment wrote { all: true } for a game
// scored by moments and a lineup for one scored by place, games our check refuses, through anything that set it (an AI's order,
// Make it...). No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const size = C.CHANGES.find((c) => c.id === "size");
const plays = size.controls.find((k) => k.id === "plays");
const many = size.controls.find((k) => k.id === "n");
const gameOf = (id) => C.baseSpec(C.baseById(id), { from: pg.from, to: null }, pg);

test("scored by moments: everyone counts is your best N of N, read back as everyone; the other ways as many as played, or one less than the team", () => {
  for (const id of ["fantasy", "bestball", "guillotine"]) {
    const s = gameOf(id);
    const each = s.get.each;
    const all = C.setControl(s, "size", "plays", "all", pg);
    assert.deepEqual(all.count, { best: each }, id);
    assert.equal(plays.read(all), "all", id);
    assert.equal(many.when(all), false, `${id}: no "How many of them" when everyone counts`);
    assert.ok(C.check(all, pg).ok, `${id}: everyone counting plays`);
    for (const v of ["best", "start"]) {
      const t = C.setControl(s, "size", "plays", v, pg);
      // However many it was: play three, or your best three.
      assert.deepEqual(t.count, plays.read(s) === v ? s.count : { [v]: plays.read(s) === "all" ? each - 1 : s.count.start ?? s.count.best }, `${id} ${v}`);
      assert.equal(plays.read(t), v);
      assert.equal(many.when(t), true);
      assert.ok(C.check(t, pg).ok, `${id} ${v} plays`);
    }
  }
});

test("scored by place: every way counts everyone, the only way such a game plays", () => {
  for (const id of ["outlast", "hat", "reverse"]) {
    const s = gameOf(id);
    for (const v of ["all", "best", "start"]) {
      const t = C.setControl(s, "size", "plays", v, pg);
      assert.deepEqual(t.count, { all: true }, `${id} ${v}`);
      assert.equal(plays.read(t), "all");
      assert.ok(C.check(t, pg).ok, `${id} ${v} plays`);
    }
  }
});
