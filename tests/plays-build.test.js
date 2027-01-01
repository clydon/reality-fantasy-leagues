// What note 1221 changed in a new game (docs in scripts/dev-test/plays-well.js, which measured them): each kind as Start a game makes it, on a show with a merge, one without and one nobody's voted out of. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const C = require("../src/lib/game/start-gallery/index.js");
const Seq = require("../src/lib/game/sequence/index.js");
const Samples = require("./fixtures/rulebook-samples.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const { savers } = jiti("../src/lib/game/finale-need.ts");

const Race = require("../src/lib/game/formats/library/the-amazing-race.rulebook.json");
const GOES = Race.blocks ?? Race;
const BOOT = [{ id: "a", name: "Groups", starts: { type: "episode", n: 1 }, changes: [] }];
const MERGE = [...BOOT, { id: "m", name: "All as one", starts: { type: "announced" }, changes: ["groupsEnd", "juryStarts"] }];
const FINAL = [...BOOT, { id: "f", name: "The Final", starts: { type: "announced" }, changes: ["segmentsChange"] }];
/** A season of `cast` people, `couch` of you, `total` episodes, before the first. */
const page = ({ blocks = GOES, phases, couch = 4, cast = 18, total = 14, bots } = {}) => ({
  ...C.pageFacts({
    ctx: { ...contextOf({ blocks: phases ? { ...blocks, season: { ...blocks.season, phases } } : blocks, aliases: {} }), show: "the show", couch },
    pack: { cast: Array.from({ length: cast }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), stillIn: cast, episodes: { aired: 0, next: { number: 1 }, total } },
  }),
  ...(bots ? { bots } : {}),
});
const made = (id, pg, span = { from: 1, to: null }) => {
  const s = C.baseSpec(C.baseById(id), span, pg);
  const v = C.check(s, pg);
  assert.ok(v.ok, `${id}: ${v.problems}`);
  return s;
};

test("Out of a hat deals everybody out, as many each as there are; one show nobody's voted out of, for what they do", () => {
  for (const [couch, each] of [[2, 9], [3, 6], [6, 3], [12, 1]]) assert.equal(made("hat", page({ couch })).get.each, each, `${couch} of you`);
  assert.equal(made("hat", page({ couch: 1, bots: 1 })).get.each, 9, "a computer player is dealt in");
  assert.equal(made("hat", page({ couch: 2, cast: 24 })).get.each, 10, "two of you and a big cast: as many as a team holds");
  const stays = made("hat", page({ blocks: Samples.belowDeck, couch: 3, cast: 10 }));
  assert.deepEqual([stays.get.each, stays.count, stays.score.by, stays.get.own], [3, { best: 3 }, "moments", "exclusive"]);
});

test("Outlast is back up to three at a merge, whatever it's called, and nowhere else for now", () => {
  assert.deepEqual(made("outlast", page({ phases: MERGE })).extras.waivers.from, { phase: "m" });
  for (const phases of [FINAL, BOOT]) assert.ok(!made("outlast", page({ phases })).extras?.waivers?.from, phases.at(-1).name);
  const shared = C.setControl(made("outlast", page({ phases: MERGE })), "draft", "own", "shared", page({ phases: MERGE }));
  assert.ok(C.check(shared, page({ phases: MERGE })).ok, "two of you on the same one: it still plays, with nobody replaced");
  const crowd = made("outlast", page({ phases: MERGE, couch: 12 }));
  assert.deepEqual([crowd.get.own, !!crowd.extras?.waivers?.from], ["shared", false], "too many of you to have your own: anybody's anybody's");
  assert.ok(!made("outlast", page({ phases: MERGE }), { from: 1, to: 3 }).extras?.waivers?.from, "a game over before it has none");
});

test("All together: three names each, a third of you, and misses by how long it is", () => {
  const at = (total, span) => made("coop", page({ total }), span);
  const s = at(14);
  assert.deepEqual([s.ask[0].pick, s.score.saves, s.score.lives], [3, "third", 4]);
  assert.deepEqual([10, 12, 16, 24].map((n) => at(n).score.lives), [3, 4, 5, 7]);
  assert.equal(at(14, { from: 1, to: 1 }).score.lives, 1, "one night's can be lost");
  assert.equal(made("coop", page({ total: null })).score.lives, 4, "its length not known");
  // (said, right): one of two or three, two of six, four of twelve.
  for (const [said, need] of [[1, 1], [2, 1], [3, 1], [4, 2], [6, 2], [7, 3], [12, 4]]) {
    assert.ok(Seq.saved(said, need, "third") && !Seq.saved(said, need - 1, "third"), `${need} of ${said}`);
    assert.equal(savers("third", said).split(" ")[0], ["", "One", "Two", "Three", "Four"][need]);
  }
  assert.equal(Seq.saved(0, 0, "third"), false);
});

test("One and done: their points, nobody twice till everybody's used; the draft fills an empty place; five names for confidence", () => {
  for (const blocks of [GOES, Samples.belowDeck]) {
    const s = made("picks", page({ blocks }));
    assert.deepEqual([s.get.repeat, s.score.by], ["cycle", "moments"]);
  }
  assert.equal(C.baseById("picks").name, "One and done");
  const d = made("draft", page());
  assert.deepEqual([d.extras.waivers.replace, d.extras.waivers.autoFill, d.get.own], ["always", true, "exclusive"]);
  assert.equal(made("confidence", page()).ask[0].pick, 5);
});

test("a setting of Fantasy league: no lineups, your best three count", () => {
  const pg = page();
  const s = C.setControl(made("fantasy", pg), "size", "plays", "best", pg);
  assert.deepEqual([s.get.each, s.count], [5, { best: 3 }]);
  assert.ok(C.check(s, pg).ok);
});

test("a season twice as long has misses enough, for the couch together alone", () => {
  const pg = page({ total: 26 });
  const s = made("coop", pg);
  assert.equal(s.score.lives, 8);
  assert.ok(!C.check({ ...s, score: { ...s.score, lives: 11 } }, pg).ok);
});

test("on your own, a draft open to everybody plays with what's new in it", () => {
  const R = jiti("../src/new/couch/ready/ready.ts");
  const pg = page({ phases: MERGE, couch: 1 });
  for (const id of ["outlast", "draft"]) {
    const s = R.sharedDraft(C, C.baseSpec(C.baseById(id), { from: 1, to: null }, pg), C.baseById(id));
    assert.equal(s.get.own, "shared", id);
    assert.ok(C.check(s, pg).ok, `${id}: ${C.check(s, pg).problems}`);
  }
});
