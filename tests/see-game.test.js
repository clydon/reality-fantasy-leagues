// "What happens next?" (docs/PLAN-story-games.md): an episode's five questions, each settled by its own answer, as the engine asks and grades them. Made-up people and questions.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const A = Spec;

const SEE = { id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 };
const game = (ask = [SEE]) => ({ spec: 1, span: { from: 1, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask });
const CTX = { moments: [], results: true, winner: false, roles: [], grouped: false, story: true };
const facts = (see, more = {}) => ({ from: 1, to: null, over: false, episodes: new Map(), names: new Map(), groupNames: new Map(), ...(see ? { see } : {}), ...more });
const EP3 = [{ id: "a", right: ["yes"] }, { id: "b", right: ["no"] }, { id: "c", right: null }];
const said = (playerId, answer) => ({ playerId, answer });

test("a game of it is a game we can play, each episode, with nothing staked, on any show and never a sport", () => {
  assert.deepEqual(Spec.specProblems(game()), []);
  assert.ok(Spec.specProblems(game([{ ...SEE, asked: "once" }])).length, "it's about an episode");
  assert.ok(Spec.specProblems(game([{ ...SEE, wager: 5 }])).length);
  assert.ok(Spec.specProblems(game([{ ...SEE, answer: "yesNo" }])).length, "only a see answer is settled by see");
  assert.ok(Spec.specProblems(game([{ ...SEE, settle: { by: "trivia" } }])).length);
  const on = (story) => Spec.specProblems(game(), { ...CTX, story }).map((p) => p.at);
  assert.deepEqual([on(true), on(undefined), on(false)], [[], [], []]);
  assert.deepEqual(Spec.specProblems(game(), { ...CTX, stats: [{ id: "pts" }] }).map((p) => p.at).filter((at) => at === "ask[0].settle"), ["ask[0].settle"]);
});
test("a question at a time: one still open counts for nobody, and it waits for no results", () => {
  const v = A.verdictOf(SEE, 3, facts(new Map([[3, EP3]])));
  assert.equal(v.state, "known");
  assert.deepEqual(Object.keys(v.each).sort(), ["a", "b"]);
  const got = A.pointsFor(SEE, v, [said("p1", { a: "yes", b: "no", c: "yes" }), said("p2", { a: "no", b: "no" }), said("p3", { a: "no", b: "yes" })], facts());
  assert.deepEqual([...got], [["p1", 2], ["p2", 1]]);
});
test("put right, the points follow", () => {
  const right = [{ id: "a", right: ["no"] }, { id: "b", right: ["no"] }, { id: "c", right: ["yes"] }];
  const got = A.pointsFor(SEE, A.verdictOf(SEE, 3, facts(new Map([[3, right]]))), [said("p1", { a: "yes", b: "no", c: "yes" }), said("p2", { a: "no", b: "no" })], facts());
  assert.deepEqual([...got], [["p1", 2], ["p2", 2]]);
});
test("waiting till one's settled; nothing asked, or nobody ever saying, doesn't count either way", () => {
  assert.equal(A.verdictOf(SEE, 3, facts()).state, "waiting", "nobody handed them over");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map())).state, "waiting");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map([[3, [{ id: "a", right: null }]]]))).state, "waiting");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map(), { episodes: new Map([[3, {}]]) })).state, "off");
  assert.equal(A.verdictOf(SEE, 3, facts(new Map([[3, [{ id: "a", right: null }]]]), { over: true })).state, "off");
});
test("one with choices of its own: worth what it says, more than one right, or nobody", () => {
  const key = [{ id: "a", right: ["c1", "c3"], points: 5 }, { id: "b", right: [], points: 3 }, { id: "c", right: ["t0"], points: 1 }];
  const v = A.verdictOf(SEE, 3, facts(new Map([[3, key]])));
  const got = A.pointsFor(SEE, v, [said("p1", { a: "c3", b: "c1", c: "t1" }), said("p2", { a: "c1", c: "t0" }), said("p3", { a: "c2", b: "c2" })], facts());
  assert.deepEqual([...got], [["p1", 5], ["p2", 6]]);
  assert.equal(A.answerProblem(SEE, { a: "c3" }, new Set(["a:c1", "a:c3"])), null);
  assert.ok(A.answerProblem(SEE, { a: "c9" }, new Set(["a:c1", "a:c3"])));
});
test("right, wrong, and neither while all of yours are open", () => {
  const v = A.verdictOf(SEE, 3, facts(new Map([[3, EP3]])));
  const is = (answer) => A.isRight(SEE, v, said("p", answer), [], facts());
  assert.deepEqual([is({ a: "yes" }), is({ a: "no", b: "yes" }), is({ c: "yes" })], [true, false, null]);
});
test("an answer is one of the choices of this episode's own questions", () => {
  const faces = new Set(["a:yes", "a:no", "b:yes", "b:no"]);
  const why = (v, f = faces) => A.answerProblem(SEE, v, f);
  assert.equal(why({ a: "yes" }), null);
  assert.equal(why({ a: "yes", b: "no" }), null);
  for (const bad of [{}, null, "yes", { a: "maybe" }, { z: "yes" }]) assert.ok(why(bad), JSON.stringify(bad));
  assert.match(why({ a: "yes" }, new Set()), /no questions/i);
});
test("how it plays, said; and computer players answer all of them, never by the answers", () => {
  const said_ = (g) => Spec.describeSpec(g, { show: "Scrubs" });
  assert.equal(said_(game()).sentence, "A game for Scrubs: everyone answers five questions about what happens in each episode, all season. The harder one is to guess, the more it’s worth.");
  assert.equal(said_({ ...game(), span: { from: 3, to: 3 } }).sentence, "A game for Scrubs: everyone answers five questions about what happens in Episode 3. The harder one is to guess, the more it’s worth.");
  assert.equal(said_(game()).short.line, "All season · 5 questions");
  assert.ok(!said_(game()).rules.some((r) => /one question|book/i.test(r)), "never one question, nor the book where it isn't in it");
  assert.ok(said_(game([{ ...SEE, book: true }])).rules.includes("They can come out of the book, so they can give away what's ahead."));
  for (const g of [game(), game([{ ...SEE, book: true }]), { ...game(), span: { from: 3, to: 3 } }]) assert.equal(said_(g).rules.length, said_(g).ruleAt.length);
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
  const one = [1, [{ id: "a", right: ["yes"] }, { id: "b", right: ["no"] }]];
  assert.deepEqual(points([one, [2, [{ id: "d", right: null }]]]), { "see|1 ann": 2, "see|1 bo": 1 });
  assert.deepEqual(points([one, [2, [{ id: "d", right: ["yes"] }]]]), { "see|1 ann": 2, "see|1 bo": 1, "see|2 ann": 1 });
  assert.equal(L.opensAt(s, SEE, 3), true, "each episode it plays");
});

// ---------- its end, and what the screens say of it ----------
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src"), "@db": require("path").join(__dirname, "..", "db") } });
test("its last episode's been: it isn't over while something it asked is open, and is once it's waited long enough", () => {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "zt-story");
  S.updateSettings(s, "wikiSeason", 1);
  S.updateSettings(s, "leagueTypeId", Spec.madeAs(Spec.typeOf(game())));
  s.players = [{ id: "ann", name: "Ann", color: "#000" }];
  S.updateSettings(s, "setupComplete", true);
  const night = { ...game(), span: { from: 2, to: 2 } };
  assert.deepEqual(S.setGame(s, night, { ctx: CTX }), []);
  for (let k = 1; k <= 3; k++) S.ensureEpisodeNumber(s, k, false);
  assert.equal(S.gameOver(s), false, "it hasn't been on");
  s.episodes.find((e) => e.number === 1).been = true;
  assert.equal(S.gameOver(s), false, "the one before it has");
  s.episodes.find((e) => e.number === 2).been = true;
  assert.equal(S.gameOver(s), true);
  s.storyWaits = { until: Date.now() + 60_000 };
  assert.equal(S.gameOver(s), false, "nobody's said yet what happened");
  s.storyWaits = { until: Date.now() - 1 };
  assert.equal(S.gameOver(s), true);
  assert.ok(S.StatsLogic.stampedKeys().includes("storyWaits") && S.StatsLogic.stampedKeys().includes("been"), "stamped, never saved");
});
test("an episode nobody's said anything of has no number, and the ones after it still add up", () => {
  const { playsOf } = jiti("../src/lib/game/game-plays.ts");
  const s = S.defaultState();
  S.updateSettings(s, "leagueTypeId", Spec.madeAs(Spec.typeOf(game())));
  assert.deepEqual(S.setGame(s, game(), { ctx: CTX }), []);
  for (let k = 1; k <= 3; k++) (S.ensureEpisodeNumber(s, k, false).been = true);
  const plays = playsOf(s, { rows: [{ playerId: "ann", picks: [], weeks: [] }], through: 3, outside: new Map([["ann", new Map([[1, 4], [3, 2]])]]), open: [2] });
  assert.deepEqual(plays.rows.ann.map((x) => [x.episode, x.points, x.total]), [[1, 4, 4], [2, null, null], [3, 2, 6]]);
});
test("nobody's anywhere in it till something's in: said so, never tied first", () => {
  const { nothingIn } = jiti("../src/lib/game/glance.ts");
  const table = [{ total: 0 }, { total: 0 }];
  assert.equal(nothingIn({ table, toGet: { episode: 1, of: 5 } }), true);
  assert.equal(nothingIn({ table }), false, "any other game nobody's scored in");
  assert.equal(nothingIn({ table: [{ total: 3 }, { total: 0 }], toGet: { episode: 2, of: 5 } }), false, "the first episode's are in, and this one's aren't");
});
test("a night of it, told: each its own question, in the past, the open ones among them", () => {
  const { apart } = jiti("../src/lib/server/answers.ts");
  const q = {
    id: "see", ask: "What happens next?", answer: "see", points: 1, status: "closed", mine: { a: "c1", b: "yes", c: "no" }, verdict: { state: "known", right: [], each: {} },
    see: [{ id: "a", question: "Who wins it?", shape: "who", points: 5, choices: [{ key: "c1", label: "Rose" }, { key: "c2", label: "Mo" }], right: ["c1"] }, { id: "b", question: "Does somebody get hurt?", shape: "any", points: 1, choices: [], right: ["no"] }, { id: "c", question: "Does it end on a cliffhanger?", shape: null, points: 1, choices: [], right: null }],
    people: [{ playerId: "p1", you: true, answer: { a: "c1", b: "yes", c: "no" }, right: true, earned: 1 }, { playerId: "p2", you: false, answer: { b: "no" }, right: true, earned: 1 }],
  };
  const d = apart({ questions: [q, { id: "x", status: "open", see: null }] });
  assert.deepEqual(d.questions.map((x) => x.id), ["see:a", "see:b", "see:c", "x"]);
  assert.deepEqual(d.questions.slice(0, 3).map((x) => [x.ask, x.verdict.state, x.people.map((p) => p.right)]), [
    ["Who won it?", "known", [true, null]],
    ["Did somebody get hurt?", "known", [false, true]],
    ["Did it end on a cliffhanger?", "waiting", [null, null]],
  ]);
  assert.equal(apart({ questions: [{ ...q, status: "open" }] }).questions.length, 1, "before it's closed, they're one");
});
test("the book's among what it could have, on a show that's from one alone", () => {
  const C = require("../src/lib/game/start-gallery/index.js");
  const { extrasOf } = jiti("../src/lib/game/game-levers.ts");
  const pg = (book) => C.pageFacts({ ctx: { ...CTX, book, couch: 3 }, pack: { cast: [] } }, { show: "Scrubs" });
  const spec = C.baseSpec(C.BASES.find((b) => b.id === "see"), { from: 1, to: null }, pg(true));
  assert.deepEqual([extrasOf(C, spec, pg(true)).includes("book"), extrasOf(C, spec, pg(false)).includes("book")], [true, false]);
  assert.equal(C.applyChange(spec, "book", pg(true)).ask[0].book, true);
});
