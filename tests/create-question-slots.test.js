// Creating a game, step B0 (docs/PLAN-create-a-game.md decision 3: a question is a sentence with slots): what's counted, about whom
// and the line as the catalog's controls (start-gallery questionControls, setQuestion, askWords), and the engine underneath them:
// the votes against (settle { by: 'results', take: 'votes' }: everyone's, one person's, the next one voted out's) and a moment's
// count about one person or the next one voted out. The user's rule of 2026-12-07: "the next one voted out" is the first voted out
// in the episode, and a night nobody's voted out doesn't count either way. Research's vote record is read only when it's sure, as
// bounties read it. The facts come from a league's state (AnswerLogic.facts); the grader from them (answers.js). No server, no
// database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const q = (x) => G.fullQuestion(x);
const VOTES = { id: "v", ask: "Votes against the next one voted out: over or under 4.5?", answer: "overUnder", line: 4.5, points: 2, asked: "each", settle: { by: "results", take: "votes", about: "votedOut" } };
const IDOLS = { id: "i", ask: "Idols played by a: over or under 0.5 times?", answer: "overUnder", line: 0.5, points: 2, asked: "each", settle: { by: "moment", moment: "idolPlayed", take: "count", who: "a" } };

test("the slots on Survivor 51: what's counted, about whom and the line, each written as the engine plays it, the words following", () => {
  let s = C.baseSpec(C.baseById("overunder"), { from: pg.from, to: null }, pg);
  const r = C.addQuestion(s, "votes", pg);
  assert.equal(r.question.ask, "Votes against the next one voted out: over or under 5.5?");
  s = r.spec;
  const i = r.index;
  const ids = C.questionControls(s.ask[i], pg).map((k) => k.id);
  for (const id of ["moment", "about", "line"]) assert.ok(ids.includes(id), id);
  const what = C.questionControls(s.ask[i], pg).find((k) => k.id === "moment");
  assert.equal(what.options[0][0], "votes", "the votes first, then the season's moments");
  assert.equal(what.options.length, pg.moments.length + 1);
  const about = C.questionControls(s.ask[i], pg).find((k) => k.id === "about");
  assert.deepEqual(about.options.slice(0, 2).map((o) => o[0]), ["all", "votedOut"]);
  assert.equal(about.options.length, 2 + pg.cast.length, "everyone, the next one out, and each of the cast still in");
  const steps = [
    ["line", 6, "Votes against the next one voted out: over or under 6.5?"],
    ["moment", "idolPlayed", "Played an idol or advantage, by the next one voted out: over or under 6.5 times?"],
    ["about", "all", "Played an idol or advantage: over or under 6.5 times?"],
    ["about", "each", "Played an idol or advantage, by each one still in: over or under 6.5 times?"],
    ["about", `who:${pg.cast[2].id}`, `Played an idol or advantage, by ${pg.cast[2].name}: over or under 6.5 times?`],
    ["moment", "votes", `Votes against ${pg.cast[2].name}: over or under 6.5?`],
    ["about", "all", "Votes against, everyone added up: over or under 6.5?"],
    ["about", "votedOut", "Votes against the next one voted out: over or under 6.5?"],
    ["line", 0, "Votes against the next one voted out: over or under 0.5?"],
  ];
  for (const [id, v, words] of steps) {
    s = C.setQuestion(s, i, id, v, pg);
    assert.equal(s.ask[i].ask, words, `${id}=${v}`);
    const verdict = C.check(s, pg);
    assert.ok(verdict.ok, `${id}=${v}: ${verdict.problems[0] || ""}`);
  }
  // A question in its own words keeps them.
  const own = { ...s, ask: s.ask.map((x, j) => (j === i ? { ...x, own: true, ask: "My words?" } : x)) };
  assert.equal(C.setQuestion(own, i, "line", 9, pg).ask[i].ask, "My words?");
});

test("our check: the next one voted out is an episode's, on a show that votes people out; about one or the next one, never both or each", () => {
  const at = (x, ctx = pg.ctx) => G.specProblems({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [x] }, ctx).map((p) => p.at);
  assert.deepEqual(at(VOTES), []);
  assert.deepEqual(at({ ...VOTES, settle: { by: "results", take: "votes" } }), [], "everyone's votes added up");
  assert.deepEqual(at({ ...VOTES, asked: "once" }), ["ask[0].asked", "ask[0].asked"]);
  assert.deepEqual(at({ ...VOTES, over: 3 }), ["ask[0].asked", "ask[0].asked"]);
  assert.deepEqual(at(VOTES, { ...pg.ctx, votes: false }), ["ask[0].settle"]);
  assert.deepEqual(at({ ...VOTES, settle: { ...VOTES.settle, who: "x" } }), ["ask[0].settle.about"]);
  assert.deepEqual(at({ ...VOTES, settle: { ...VOTES.settle, about: "first" } }), ["ask[0].settle.about"]);
  assert.deepEqual(at({ ...IDOLS, each: "person" }), ["ask[0].each"]);
  assert.deepEqual(at({ ...IDOLS, settle: { ...IDOLS.settle, take: "who" }, answer: "person", line: undefined }), ["ask[0].settle"]);
  assert.deepEqual(at({ ...IDOLS, asked: "once" }), [], "one person's count over the game is fine");
});

test("grading the votes against, and a moment about whom", () => {
  const facts = (eps) => ({ from: 1, to: null, over: false, episodes: new Map(eps), winner: null, ended: false, order: null, names: new Map() });
  const idols = (m) => ({ events: new Map([["idolPlayed", [...m.values()].reduce((a, b) => a + b, 0)]]), who: new Map([["idolPlayed", m]]) });
  const f = facts([
    // Episode 1: b voted out with 5 against, a got 2; a played 1 idol, c 2.
    [1, { out: ["b"], in: ["a", "b", "c", "d"], votedOut: ["b"], votesAgainst: new Map([["b", 5], ["a", 2]]), ...idols(new Map([["a", 1], ["c", 2]])) }],
    // Episode 2: a double boot, c then d (c 3 against, d 4): the first one, c.
    [2, { out: ["c", "d"], in: ["a", "c", "d"], votedOut: ["c", "d"], votesAgainst: new Map([["c", 3], ["d", 4]]), ...idols(new Map()) }],
    // Episode 3: nobody voted out (a quit).
    [3, { out: ["a"], in: ["a"], votedOut: [], votesAgainst: new Map(), ...idols(new Map()) }],
    // Episode 4: research's votes don't add up.
    [4, { out: ["e"], in: ["e", "f"], votedOut: ["e"], votesAgainst: null, ...idols(new Map()) }],
    // Episode 5: who went home is in, research's record isn't yet.
    [5, { out: ["f"], in: ["f", "g"], votedOut: ["f"], events: null, who: null }],
  ]);
  const v = (x, n) => G.verdictOf(q(x), n, f);
  const grade = (x, n) => Object.fromEntries(G.pointsFor(q(x), v(x, n), [{ playerId: "ann", answer: "over" }, { playerId: "bo", answer: "under" }], f));
  assert.equal(v(VOTES, 1).value, 5);
  assert.deepEqual(grade(VOTES, 1), { ann: 2 }, "5 against: over 4.5");
  assert.deepEqual(grade({ ...VOTES, line: 5.5 }, 1), { bo: 2 }, "under 5.5");
  assert.equal(v(VOTES, 2).value, 3, "a double boot: the first one voted out");
  assert.deepEqual(v(VOTES, 3), { state: "off", why: "Nobody was voted out" });
  assert.deepEqual(v(VOTES, 4), { state: "off", why: "Research's votes don't add up" });
  assert.deepEqual(v(VOTES, 5), { state: "waiting" });
  assert.equal(v({ ...VOTES, settle: { by: "results", take: "votes" } }, 1).value, 7, "everyone's added up");
  assert.equal(v({ ...VOTES, settle: { by: "results", take: "votes", who: "a" } }, 1).value, 2);
  assert.equal(v({ ...VOTES, settle: { by: "results", take: "votes", who: "c" } }, 1).value, 0, "in, and nobody voted for them");
  assert.deepEqual(v({ ...VOTES, settle: { by: "results", take: "votes", who: "b" } }, 2), { state: "off", why: "They had gone home" });
  // A moment about one person, about the next one voted out.
  assert.equal(v(IDOLS, 1).value, 1);
  assert.equal(v({ ...IDOLS, settle: { ...IDOLS.settle, who: "c" } }, 1).value, 2);
  assert.equal(v({ ...IDOLS, settle: { ...IDOLS.settle, who: undefined, about: "votedOut" } }, 1).value, 0, "b played none");
  assert.deepEqual(v({ ...IDOLS, settle: { ...IDOLS.settle, who: undefined, about: "votedOut" } }, 3), { state: "off", why: "Nobody was voted out" });
  assert.deepEqual(v({ ...IDOLS, answer: "yesNo", line: undefined, settle: { ...IDOLS.settle, take: "happened", who: "c" } }, 1).right, ["yes"]);
  // Over the game (asked once), one person's: what they did while in.
  const once = { ...IDOLS, asked: "once", settle: { ...IDOLS.settle, who: "c" } };
  const g = { ...f, over: true, episodes: new Map([...f.episodes].filter(([n]) => n <= 2)) };
  assert.equal(G.verdictOf(q(once), 0, g).value, 2);
});

// ---- the facts, from a league's state ----

const CTX = { moments: [{ id: "idolPlayed", label: "Played an idol", defaultPoints: 2, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, votes: true, phases: [{ id: "premerge" }, { id: "merged" }] };
function league() {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 6; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [VOTES] }, { ctx: CTX }), []);
  for (let n = 1; n <= 3; n++) S.ensureEpisodeNumber(s, n, false);
  return s;
}
const ep = (s, n) => s.episodes.find((e) => e.number === n);
const cid = (s, i) => s.castaways[i].id;

test("the facts: who was voted out in the results' order, and the votes against them from a sure record that agrees", () => {
  const s = league();
  // Episode 1: C1 voted out, C0 C2 C3 voting C1, C1 voting C0.
  S.addElimination(s, ep(s, 1).id, cid(s, 1), "Voted Out");
  ep(s, 1).voteRecord = { sure: true, votes: [[0, 1], [2, 1], [3, 1], [1, 0]].map(([a, b]) => [cid(s, a), cid(s, b)]), out: [cid(s, 1)] };
  // Episode 2: C2 quits (not a vote), and no record yet.
  S.addElimination(s, ep(s, 2).id, cid(s, 2), "Quit");
  // Episode 3: C3 voted out, but research's record names C4.
  S.addElimination(s, ep(s, 3).id, cid(s, 3), "Voted Out");
  ep(s, 3).voteRecord = { sure: true, votes: [[0, 4]].map(([a, b]) => [cid(s, a), cid(s, b)]), out: [cid(s, 4)] };
  const f = S.AnswerLogic.facts(s);
  const e1 = f.episodes.get(1);
  assert.deepEqual(e1.votedOut, [cid(s, 1)]);
  assert.equal(e1.votesAgainst.get(cid(s, 1)), 3);
  assert.equal(e1.votesAgainst.get(cid(s, 0)), 1);
  const e2 = f.episodes.get(2);
  assert.deepEqual(e2.votedOut, [], "a quit isn't a vote out");
  assert.equal("votesAgainst" in e2, false, "no record: left out");
  assert.equal(f.episodes.get(3).votesAgainst, null, "a record that names someone else: not sure");
  assert.equal(G.verdictOf(q(VOTES), 1, f).value, 3);
  assert.equal(G.verdictOf(q(VOTES), 3, f).state, "off");
});
