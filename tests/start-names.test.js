// A game's name is what it asks, on every show (Start a game's wall, read on real seasons, 2026-12-26: "Who's going home" on Below Deck asked who did an act for the guests). On a show whose
// results don't say who goes home: that kind is off, and nothing else says "goes home". One episode's over or under has one episode's number. The show's calls say how many there are. No server.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const { libraryRulebook } = require("../src/lib/game/formats/library/index.js");
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const { asksOf } = jiti("../src/lib/game/game-board.ts");
const { stepsOf } = jiti("../src/lib/game/game-steps.ts");
const { askWords } = jiti("../src/new/couch/ready/ready.ts");

const page = (id, show) => C.pageFacts({ ...contextOf({ blocks: libraryRulebook(id).blocks, aliases: null }), show }, { show });
const VOTED = page("big-brother", "Big Brother");
/** The same season, if nobody were ever voted out of it. */
const NOBODY_OUT = { ...VOTED, show: "Below Deck", results: false };
const specOf = (id, pg, to = null) => C.baseSpec(C.baseById(id), { from: 3, to }, pg);
const stateOf = (id, pg) => C.galleryFor(pg).find((v) => v.id === id).state;

test("Who's going home is there where somebody does, and off where nobody's voted out", () => {
  assert.equal(stateOf("out", VOTED), "plays");
  assert.equal(stateOf("out", NOBODY_OUT), "off");
  assert.equal(specOf("out", VOTED).ask[0].ask, "Who goes home?");
});
test("nothing else on a show like that asks who goes home", () => {
  for (const b of C.BASES.filter((x) => x.spec && !x.noScreen && stateOf(x.id, NOBODY_OUT) === "plays"))
    for (const to of [null, 3]) for (const q of C.baseSpec(b, { from: 3, to }, NOBODY_OUT).ask ?? []) assert.doesNotMatch(String(q.ask), /goes home/, `${b.id}: ${q.ask}`);
  assert.equal(specOf("majority", NOBODY_OUT).ask[0].ask, "Who has the best episode? Pick who most of us will");
  assert.equal(specOf("majority", VOTED).ask[0].ask, "Who goes home? Pick who most of us will");
});
test("one episode's over or under is a small number, a season's is the season's", () => {
  const [one, all] = [specOf("overunder", VOTED, 3).ask[0], specOf("overunder", VOTED).ask[0]];
  assert.deepEqual([one.line, all.line], [1.5, 6.5]);
  assert.match(one.ask, /over or under 1\.5/);
  assert.doesNotMatch(one.ask, /6\.5|this season/);
});
test("an over or under's first tap asks how many", () => {
  const say = (ask) => askWords({ kind: "question", id: "x", ask, answer: "overUnder" }, "Episode 3", "castaways", "in");
  assert.equal(say("Defeated a Mercenary: over or under 1.5 times?"), "Defeated a Mercenary: how many times?");
  assert.equal(say("Idols played this season: over or under 6.5?"), "Idols played this season: how many?");
  assert.equal(say("Who goes home?"), "Who goes home?");
});
test("the show's calls are two calls, and a week's sheet is a new one", () => {
  assert.deepEqual(asksOf({ preset: "weekly-calls" }).map((q) => q.says), ["Two calls"]);
  assert.deepEqual(asksOf(specOf("calls", VOTED)).map((q) => q.says), ["Two calls"]);
  assert.ok(asksOf(specOf("props", VOTED)).some((q) => q.says === "A new sheet"));
});
test("a question asked once is one guess, not one each episode", () => {
  const first = (id) => String(stepsOf(specOf(id, VOTED), { part: "episode" })[0]);
  assert.equal(first("overunder"), "One guess");
  assert.equal(first("out"), "One guess each episode");
  assert.doesNotMatch(first("bootorder"), /each/);
  assert.doesNotMatch(first("pairs"), /each/);
});
