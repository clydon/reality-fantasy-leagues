// A game of questions' night in the bell's words (lane 5, docs/design-round/l5-shape.md C38: answers.ts sheetNightWords, read by
// push-events.ts notifyGameNight at your reveal): a sheet's right answers and points, a ranking's boot as you ranked them, a bank's net
// and bank, season calls only when one of yours went home that episode. Pure: a sheet read shaped by hand. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { sheetNightWords } = jiti("../src/lib/server/answers.ts");

const cast = [
  { id: "c1", name: "Carter Smith", photo: null },
  { id: "c2", name: "Jenna Lee", photo: null },
  { id: "c3", name: "Sharonda Bell", photo: null },
];
const me = (answer, right, earned) => ({ playerId: "p1", name: "Alex", you: true, answer, right, earned });
const q = (o) => ({ id: "q", episode: 5, ticket: null, asked: "each", answer: "person", pick: null, people: [], verdict: { state: "known", right: ["c1"] }, ...o });
const read = (questions, bank = null) => ({ cast, questions, bank });

test("a sheet: right answers of those settled, and the episode's points", () => {
  const d = read([q({ id: "boot", people: [me("c1", true, 2)] }), q({ id: "imm", people: [me("c2", false, 0)] }), q({ id: "idol", answer: "yesNo", people: [me("yes", true, 2)] }), q({ id: "later", episode: 6, people: [me("c3", null, 0)] })]);
  assert.deepEqual(sheetNightWords(d, 5, new Map()), { head: "2 of 3 right", body: "+4 points" });
  assert.deepEqual(sheetNightWords(read([q({ people: [me("c2", false, 0)] })]), 5, new Map()), { head: "0 of 1 right", body: "No points this episode" });
  assert.equal(sheetNightWords(read([q({ people: [] })]), 5, new Map()), null, "nothing of yours: nothing said");
  // Lane 5's end: two of four settled, the others waiting or void, says the page's "2 right", never "2 of 2 right".
  const part = read([q({ id: "boot", people: [me("c1", true, 2)] }), q({ id: "imm", people: [me("c1", true, 1)] }), q({ id: "idol", answer: "yesNo", verdict: { state: "waiting" }, people: [me("yes", null, 0)] }), q({ id: "fire", verdict: { state: "off" }, people: [me("c2", null, 0)] })]);
  assert.deepEqual(sheetNightWords(part, 5, new Map()), { head: "2 right", body: "+3 points" });
});

test("a week of a sport's games: each pick counts, as its row on the reveal counts them, a game called off in neither", () => {
  const g = (home, away, status = "final") => ({ status, sides: [{ id: "h", score: home }, { id: "a", score: away }] });
  const week = new Map([["1", g(24, 17)], ["2", g(20, 27)], ["3", g(21, 13)], ["4", g(0, 0, "off")]]);
  const picks = (answer, earned) => read([q({ id: "winner", answer: "side", each: "game", verdict: { state: "known", right: [], each: {} }, people: [me(answer, earned > 0, earned)] })]);
  assert.deepEqual(sheetNightWords(picks({ 1: "h", 2: "h", 3: "h", 4: "h" }, 2), 5, new Map(), week), { head: "2 of 3 right", body: "+2 points" });
  assert.equal(sheetNightWords(picks({ 1: { answer: "a" }, 2: { answer: "h" } }, 0), 5, new Map(), week).head, "0 of 2 right", "ranked picks, none right");
});

test("a ranking: the boot as you ranked them", () => {
  const d = read([q({ answer: "confidence", people: [me(["c3", "c1", "c2"], true, 17)] })]);
  assert.deepEqual(sheetNightWords(d, 5, new Map()), { head: "your 2nd went home", body: "+17 points" });
});

test("a bank: the night's net and the bank after it, whole numbers", () => {
  const bank = { nights: [{ episode: 5, staked: 150, net: 170.4, covered: 0, lapsed: 0, after: 1217 }] };
  assert.deepEqual(sheetNightWords(read([], bank), 5, new Map()), { head: "+170", body: "Bank 1,217" });
  assert.equal(sheetNightWords(read([], { nights: [{ episode: 5, staked: 0, net: 0, covered: 0, lapsed: 100, after: 1047 }] }), 5, new Map()), null, "no bets: nothing said");
});

test("season calls: only a call of yours that went home that episode", () => {
  const once = (o) => q({ episode: null, asked: "once", verdict: null, ...o });
  const d = read([once({ id: "win", people: [me("c2", null, 0)] }), once({ id: "top", pick: 3, people: [me(["c1", "c2", "c3"], null, 0)] })]);
  assert.deepEqual(sheetNightWords(d, 5, new Map([["c2", 5]])), { head: "Jenna, your winner, is out", body: "Your other calls still stand" });
  assert.deepEqual(sheetNightWords(read([once({ id: "top", pick: 3, people: [me(["c1", "c2", "c3"], null, 0)] })]), 5, new Map([["c1", 5]])), { head: "Carter, one of your final three, is out", body: "2 of 3 still in" });
  assert.equal(sheetNightWords(d, 5, new Map([["c2", 4]])), null, "out an episode before: no news tonight");
});
