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
test("Outlast is back up to three at a merge, whatever it's called, and halfway through the episodes where there isn't one", () => {
  assert.deepEqual(made("outlast", page({ phases: MERGE })).extras.waivers.from, { phase: "m" });
  for (const phases of [FINAL, BOOT]) assert.deepEqual(made("outlast", page({ phases })).extras.waivers.from, { episode: 7 }, phases.at(-1).name);
  const half = (total, span) => made("outlast", page({ phases: BOOT, total }), span).extras?.waivers?.from?.episode;
  assert.deepEqual([10, 20].map((n) => half(n)), [5, 10]);
  assert.equal(half(14, { from: 5, to: 14 }), 9, "of the episodes it plays");
  assert.equal(half(14, { from: 1, to: 1 }), undefined, "one night has no halfway");
  const shared = C.setControl(made("outlast", page({ phases: MERGE })), "draft", "own", "shared", page({ phases: MERGE }));
  assert.ok(C.check(shared, page({ phases: MERGE })).ok, "two of you on the same one: it still plays, with nobody replaced");
  const crowd = made("outlast", page({ phases: MERGE, couch: 12 }));
  assert.deepEqual([crowd.get.own, !!crowd.extras?.waivers?.from], ["shared", false], "too many of you to have your own: anybody's anybody's");
  assert.ok(!made("outlast", page({ phases: MERGE }), { from: 1, to: 3 }).extras?.waivers?.from, "a game over before it has none");
});

test("All together: three names each, a third of you, and misses by how long it is", () => {
  const at = (total, span) => made("coop", page({ total }), span);
  const s = at(14);
  assert.deepEqual([s.ask[0].pick, s.score.saves], [3, "third"]);
  const lives = [8, 10, 14, 24].map((n) => at(n).score.lives);
  assert.ok(lives.every((n, i) => n >= 2 && n <= 8 && (!i || n >= lives[i - 1])) && lives[3] > lives[0], `longer, more: ${lives}`);
  // On your own you miss more than a table does between you.
  assert.ok(made("coop", page({ couch: 1 })).score.lives >= made("coop", page({ couch: 6 })).score.lives);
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

test("a season twice as long has as many lives as there are, for the couch together alone", () => {
  const pg = page({ total: 26 });
  const s = made("coop", pg);
  assert.deepEqual([1, 2, 3, 4, 6, 12].map((couch) => made("coop", page({ total: 26, cast: 26, couch })).score.lives), [9, 9, 8, 8, 9, 9], "as many as make it about even, and never more hearts than fit a line");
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
  assert.deepEqual(asked.slice(1).map((q) => q.ask), ["Who wins the daily challenge?", "Does anyone get a clue this episode?"]);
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
  assert.equal(ask("Hidden idol played"), "Is a hidden idol played this episode?");
  assert.equal(ask("Idol/advantage found"), "Is an idol/advantage found this episode?");
  assert.equal(ask("Got a clue"), "Does anyone get a clue this episode?");
  assert.equal(ask("Nominated for the Arena"), "Does anyone get nominated for the Arena this episode?");
  assert.equal(ask("A surprise cameo appears"), "Does a surprise cameo appear this episode?");
  assert.equal(ask("Got a clue", "k", "once"), "Does Kim get a clue?");
  assert.equal(ask("Hidden idol played", "k"), "Is a hidden idol played by Kim this episode?");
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
test("as many of you as sit down before it's begun, the lives are worked out again; ones you set yourselves stay", () => {
  const S = require("../src/lib/game/state-logic.js");
  const { evened } = jiti("../src/lib/server/even-lives.ts");
  const { evenLives } = require("../src/lib/game/start-gallery/lives.js");
  const league = (lives, people) => {
    const s = S.defaultState();
    S.updateSettings(s, "showId", "survivor");
    S.updateSettings(s, "leagueTypeId", "questions");
    for (let i = 0; i < 18; i++) S.addCastaway(s, `C${i}`);
    s.players = Array.from({ length: people }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: "#000" }));
    S.updateSettings(s, "setupComplete", true);
    S.updateSettings(s, "startEpisode", 1);
    const spec = made("coop", page());
    assert.deepEqual(S.setGame(s, { ...spec, span: { from: 1, to: null }, score: { ...spec.score, lives } }, { ctx: page().ctx }), []);
    return s;
  };
  const of = (people) => evenLives({ people, left: 18, nights: 14, goes: 1 });
  assert.notEqual(of(1), of(6), "a case where it matters");
  assert.equal(evened(league(of(1), 6), 14, 1), of(6));
  assert.equal(evened(league(of(6), 6), 14, 1), null, "right already");
  assert.equal(evened(league(2, 6), 14, 1), null, "two lives is a choice somebody made");
  const on = league(of(1), 6);
  S.EpisodeLogic.setNoExit(on, S.ensureEpisodeNumber(on, 1, false).id, true);
  assert.equal(evened(on, 14, 1), null, "never once it's begun");
});
test("who wins it is asked of the teams too, by what the show calls it, whatever its ids are; a show with no teams has none", () => {
  const pg = page();
  const with2 = (won, team, word = "Tribe") => ({ ...pg, grouped: true, moments: [{ id: "individualImmunity", label: won, defaultPoints: 6, answeredBy: "research" }, { id: "tribeImmunity", label: team, defaultPoints: 2, answeredBy: "research" }], ctx: { ...pg.ctx, grouped: true, group: word, moments: [{ id: "individualImmunity", label: won, defaultPoints: 6, answeredBy: "research" }, { id: "tribeImmunity", label: team, defaultPoints: 2, answeredBy: "research" }] } });
  const q = (x, id = "sheet") => C.baseSpec(C.baseById(id), { from: 1, to: null }, x).ask.find((y) => y.id === "imm");
  assert.deepEqual(q(with2("Won the Immunity challenge", "Tribe won the Immunity challenge")).teams, { moment: "tribeImmunity", ask: "Which tribe wins immunity?", points: 1 });
  assert.equal(q(with2("Won the Immunity challenge", "Kitchen won the Dinner")).teams, undefined);
  assert.equal(q({ ...with2("Won the Immunity challenge", "Tribe won the Immunity challenge"), grouped: false }).teams, undefined);
  assert.equal(q(with2("Won the Immunity challenge", "Tribe won the Immunity challenge"), "parlay")?.teams, undefined, "only where a question can be asked two ways");
});
test("where nothing anybody wins comes up in a third of the episodes, who goes home is asked, each of the two ways it happens", () => {
  const two = [{ id: "a", word: "banished", exits: ["Banished"] }, { id: "b", word: "murdered", exits: ["Murdered"] }];
  const label = (rare, moments) => { const pg = with_({ scoring: 0.5, goes: 1, moments: {} }); const ms = ["Won a shield", "Got a clue", "Told a lie"].map((l, i) => ({ ...pg.moments[i], label: l, defaultPoints: 3 - i })); return { ...pg, ways: two, moments: ms, ctx: { ...pg.ctx, moments: ms, often: { ...pg.ctx.often, moments: { [ms[0].id]: { share: rare, many: 1 }, [ms[1].id]: { share: 0.5, many: 1 }, ...moments } } } }; };
  const asked = (pg) => C.baseSpec(C.baseById("bank"), { from: 1, to: null }, pg).ask.slice(0, 3).map((q) => q.ask);
  assert.deepEqual(asked(label(0.1)), ["Who's banished?", "Who's murdered?", "Does anyone get a clue this episode?"]);
  assert.deepEqual(asked(label(0.6)).slice(0, 2), ["Who goes home?", "Who wins a shield?"]);
  const bets = C.baseSpec(C.baseById("bank"), { from: 1, to: null }, label(0.6)).ask;
  assert.deepEqual(bets.map((q) => [q.odds, q.usual]).slice(1, 3), [["likely", 1], ["likely", 0.5]], "what a bet pays goes by the show's own seasons");
});
test("what happens nearly every episode is asked as who it happens to, never as a yes or no; once by a team and once by somebody is the one thing", () => {
  const pg = with_({ scoring: 0.5, goes: 1, moments: {} });
  const on = (...x) => { const ms = x.map(([label, , , each], i) => ({ id: `m${i}`, label, defaultPoints: 9 - i, answeredBy: "research", ...(each ? { each: true } : {}) })); return { ...pg, moments: ms, ctx: { ...pg.ctx, moments: ms, often: x[0][1] === undefined ? undefined : { ...pg.ctx.often, leave: 2, moments: Object.fromEntries(x.flatMap(([, share, many], i) => (share ? [[`m${i}`, { share, many }]] : []))) } } }; };
  const third = (p) => { const q = C.baseSpec(C.baseById("bank"), { from: 1, to: null }, p).ask[2]; return [q.ask, q.answer, q.usual, !!q.split]; };
  assert.deepEqual(third(on(["Won the Arena", 0.9, 2], ["Won the Daily", 0.95, 3])), ["Who wins the Daily?", "person", 3, true]);
  assert.deepEqual(third(on(["Won the Arena", 0.9, 2], ["Won the Daily", 0.5, 3], ["Team won the Daily", 0.45, 6])), ["Who wins the Daily?", "person", 3, true], "as often as both");
  assert.deepEqual(third(on(["Won the Arena", 0.9, 2], ["Got a clue", 0.5, 3])), ["Does anyone get a clue this episode?", "yesNo", 0.5, false]);
  assert.deepEqual(third(on(["Won the Arena", undefined, 0, true], ["Won the Daily", undefined, 0, true])).slice(0, 2), ["Who wins the Daily?", "person"], "a show with no seasons to go by, by its rules");
  assert.deepEqual(third(on(["Won the Arena", undefined, 0, true], ["Got a clue"])), ["Does anyone get a clue this episode?", "yesNo", 0.25, false], "and a yes or no pays by what's usual anywhere");
});
