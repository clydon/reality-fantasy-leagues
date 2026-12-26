// A show's Fantasy draft (start-gallery/bases.json `draft`; the user, 2026-12-25: "retitle pick a few for shows to be fantasy draft too"):
// three people each, picked in turns, nobody shares, everybody drafted scores the show's moments, most points wins, over a season or one
// episode. The same words a sport's has. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const G = require("../src/lib/game/game-spec/index.js");
const S = require("../src/lib/game/state-logic.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const base = C.baseById("draft");

test("it plays on a season and on one episode, and leads Pick a team after Fantasy league and Outlast", () => {
  for (const span of [{ from: pg.from, to: null }, { from: pg.from, to: pg.from }]) {
    const s = C.baseSpec(base, span, pg);
    assert.ok(C.check(s, pg).ok, JSON.stringify(span));
    assert.equal(G.typeOf(s), "active-roster");
    assert.deepEqual([s.get.each, s.get.order, s.get.own, s.count.best, s.score.by, s.rank.by], [3, "snake", "exclusive", 3, "moments", "total"]);
  }
  assert.deepEqual(M.KIND_GROUPS[0].kinds.slice(0, 3), ["outlast", "fantasy", "draft"]);
  assert.deepEqual(M.TILE_GROUPS[0].tiles.slice(0, 4), ["fantasy", "h2h", "outlast", "draft"]);
});

test("the same name on both sides, and Outlast never called fantasy", () => {
  assert.equal(base.name, SP.sportBase("sp-game-draft").name);
  assert.equal(base.name, SP.sportBase("sp-week-draft").name);
  assert.equal(C.baseById("fantasy").name, SP.sportBase("sp-league").name);
  const outlast = C.baseById("outlast");
  assert.doesNotMatch([outlast.name, outlast.plain, outlast.line, outlast.about].join(" "), /fantasy/i);
  assert.equal(G.describeSpec(base.spec, { show: "Survivor" }).short.title, "Fantasy draft");
  assert.equal(G.describeSpec({ ...base.spec, get: { ...base.spec.get, each: 5 } }, { show: "Survivor" }).short.title, "Best Ball", "three of five: your best count");
});

test("everybody drafted scores what they do, and it all adds up", () => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 8; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, base.spec), []);
  s.castaways.forEach((c, i) => { c.ownerIds = i < 3 ? ["ann"] : i < 6 ? ["bo"] : []; });
  for (const n of [1, 2]) S.ensureEpisodeNumber(s, n, false);
  const worth = (type) => S.ActiveRosterLogic.pointsFor(s, type);
  const did = (n, i, type) => assert.ok(S.addScoringEvent(s, s.episodes.find((e) => e.number === n).id, type, s.castaways[i].id), type);
  // Ann's three each do something; one of nobody's does too.
  did(1, 0, "individualImmunity");
  did(1, 1, "idolFound");
  did(1, 2, "idolFound");
  did(2, 0, "idolFound");
  did(1, 7, "individualImmunity");
  did(2, 4, "individualImmunity");
  const total = (who) => S.computeScores(s).find((r) => r.playerId === who).total;
  assert.ok(worth("individualImmunity") > 0 && worth("idolFound") > 0);
  assert.equal(total("ann"), worth("individualImmunity") + 3 * worth("idolFound"));
  assert.equal(total("bo"), worth("individualImmunity"));
});
