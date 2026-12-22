// A game of questions night by night, for its card's picture (docs/PLAN-play.md slice 1 part b; src/lib/game/asked-nights.ts): what each person
// got right and whom they said, a pot and who took it, a season call once it has locked, and never an answer to a question that hasn't been
// settled as far as this viewer has seen. Real grading on a small league; no server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { askedNights } = jiti("../src/lib/game/asked-nights.ts");
const S = require("../src/lib/game/state-logic.js");

const OUT = { id: "out", ask: "Who goes home?", answer: "person", points: 2, asked: "each", settle: { by: "results", take: "out" } };
const IMM = { id: "imm", ask: "Who wins immunity?", answer: "person", points: 1, asked: "each", settle: { by: "moment", moment: "individualImmunity", take: "who" } };
const WIN = { id: "win", ask: "Who wins?", answer: "person", points: 5, asked: "once", settle: { by: "results", take: "winner" } };
const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };

/** Six castaways and three players answering `ask`; `gone`: who left each episode, by their number. */
function league(ask, gone, score = {}) {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", "pickem");
  for (let i = 0; i < 6; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { spec: 1, get: { by: "none" }, count: null, score: { by: "answers", ...score }, rank: { by: "total" }, ask }, { ctx: CTX }), []);
  gone.forEach((i, k) => S.addElimination(s, S.ensureEpisodeNumber(s, k + 1, false).id, s.castaways[i].id, "Voted Out"));
  return s;
}
const A = (question, episode, by) => Object.entries(by).map(([playerId, answer]) => ({ playerId, question, episode, answer }));
const nights = (s, rows) => askedNights(s, rows, S.AnswerLogic.grade(s, rows), S.AnswerLogic.facts(s));

test("one question about a person: whom each said, right or wrong, what it brought; a night nobody has seen settled is never in it", () => {
  const s = league([OUT], [5, 4]);
  const c = (i) => s.castaways[i].id;
  const n = nights(s, [...A("out", 1, { ann: c(5), bo: c(0) }), ...A("out", 2, { ann: c(1) }), ...A("out", 3, { ann: c(2), bo: c(3), cy: c(3) })]);
  assert.deepEqual(n.seats, {
    ann: [{ episode: 1, right: 1, of: 1, got: 2, who: c(5) }, { episode: 2, right: 0, of: 1, got: 0, who: c(1) }],
    bo: [{ episode: 1, right: 0, of: 1, got: 0, who: c(0) }],
    cy: [],
  });
  assert.equal(n.pot, undefined);
  // Nothing settled yet: nothing to show, though everyone has answered.
  assert.equal(nights(league([OUT], []), A("out", 1, { ann: c(5), bo: c(0) })), null);
});

test("several questions a night: how many of them, never whom; one that never happened isn't one of them", () => {
  const s = league([OUT, IMM], [5, 4]);
  const c = (i) => s.castaways[i].id;
  S.addScoringEvent(s, s.episodes.find((e) => e.number === 1).id, "individualImmunity", c(0));
  const n = nights(s, [...A("out", 1, { ann: c(5) }), ...A("imm", 1, { ann: c(0) }), ...A("out", 2, { ann: c(5) })]);
  assert.deepEqual(n.seats.ann[0], { episode: 1, right: 2, of: 2, got: 3 });
  assert.equal(n.seats.ann[1].who, undefined);
});

test("a pot that rolls over: what it stood at each night, and who took it", () => {
  const s = league([{ ...OUT, rollover: true }], [5, 4, 3]);
  const c = (i) => s.castaways[i].id;
  const n = nights(s, [...A("out", 1, { ann: c(0), bo: c(1) }), ...A("out", 2, { ann: c(4), bo: c(1) }), ...A("out", 3, { ann: c(0) })]);
  assert.deepEqual(n.pot, [{ episode: 1, worth: 2, carries: true, took: [] }, { episode: 2, worth: 4, carries: false, took: ["ann"] }, { episode: 3, worth: 2, carries: true, took: [] }]);
});

test("stakes: what was on the night beside what it did", () => {
  const s = league([{ ...OUT, points: 0, wager: "total" }], [5], { bank: { start: 100 } });
  const c = (i) => s.castaways[i].id;
  const n = nights(s, A("out", 1, { ann: { answer: c(5), stake: 40 }, bo: { answer: c(0), stake: 30 } }));
  assert.deepEqual([n.seats.ann[0], n.seats.bo[0]], [{ episode: 1, right: 1, of: 1, got: 40, who: c(5), staked: 40 }, { episode: 1, right: 0, of: 1, got: -30, who: c(0), staked: 30 }]);
});

test("a season call is everyone's once the game has started, and nobody's while it can still change", () => {
  const rows = (s) => A("win", 0, { ann: s.castaways[1].id, bo: s.castaways[2].id });
  const s = league([WIN], [5]);
  assert.deepEqual(nights(s, rows(s)).once, { ask: "Who wins?", named: { ann: [s.castaways[1].id], bo: [s.castaways[2].id] } });
  const before = league([WIN], []);
  assert.equal(nights(before, rows(before)), null);
  // Open until the finale (it can be changed as the season goes): kept.
  const open = league([{ ...WIN, asked: undefined, closes: "finale" }], [5]);
  assert.equal(nights(open, rows(open)), null);
});
