// What each kind of show leads with in Start a game and on the Games page (src/lib/game/start-gallery/leads.js), by how the show goes and never its name. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const createJiti = require("jiti");
const C = require("../src/lib/game/start-gallery/index.js");
const W = require("../src/lib/game/start-gallery/wall.js");
const { leadsOf } = require("../src/lib/game/start-gallery/leads.js");
const { usualEpisode } = require("../src/lib/game/formats/rulebook-fits.js");
const { oftenFrom } = createJiti(__filename)("../src/lib/game/show-often.ts");
const F = require("./fixtures/game-words/small-ask.json");

const ids = (x) => x.leads.map((place) => place[0].id);
const page = (o = {}) => {
  const pg = C.pageFacts(F.pages.s51), { couch = 5, often, usual, ...rest } = o;
  return { ...pg, pool: 18, left: 12, ...rest, couch, ctx: { ...pg.ctx, couch, often, usual } };
};
const wallOf = (pg, o = {}) => {
  const span = { from: pg.from, to: o.one ? pg.from : null };
  const by = new Map(C.galleryFor(pg, span).map((v) => [v.id, v]));
  return W.showWall({ bases: C.BASES, state: (id) => by.get(id), leads: C.leadsHere(pg, span), one: o.one, own: true, goes: pg.results, playing: new Set(o.playing) });
};
const on = (w) => w.kinds.map((k) => k.id);

// The table in the notes (shows.md): how often somebody goes, and how many of them score.
const SEEN = { goes: 0.98, scoring: 0.85 }, CONTEST = { goes: 0.85, scoring: 0.27 }, CREW = { goes: 0, scoring: 0.57 };
const often = (x) => ({ seasons: 5, episodes: 60, leave: 1, moments: {}, ...x });

test("where somebody goes home nearly every episode it's who lasts, a pick an episode, then lineups; two picks and head to head where few of them score", () => {
  const a = C.leadsHere(page({ often: often(SEEN) }), { from: 1, to: null });
  assert.deepEqual(ids(a), ["outlast", "picks", "fantasy"]);
  assert.deepEqual(a.leads.map((p) => p[0].why), ["Pick once and forget it", "One pick an episode", "For who can’t get enough"]);
  const b = C.leadsHere(page({ often: often(CONTEST) }), { from: 1, to: null });
  assert.deepEqual(ids(b), ["outlast", "picks", "h2h"]);
  assert.equal(b.leads[1][0].why, "Two picks an episode");
});
test("where nobody does, a draft while there are three people each, two sides once there aren't; betting well down the rest", () => {
  const at = (couch) => C.leadsHere(page({ results: false, pool: 10, couch, often: often(CREW) }), { from: 1, to: null });
  assert.deepEqual(ids(at(3)), ["draft", "picks", "h2h"]);
  assert.deepEqual(ids(at(4)), ["teams", "picks", "h2h"]);
  const { order } = at(4);
  assert.ok(order.indexOf("bank") > order.indexOf("sheet") && order.indexOf("bank") > order.indexOf("hat"));
});
test("starting late it isn't who lasts any more; with two to go or fewer, only what's a game in a night", () => {
  const at = (left) => C.leadsHere(page({ left, often: often(SEEN) }), { from: page().from, to: null });
  assert.deepEqual(ids(at(4)), ["outlast", "picks", "fantasy"]);
  assert.deepEqual(ids(at(3)), ["draft", "picks", "h2h"]);
  assert.deepEqual(ids(at(2)), ["draft", "see"]);
  const night = (o) => ids(C.leadsHere(page({ often: often(SEEN), ...o }), { from: 1, to: 1 }));
  assert.deepEqual(night({ couch: 4 }), ["draft", "see"]);
  assert.deepEqual(night({ couch: 8 }), ["teams", "see"], "not enough to go round");
  assert.deepEqual(night({ couch: 3, pool: 8 }), ["see"], "nor for two sides of them");
});
test("nothing anybody does on it scores: what happens next, each other, a quiz", () => {
  assert.deepEqual(ids(leadsOf({ scores: false })), ["see", "majority", "trivia"]);
  assert.deepEqual(ids(leadsOf({ scores: false, nights: 1 })), ["see", "sip"]);
});
test("a show with no seasons gone by goes by its rules, and gets two picks", () => {
  const at = (usual) => C.leadsHere(page({ usual }), { from: 1, to: null });
  assert.deepEqual(ids(at({ goes: true, scoring: true })), ["outlast", "picks", "fantasy"]);
  assert.deepEqual(ids(at({ goes: true, scoring: false })), ["outlast", "picks", "h2h"]);
  assert.deepEqual(ids(at({ goes: false, scoring: false })), ["draft", "picks", "h2h"]);
  assert.equal(at({ goes: true, scoring: true }).leads[1][0].why, "Two picks an episode");
});
test("its rules: the show sends people home where a part of it is what does; nearly everybody gets something where they all vote on it or are each given a score", () => {
  const out = { id: "out", means: "out", cause: { segment: "vote" } };
  const vote = { id: "vote", often: "everyEpisode", decidedBy: "vote", voters: "cast", onTheLine: "goingHome" };
  assert.deepEqual(usualEpisode({ waysOut: [out], segments: [vote] }), { goes: true, scoring: true });
  assert.deepEqual(usualEpisode({ waysOut: [{ ...out, cause: "ownChoice" }], segments: [] }), { goes: false, scoring: false }, "somebody may quit: that's not the show");
  assert.equal(usualEpisode({ waysOut: [out], segments: [{ ...vote, onTheLine: "atRisk" }] }).scoring, false, "a vote on who's at risk gives most of them nothing");
  assert.equal(usualEpisode({ segments: [{ id: "scores", often: "everyEpisode", decidedBy: "judges", decides: "score", takesPart: "everyone" }] }).scoring, true);
  assert.deepEqual(usualEpisode(null), { goes: false, scoring: false });
});
test("a show on several times a week is counted by the week", () => {
  const DAY = 86_400_000, cast = ["A", "B", "C", "D", "E", "F"];
  const season = (every) => ({
    book: { blocks: { segments: [], twists: [], waysOut: [] } }, cast,
    rows: [3, 6, 9, 12].map((n, i) => ({ n, kind: "elimination", name: cast[i], method: "out", event: "" })), through: 12,
    on: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, Date.UTC(2026, 6, 1) + Math.floor(i / 3) * 7 * DAY + (i % 3) * every * DAY])),
  });
  const three = oftenFrom([season(2)]);
  assert.ok(three.goes < 0.5);
  assert.equal(three.week, 1);
  const pg = page({ often: { ...three, scoring: 0.3 } });
  assert.equal(ids(C.leadsHere(pg, { from: 1, to: null }))[0], "outlast");
  const weekly = season(2);
  weekly.on = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, Date.UTC(2026, 6, 1) + i * 7 * DAY]));
  assert.equal(oftenFrom([weekly]).week, undefined, "once a week, an episode is a week");
  assert.equal(oftenFrom([{ ...weekly, on: undefined }]).week, undefined, "nor where nobody knows when it was on");
});
test("leading is first: every kind that was on the wall still is, once, and says who it's for only where it leads", () => {
  for (const one of [false, true]) {
    const pg = page({ often: often(CONTEST) }), w = wallOf(pg, { one });
    const by = new Map(C.galleryFor(pg, { from: pg.from, to: one ? pg.from : null }).map((v) => [v.id, v]));
    const before = W.showWall({ bases: C.BASES, state: (id) => by.get(id), one, own: true });
    assert.deepEqual([...on(w)].sort(), [...on(before)].sort());
    assert.deepEqual(w.groups, before.groups);
    assert.deepEqual(w.kinds.filter((k) => k.lead).map((k) => k.id), one ? ["draft", "see"] : ["outlast", "picks", "h2h"]);
    assert.ok(w.kinds.slice(0, one ? 2 : 3).every((k) => k.lead));
  }
});
test("one the couch has going already isn't the first of them, and one that can't be played gives its place to the next", () => {
  const pg = page({ often: often(SEEN) });
  assert.deepEqual(on(wallOf(pg, { playing: ["outlast"] })).slice(0, 3), ["picks", "fantasy", "outlast"]);
  const leads = C.leadsHere(pg, { from: 1, to: null });
  const w = W.showWall({ bases: C.BASES, state: (id) => (id === "outlast" ? { state: "off" } : id === "draft" ? { state: "small", need: 2, bots: 1 } : { state: "plays" }), leads });
  assert.deepEqual(on(w).slice(0, 3), ["few", "picks", "fantasy"], "one that plays as it is before one bots would make up");
});
test("an award show's one night keeps its own first: who wins each award", () => {
  const pg = page({ often: undefined });
  const night = { ...pg, results: false, ctx: { ...pg.ctx, awards: true, nominees: true } };
  assert.equal(C.leadsHere(night, { from: 1, to: null }), null);
  for (const one of [false, true]) assert.equal(on(wallOf(night, { one }))[0], "winners");
});
