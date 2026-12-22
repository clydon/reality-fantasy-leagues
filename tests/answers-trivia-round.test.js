// A trivia round once it's graded, a question of its own each (lane 7 part 17: answers.ts roundQuestions), so a night of three counts three
// ("2 of 3 right"), never one question "1 of 1 right". Pure: a read shaped by hand. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { roundQuestions, sheetNightWords, sheetMoveText } = jiti("../src/lib/server/answers.ts");

const item = (id, question, options, answer) => ({ id, episode: 5, kind: "cast", question, options, played: false, answer, why: null, source: null });
const person = (name, answer, you = false) => ({ playerId: name, userId: name, name, you, answer, right: true, earned: 0 });
const round = {
  id: "trivia", ask: "Trivia on Ep 5", answer: "trivia", points: 1, episode: 6, mine: { a: "Alexis", b: "14" },
  trivia: [item("a", "Who went home?", ["Alexis", "Carter"], "Alexis"), item("b", "How many were left?", ["14", "15"], "15"), item("c", "Off?", ["x"], null)],
  people: [person("Ann", { a: "Alexis", b: "14" }, true), person("Bo", { a: "Carter" })],
};

test("each question of the round, with everyone's answer to it", () => {
  const qs = roundQuestions(round, { state: "known", right: [] });
  assert.deepEqual(qs.map((q) => [q.ask, q.answer, q.round, q.mine, q.verdict.right]), [
    ["Who went home?", "choice", "trivia", "Alexis", ["Alexis"]],
    ["How many were left?", "choice", "trivia", "14", ["15"]],
  ]);
  assert.deepEqual(qs[0].people.map((p) => [p.name, p.answer, p.right, p.earned]), [["Ann", "Alexis", true, 1], ["Bo", "Carter", false, 0]]);
  // Someone who left one blank isn't wrong on it.
  assert.deepEqual(qs[1].people.map((p) => [p.answer, p.right]), [["14", false], [null, null]]);
});

test("a question about people is asked of people, so each is drawn with a face; a number stays a number", () => {
  const cast = [{ id: "c1", name: "Alexis" }, { id: "c2", name: "Carter" }];
  const qs = roundQuestions(round, { state: "known", right: [] }, cast);
  assert.deepEqual([qs[0].answer, qs[0].mine, qs[0].verdict.right, qs[0].people[1].answer], ["person", "c1", ["c1"], "c2"]);
  assert.deepEqual([qs[1].answer, qs[1].mine], ["choice", "14"]);
});

test("the night and the move in words", () => {
  const questions = roundQuestions(round, { state: "known", right: [] });
  assert.deepEqual(sheetNightWords({ questions, cast: [], groups: [], bank: null }, 6, new Map()), { head: "1 of 2 right", body: "+1 point" });
  assert.equal(sheetMoveText({ episode: 6, of: 1, answered: 0, ask: "Trivia on Ep 5", points: 1, trivia: true }), "Play the trivia");
});
