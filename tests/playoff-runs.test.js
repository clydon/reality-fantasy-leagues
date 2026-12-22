// How far each seat went in a head to head's playoffs, in words (src/lib/game/playoff-runs.ts), and the lines that read it (modules.ts):
// lane 7 part 11. The bracket is the engine's own view (MatchupLogic.view's `playoffs`).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { playoffRun, runWords, runTail, wonFinal } = jiti("../src/lib/game/playoff-runs.ts");
const M = jiti("../src/lib/game/modules.ts");

const game = (a, b, aPoints, bPoints, winner) => ({ a, b, aPoints, bPoints, winner });
const semis = { episode: 12, played: true, games: [game("ada", "jordan", 3.5, 6, "jordan"), game("alex", "riley", 10.5, 3.5, "alex")] };
const po = (over) => ({ rounds: 2, seeds: ["ada", "alex", "riley", "jordan"], champion: null, bracket: [semis, { episode: 13, played: false, games: [game("jordan", "alex", null, null, null)] }], ...over });
const words = (p, id) => {
  const r = playoffRun(p, id);
  return r && runWords(r);
};

test("nothing before the seeds, or without playoffs", () => {
  assert.equal(playoffRun(null, "alex"), null);
  assert.equal(playoffRun(po({ seeds: null, bracket: [] }), "alex"), null);
});

test("the playoffs under way: who's still in and where, who went out, who never got in", () => {
  assert.equal(words(po(), "alex"), "In the final");
  assert.equal(words(po(), "ada"), "Out in the semifinal");
  assert.equal(words(po(), "sam"), "Missed the playoffs");
  const first = po({ bracket: [{ ...semis, played: false, games: semis.games.map((g) => ({ ...g, aPoints: null, bPoints: null, winner: null })) }] });
  assert.equal(words(first, "ada"), "In the semifinal");
  assert.equal(wonFinal(po()), false);
});

test("the final played: won, lost, and the level one the better seed won", () => {
  const done = po({ champion: "alex", bracket: [semis, { episode: 13, played: true, games: [game("jordan", "alex", 5, 8, "alex")] }] });
  assert.equal(words(done, "alex"), "Won the final");
  assert.equal(words(done, "jordan"), "Lost the final");
  assert.equal(words(done, "ada"), "Out in the semifinal");
  assert.deepEqual(playoffRun(done, "jordan").score, { mine: 5, theirs: 8 });
  assert.equal(playoffRun(done, "jordan").vs, "alex");
  assert.equal(wonFinal(done), true);
  const level = po({ champion: "alex", bracket: [semis, { episode: 13, played: true, games: [game("jordan", "alex", 8, 8, "alex")] }] });
  assert.equal(words(level, "alex"), "Won the final · better season");
  assert.equal(runTail(playoffRun(level, "alex")), "won the final");
});

test("a bye goes through; a bigger bracket names its rounds; a season over before the final has no final to name", () => {
  const bye = { rounds: 2, seeds: ["a", "b", "c"], champion: null, bracket: [{ played: true, games: [game("a", null, null, null, "a"), game("b", "c", 4, 2, "b")] }, { played: false, games: [game("a", "b", null, null, null)] }] };
  assert.equal(words(bye, "a"), "In the final");
  assert.equal(playoffRun(bye, "a").score, null);
  const big = { rounds: 4, seeds: ["a", "b"], champion: null, bracket: [{ played: true, games: [game("a", "b", 4, 2, "a")] }] };
  assert.equal(words(big, "b"), "Out in round 1");
  assert.equal(words(big, "a"), "In the quarterfinal");
  const cut = po({ champion: "alex" });
  assert.equal(words(cut, "alex"), "Won on the better season");
  assert.equal(words(cut, "jordan"), "Out when the season ended");
  assert.equal(wonFinal(cut), false);
});

test("the end line says a final decided it; the final's night never says it's won", () => {
  assert.equal(M.endHowOf({ lead: "head-to-head", seats: [{ place: 1, value: 3 }, { place: 2, value: 2 }], final: true }), "won the final");
  assert.equal(M.lifeWords({ life: "end", game: "Rivals", how: "won the final", winners: ["Jordan P"], you: { place: 4, tied: false, won: false } }).line, "Jordan won the final · you were 4th");
  assert.equal(M.lifeWords({ life: "end", game: "Rivals", how: "won the final", winners: ["You"], you: { place: 1, tied: false, won: true } }).line, "You won the final");
  const seats = [{ name: "Alex", place: 1, value: 5.5, you: true }, { name: "Jordan", place: 2, value: 3.5 }];
  const tonight = { next: "Jordan", bye: null, round: "Final", out: false, last: null };
  assert.equal(M.leadWords({ lead: "head-to-head", seats, match: tonight, live: { you: 4, them: 1 }, tonight: true }).fact, "The final · up 3 on Jordan");
  assert.equal(M.leadWords({ lead: "head-to-head", seats, match: { ...tonight, next: null, round: null, out: true }, tonight: true, finalNow: "The final: Jordan 1, Riley 3" }).fact, "The final: Jordan 1, Riley 3");
});

test("a race reached tonight says who got there, never 0 points to the finish", () => {
  const seats = [{ name: "Alex", place: 1, value: 51, you: true }, { name: "Riley", place: 2, value: 44 }];
  assert.equal(M.leadWords({ lead: "race", raceTo: 50, seats }).fact, "You reached 50");
  assert.equal(M.leadWords({ lead: "race", raceTo: 50, seats: seats.map((s) => ({ ...s, you: !s.you })) }).fact, "Alex reached 50");
});
