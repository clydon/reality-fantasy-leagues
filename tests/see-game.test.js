// "Will we see it?" (docs/PLAN-story-games.md): an episode's few yes or no's, each settled by its own answer, as the engine asks and grades them. Made-up people and questions.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const A = Spec;

const SEE = { id: "see", ask: "Will we see it?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 };
const game = (ask = [SEE]) => ({ spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask });
const CTX = { moments: [], results: true, winner: false, roles: [], grouped: false, story: true };
const facts = (see, more = {}) => ({ from: 1, to: null, over: false, episodes: new Map(), names: new Map(), groupNames: new Map(), ...(see ? { see } : {}), ...more });
const EP3 = [{ id: "a", answer: "yes" }, { id: "b", answer: "no" }, { id: "c", answer: null }];
const said = (playerId, answer) => ({ playerId, answer });

test("a game of it is a game we can play, each episode, with nothing staked, on a story alone", () => {
  assert.deepEqual(Spec.specProblems(game()), []);
  assert.ok(Spec.specProblems(game([{ ...SEE, asked: "once" }])).length, "it's about an episode");
  assert.ok(Spec.specProblems(game([{ ...SEE, wager: 5 }])).length);
  assert.ok(Spec.specProblems(game([{ ...SEE, answer: "yesNo" }])).length, "only a see answer is settled by see");
  assert.ok(Spec.specProblems(game([{ ...SEE, settle: { by: "trivia" } }])).length);
  const on = (story) => Spec.specProblems(game(), { ...CTX, story }).map((p) => p.at);
  assert.deepEqual([on(true), on(undefined), on(false)], [[], [], ["ask[0].settle"]]);
});
test("a question at a time: one still open counts for nobody, and it waits for no results", () => {
  const v = A.verdictOf(SEE, 3, facts(new Map([[3, EP3]])));
  assert.equal(v.state, "known");
  assert.deepEqual(Object.keys(v.each).sort(), ["a", "b"]);
  const got = A.pointsFor(SEE, v, [said("p1", { a: "yes", b: "no", c: "yes" }), said("p2", { a: "no", b: "no" }), said("p3", { a: "no", b: "yes" })], facts());
  assert.deepEqual([...got], [["p1", 2], ["p2", 1]]);
});
test("put right, the points follow", () => {
  const right = [{ id: "a", answer: "no" }, { id: "b", answer: "no" }, { id: "c", answer: "yes" }];
  const got = A.pointsFor(SEE, A.verdictOf(SEE, 3, facts(new Map([[3, right]]))), [said("p1", { a: "yes", b: "no", c: "yes" }), said("p2", { a: "no", b: "no" })], facts());
  assert.deepEqual([...got], [["p1", 2], ["p2", 2]]);
});
test("waiting till one's settled; nothing asked, or nobody ever saying, doesn't count either way", () => {
  assert.equal(A.verdictOf(SEE, 3, facts()).state, "waiting", "nobody handed them over");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map())).state, "waiting");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map([[3, [{ id: "a", answer: null }]]]))).state, "waiting");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map(), { episodes: new Map([[3, {}]]) })).state, "off");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map([[3, [{ id: "a", answer: null }]]]), { over: true })).state, "off");
});
test("right, wrong, and neither while all of yours are open", () => {
  const v = A.verdictOf(SEE, 3, facts(new Map([[3, EP3]])));
  const is = (answer) => A.isRight(SEE, v, said("p", answer), [], facts());
  assert.deepEqual([is({ a: "yes" }), is({ a: "no", b: "yes" }), is({ c: "yes" })], [true, false, null]);
});
test("an answer is a yes or a no to this episode's own questions", () => {
  const faces = new Set(["a:yes", "a:no", "b:yes", "b:no"]);
  const why = (v, f = faces) => A.answerProblem(SEE, v, f);
  assert.equal(why({ a: "yes" }), null);
  assert.equal(why({ a: "yes", b: "no" }), null);
  for (const bad of [{}, null, "yes", { a: "maybe" }, { z: "yes" }]) assert.ok(why(bad), JSON.stringify(bad));
  assert.match(why({ a: "yes" }, new Set()), /no questions/i);
});
test("how it plays, said; and computer players answer all of them, never by the answers", () => {
  assert.match(JSON.stringify(Spec.describeSpec(game(), {})), /yes or no's about it, the same for everyone: 1 point for each one right/);
  assert.equal(A.botsWhy(game()), null);
});
test("on a story's season: graded for an episode with no results at all, a table of it, and only what the reader was handed", () => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "zt-story");
  S.updateSettings(s, "wikiSeason", 1);
  S.updateSettings(s, "leagueTypeId", Spec.madeAs(Spec.typeOf(game())));
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, game(), { ctx: CTX }), []);
  for (let k = 1; k <= 3; k++) S.ensureEpisodeNumber(s, k, false);
  const L = S.AnswerLogic;
  const rows = [
    { playerId: "ann", question: "see", episode: 1, answer: { a: "yes", b: "no" } },
    { playerId: "bo", question: "see", episode: 1, answer: { a: "no", b: "no" } },
    { playerId: "ann", question: "see", episode: 2, answer: { d: "yes" } },
  ];
  const points = (see) => Object.fromEntries([...L.grade(s, rows, { ...L.facts(s), see: new Map(see) }).earned].flatMap(([key, by]) => [...by].map(([p, n]) => [`${key} ${p}`, n])));
  const one = [1, [{ id: "a", answer: "yes" }, { id: "b", answer: "no" }]];
  assert.deepEqual(points([one, [2, [{ id: "d", answer: null }]]]), { "see|1 ann": 2, "see|1 bo": 1 });
  assert.deepEqual(points([one, [2, [{ id: "d", answer: "yes" }]]]), { "see|1 ann": 2, "see|1 bo": 1, "see|2 ann": 1 });
  assert.equal(L.opensAt(s, SEE, 3), true, "each episode it plays");
});
