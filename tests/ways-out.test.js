// Which way out counts (docs/PLAN-at-risk.md part 1; the user, 2026-12-15): on a show with two or more ways to send someone home (The
// Traitors' murder and Round Table) a pool or a guess can count only one of them, and a prediction sheet asks them apart. Held here:
// only such a show gets the choice (never Survivor for its fire-making, one phase's); a pool's pick that left a way that doesn't
// count is right, and says how they left; guesses settle by the way they name, void on an episode nobody left that way; games that
// don't choose play as they did; the finale's rule; the settings both ways; the sheet's control, its words and the split. Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const T = require("../scripts/engine-capabilities.js");
const { libraryRulebook, LIBRARY } = require("../src/lib/game/formats/library/index.js");
const { questionChoices } = jiti("../src/lib/game/question-choices.ts");
const { waysHome } = jiti("../src/lib/game/ways-out.ts");
const { nightKind } = jiti("../src/lib/game/game-plays.ts");

const page = (show, season, rulebook) => ({ ctx: T.ctxOf({ show, season, rulebook }), pg: C.pageFacts(T.ctxOf({ show, season, rulebook }), { show }) });
const TR = page("The Traitors (US)", 5, "traitors");
const SV = page("Survivor", 51, "survivor");
const ats = (problems) => problems.map((p) => p.at);
const pool = (score = {}) => ({ preset: "survival-pool", score: { by: "survive", ...score } });
const BANISHED = { id: "b", ask: "Who's banished?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out", ways: ["Banished"] } };
const MURDERED = { ...BANISHED, id: "m", ask: "Who's murdered?", settle: { by: "results", take: "out", ways: ["Murdered"] } };
const ANY = { ...BANISHED, id: "any", ask: "Who goes home?", settle: { by: "results", take: "out" } };
const sheet = (...ask) => ({ spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, ask, rank: { by: "total" } });

/** A game on The Traitors, a cast of 10 (P9 goes on to win), ann and bo, Episodes 1 to 5 made. */
function traitors(spec, type) {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "the-traitors-us");
  s.settings.showFormat = "traitors";
  S.updateSettings(s, "leagueTypeId", type);
  for (let i = 0; i < 10; i++) S.addCastaway(s, `P${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: TR.ctx }), []);
  for (let n = 1; n <= 5; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const cid = (s, i) => s.castaways[i].id;
const out = (s, n, i, how) => S.addElimination(s, ep(s, n).id, cid(s, i), how);
const pick = (s, n, who, i) => S.setPickEmPick(s, ep(s, n).id, who, cid(s, i));
const rows = (s, who) => S.pickEmHistory(s, who).rows;

test("only a show with two or more ways to send someone home has the choice", () => {
  assert.deepEqual(TR.ctx.ways, [
    { id: "murder", word: "murdered", exits: ["Murdered"] },
    { id: "roundTable", word: "banished", exits: ["Banished"] },
  ]);
  assert.deepEqual(SV.ctx.ways, [], "Survivor's fire-making is one phase's: nothing to choose the rest of the season");
  for (const id of (Array.isArray(LIBRARY) ? LIBRARY.map((x) => x.slug ?? x.id ?? x) : Object.keys(LIBRARY))) assert.deepEqual(waysHome(libraryRulebook(id).blocks, null), [], id);
});

test("a pool: the shape, what's refused, its words and its settings both ways", () => {
  const at = (spec, ctx = TR.ctx) => ats(G.specProblems(spec, ctx));
  assert.deepEqual(at(pool({ ways: ["Banished"] })), []);
  assert.deepEqual(at(pool({ ways: ["Eaten"] })), ["score.ways"]);
  assert.deepEqual(at(pool({ ways: [] })), ["score.ways"]);
  assert.deepEqual(at(pool({ ways: ["Banished", "Banished"] })), ["score.ways"]);
  assert.deepEqual(at(pool({ ways: ["Banished"], means: "scores" })), ["score.ways"]);
  assert.deepEqual(at(pool({ ways: ["Voted Out"] }), SV.ctx), ["score.ways"], "a show with one way out has nothing to choose");
  assert.deepEqual(at(sheet({ ...ANY, settle: { by: "results", take: "winner", ways: ["Banished"] }, asked: "once" })), ["ask[0].settle.ways"]);
  const d = G.describeSpec(pool({ ways: ["Banished"] }), TR.ctx);
  assert.match(d.sentence, /everyone picks one person who won't be banished each episode/);
  assert.ok(d.rules.includes("Only being banished counts against you: if your pick leaves any other way, you're still right."));
  const fields = G.settingsOf(pool({ ways: ["Banished"] }));
  assert.deepEqual(fields.poolWays, ["Banished"]);
  assert.ok(G.sameValue(G.specOf({ ...S.defaultState().settings, ...fields }), G.fullSpec(pool({ ways: ["Banished"] }))), "reads back as the spec it wrote");
  assert.equal(G.settingsOf(pool()).poolWays, undefined);
  assert.equal(G.specOf({ ...S.defaultState().settings, ...G.settingsOf(pool()) }).score.ways, undefined);
});

test("a pool that counts banishments: a murdered pick is right, and the row says how they left; a banished one is wrong", () => {
  const s = traitors(pool({ ways: ["Banished"] }), "pickem");
  pick(s, 1, "ann", 0);
  pick(s, 1, "bo", 1);
  out(s, 1, 0, "Murdered");
  out(s, 1, 1, "Banished");
  const [a] = rows(s, "ann");
  assert.deepEqual([a.correct, a.leftAnyway, a.streak], [true, "Murdered", 1]);
  assert.equal(nightKind({ id: a.castawayId, correct: a.correct, leftAnyway: a.leftAnyway }), "stayed", "a right night, told apart by its word");
  const [b] = rows(s, "bo");
  assert.deepEqual([b.correct, b.leftAnyway, b.streak], [false, undefined, 0]);
  // Someone who walks out isn't banished.
  pick(s, 2, "ann", 2);
  out(s, 2, 2, "Left the game");
  assert.deepEqual([rows(s, "ann")[1].correct, rows(s, "ann")[1].leftAnyway], [true, "Left the game"]);
  // They're gone all the same: nobody can pick them next.
  assert.ok(!S.PickEmLogic.eligibility(s, "bo", ep(s, 3).id).available.includes(cid(s, 0)));
});

test("murder alone, and every way out: the same nights graded each way", () => {
  const night = (spec) => {
    const s = traitors(spec, "pickem");
    pick(s, 1, "ann", 0);
    pick(s, 1, "bo", 1);
    out(s, 1, 0, "Murdered");
    out(s, 1, 1, "Banished");
    return [rows(s, "ann")[0].correct, rows(s, "bo")[0].correct];
  };
  assert.deepEqual(night(pool({ ways: ["Murdered"] })), [false, true]);
  assert.deepEqual(night(pool()), [false, false], "a pool that doesn't choose plays as it always did");
});

test("the finale is the same either way: only the winner survives it", () => {
  const s = traitors(pool({ ways: ["Banished"] }), "pickem");
  pick(s, 1, "ann", 3);
  pick(s, 1, "bo", 9);
  out(s, 1, 3, "Finalist");
  out(s, 1, 9, "Winner");
  assert.deepEqual([rows(s, "ann")[0].correct, rows(s, "ann")[0].leftAnyway], [false, undefined]);
  assert.equal(rows(s, "bo")[0].correct, true);
});

test("guesses settle by the way they name; an episode nobody left that way doesn't count", () => {
  const s = traitors(sheet(BANISHED, MURDERED, ANY), "questions");
  out(s, 1, 0, "Murdered");
  out(s, 1, 1, "Banished");
  out(s, 2, 2, "Banished");
  const f = S.AnswerLogic.facts(s);
  const right = (q, n) => {
    const v = G.verdictOf(q, n, f);
    return v.state === "known" ? v.right : `${v.state}: ${v.why ?? v.off ?? ""}`;
  };
  assert.deepEqual(right(BANISHED, 1), [cid(s, 1)]);
  assert.deepEqual(right(MURDERED, 1), [cid(s, 0)]);
  assert.deepEqual([...right(ANY, 1)].sort(), [cid(s, 0), cid(s, 1)].sort());
  assert.match(String(right(MURDERED, 2)), /Nobody was murdered/);
});

test("the prediction sheet asks them apart on The Traitors and stays three questions; Survivor's is as it was", () => {
  const sheetOn = (p) => C.baseSpec(C.baseById("sheet"), { from: 2, to: null }, p.pg).ask.map((q) => q.ask);
  assert.deepEqual(sheetOn(TR).slice(0, 2), ["Who's murdered?", "Who's banished?"]);
  assert.equal(sheetOn(TR).length, 3);
  assert.equal(sheetOn(SV)[0], "Who goes home?");
  assert.ok(C.check(C.baseSpec(C.baseById("sheet"), { from: 2, to: null }, TR.pg), TR.pg).ok);
  // A game with one guess, and a bet, keep their one question.
  for (const id of ["solo", "pot", "double", "bank", "parlay"]) assert.equal(C.baseSpec(C.baseById(id), { from: 2, to: null }, TR.pg).ask[0].ask, "Who goes home?", id);
  // What a running sheet can be changed to ask (Game settings).
  const asks = (p, rulebook) => questionChoices({ blocks: require(`../src/lib/game/formats/blocks/${rulebook}.blocks.js`).blocks, aliases: require(`../src/lib/game/formats/blocks/${rulebook}.blocks.js`).aliases }, p.ctx).map((c) => c.question.ask);
  assert.deepEqual(asks(TR, "traitors").slice(0, 2), ["Who's murdered?", "Who's banished?"]);
  assert.equal(asks(SV, "survivor")[0], "Who goes home?");
});

test("the control: on The Traitors only, writes and takes back the choice, and rewords the guess", () => {
  const base = (id, p) => C.baseSpec(C.baseById(id), { from: 2, to: null }, p.pg);
  const ctl = (s, p) => C.changeStates(s, "play", p.pg).find((c) => c.id === "pickmeans").controls.find((k) => k.id === "ways");
  assert.equal(ctl(base("pool", SV), SV), undefined);
  let s = base("pool", TR);
  assert.deepEqual(ctl(s, TR).options, [["all", "Any"], ["murder", "Murdered"], ["roundTable", "Banished"]]);
  assert.equal(ctl(s, TR).value, "all");
  s = C.setControl(s, "pickmeans", "ways", "roundTable", TR.pg);
  assert.deepEqual([s.score.ways, ctl(s, TR).value], [["Banished"], "roundTable"]);
  assert.ok(C.check(s, TR.pg).ok);
  assert.equal("ways" in C.setControl(s, "pickmeans", "ways", "all", TR.pg).score, false);
  const q = (g) => g.ask[0];
  let g = base("solo", TR);
  assert.equal(C.questionControls(q(base("solo", SV)), SV.pg).some((k) => k.id === "ways"), false);
  g = C.setQuestion(g, 0, "ways", "roundTable", TR.pg);
  assert.deepEqual([q(g).ask, q(g).settle.ways], ["Who's banished?", ["Banished"]]);
  g = C.setQuestion(g, 0, "ways", "murder", TR.pg);
  assert.equal(q(g).ask, "Who's murdered?");
  g = C.setQuestion(g, 0, "ways", "all", TR.pg);
  assert.deepEqual([q(g).ask, q(g).settle.ways], ["Who goes home?", undefined]);
  const ranked = C.setQuestion(base("confidence", TR), 0, "ways", "roundTable", TR.pg);
  assert.match(q(ranked).ask, /likely to be banished/);
});
