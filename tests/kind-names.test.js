// One name a kind, everywhere it's said (docs/design-round/game-board-shape.md): the catalogue's own name is the one a game's made with, the wall's and its page's.
// What it was called before still finds it. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const SP = require("../src/lib/game/start-gallery/sports.js");

test("a show's kind has one name: its own, and the way it's folded into another says the same", () => {
  for (const g of M.KIND_GROUPS) for (const id of g.kinds) assert.equal(M.wayName(id) ?? C.baseById(id).name, C.baseById(id).name, id);
});

test("what a kind was called before still finds it", () => {
  const first = (q, bases = C.BASES) => C.searchKnown(q, bases).map((r) => r.base.id);
  for (const [was, id] of [["prediction sheet", "sheet"], ["salary cap", "cap"], ["head-to-head league", "h2h"], ["match the majority", "majority"], ["race to a target", "race"], ["guillotine", "guillotine"], ["stock market", "cap"], ["buy and sell", "cap"], ["on a budget", "cap"], ["daily fantasy", "cap"], ["boot order", "bootorder"], ["together vs the show", "coop"], ["prop bets", "props"]]) assert.equal(first(was)[0], id, was);
  const nfl = SP.SPORT_BASES.map((b) => SP.sportBase(b, "football/nfl"));
  for (const [was, id] of [["prop sheet", "sp-props"], ["winner and margin", "sp-margin"], ["touchdown pool", "sp-scorer-pool"], ["same-game parlay", "sp-parlay"], ["over/under pick'em", "sp-totals"], ["guillotine league", "sp-guillotine"]]) assert.equal(first(was, nfl)[0], id, was);
});

test("where a show and a sport play the same kind, it's called the same", () => {
  const nfl = (id) => SP.sportBase(id, "football/nfl").name;
  for (const [show, sport] of [["bank", "sp-bank"], ["bestball", "sp-bestball"], ["auction", "sp-auction"], ["overunder", "sp-ou"], ["parlay", "sp-parlay"]]) assert.equal(C.baseById(show).name, nfl(sport), show);
});
