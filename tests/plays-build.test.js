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

test("Out of a hat is off when there are more of you than people to deal, and says so", () => {
  const of = (couch, cast, bots) => C.galleryFor(page({ couch, cast, bots }), null).find((v) => v.id === "hat");
  assert.equal(of(12, 12).state, "plays");
  assert.deepEqual([of(12, 11).state, of(12, 11).why], ["off", "There are more of you than people left: 11"]);
  assert.equal(of(10, 11, 2).state, "off", "the computer's are dealt to as well");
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

const Often = jiti("../src/lib/game/show-often.ts");
/** A show's season with `often` read off its seasons before. */
const with_ = (often, o) => ((pg) => ({ ...pg, ctx: { ...pg.ctx, often } }))(page(o));
test("One and done: one pick where most people score in an ordinary episode, two where fewer do or nobody knows yet", () => {
  for (const [scoring, each] of [[0.85, 1], [0.67, 1], [0.44, 2], [0.24, 2]]) assert.equal(made("picks", with_({ scoring, goes: 1, moments: {} })).get.each, each, String(scoring));
  assert.equal(made("picks", page()).get.each, 2, "a new show");
  assert.match(C.baseHere(C.baseById("picks"), page()).about, /pick two/);
  assert.match(C.baseHere(C.baseById("picks"), with_({ scoring: 0.9, goes: 1, moments: {} })).about, /pick one/);
});
test("what a question asks about is what somebody wins in a third of the episodes, not what's worth the most", () => {
  const pg = with_({ scoring: 0.5, goes: 1, moments: {} });
  const ms = pg.moments.filter((m) => !/^each/i.test(m.label)).slice(0, 3);
  const [rare, usual, odd] = ms.map((m, i) => ({ ...m, label: ["Defeated a Mercenary", "Won the daily challenge", "Got a clue"][i], defaultPoints: [9, 2, 1][i] }));
  const on = { ...pg, moments: [rare, usual, odd], ctx: { ...pg.ctx, moments: [rare, usual, odd], often: { ...pg.ctx.often, moments: { [rare.id]: { share: 0.1, many: 1 }, [usual.id]: { share: 0.8, many: 2 }, [odd.id]: { share: 0.5, many: 1 } } } } };
  const asked = C.baseSpec(C.baseById("sheet"), { from: 1, to: null }, on).ask;
  assert.deepEqual(asked.slice(1).map((q) => q.ask), ["Who won the daily challenge?", "Somebody got a clue this episode?"]);
});
test("how often things happen: ordinary episodes only, who's gone isn't counted, and a season still on is read no further than it's been seen", () => {
  const blocks = GOES, id = "zz";
  const S = (through, more = []) => ({
    book: { blocks: { ...blocks }, aliases: {} }, cast: ["A", "B", "C", "D"], ...(through ? { through } : {}),
    rows: [1, 2, 3, 4, 5].map((n) => ({ n, kind: "event", name: "A", method: "", event: id })).concat([{ n: 2, kind: "elimination", name: "D", method: "out", event: "" }, { n: 6, kind: "elimination", name: "C", method: "out", event: "" }], more),
  });
  const o = Often.oftenFrom([S()]);
  // Episodes 2 to 5: the first and the last are left out.
  assert.deepEqual([o.episodes, o.goes, o.moments[id]], [4, 0.25, { share: 1, many: 1 }]);
  assert.deepEqual(Often.oftenFrom([S(4)]), Often.oftenFrom([S(4, [{ n: 5, kind: "elimination", name: "B", method: "out", event: "" }])]), "nothing after what's been seen changes it");
  assert.equal(Often.oftenFrom([S(3)]), null, "two episodes say nothing");
});
test("whether something happens is asked as somebody would say it, never \"Does it happen:\"", () => {
  const ask = (label, who, asked = "each") => C.askWords({ answer: "yesNo", asked, settle: { by: "moment", take: "happened", moment: "m", ...(who ? { who } : {}) } }, { moments: [{ id: "m", label }], cast: [{ id: "k", name: "Kim" }] });
  assert.equal(ask("Hidden idol played"), "A hidden idol played this episode?");
  assert.equal(ask("Idol/advantage found"), "An idol/advantage found this episode?");
  assert.equal(ask("Got a clue"), "Somebody got a clue this episode?");
  assert.equal(ask("Nominated for the Arena"), "Somebody’s nominated for the Arena this episode?");
  assert.equal(ask("A surprise cameo appears"), "A surprise cameo appears this episode?");
  assert.equal(ask("Got a clue", "k", "once"), "Kim got a clue?");
  assert.equal(ask("Hidden idol played", "k"), "A hidden idol played, by Kim, this episode?");
});
test("what a kind's page says: once for a draft that replaces, and that somebody new comes", () => {
  const { stepsOf } = jiti("../src/lib/game/game-steps.ts"), { cellsOf, askOf } = jiti("../src/lib/game/game-board.ts"), { factsOf } = jiti("../src/lib/game/start-board.ts"), W = require("../src/lib/game/start-gallery/wall.js");
  assert.equal(W.oftenOf(C.baseById("draft").effort, "Weekly"), "Once");
  assert.equal(stepsOf(made("draft", page()), { part: "episode" })[1], "Lose one, pick another");
  assert.notEqual(stepsOf(made("outlast", page()), { part: "episode" })[1], "Lose one, pick another", "only at the merge");
  // Together against the show, nobody's points are counted: no number on what it asks.
  const coop = made("coop", page());
  assert.equal(askOf(coop.ask[0], coop).worth, "");
  assert.equal(askOf(made("confidence", page()).ask[0]).worth, "5–1", "the surest to the least sure");
  // Out of a hat: whoever's over stays in it.
  const on = (n) => ({ season: { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" }, facts: { sport: null }, people: [{ id: "a" }, { id: "b" }, { id: "c" }], cast: Array.from({ length: n }, (_, i) => ({ id: `c${i}` })), worth: [], saved: [], runs: {} });
  const hat = (n) => { const s = { get: { by: "draft", order: "draw", own: "exclusive", each: 4 }, score: { by: "place" }, rank: { by: "total" } }, b = on(n); return cellsOf(s, b.season, factsOf(b, { spec: s, run: {}, bots: null })).find((c) => c.id === "team").draw.beside; };
  assert.deepEqual(hat(13), { n: 1, says: "stays in the hat" });
  assert.deepEqual(hat(14), { n: 2, says: "stay in the hat" });
  assert.equal(hat(12), null);
});
test("how a ranking pays, in one line", () => {
  const { paysDown } = jiti("../src/lib/game/ranking-words.ts");
  assert.equal(paysDown(5, 1), "5 points if your 1st goes home, then 4, 3, 2, 1");
  assert.equal(paysDown(1, 1), "1 point if your 1st goes home");
  assert.equal(paysDown(12, 2), "24 points if your 1st goes home, then 22, 20, 18 … 2");
});
