// A season told to a writer who mustn't know what it is (BACKLOG 1096; src/lib/game/blind.ts), and what's asked of one with it: a season's own bingo squares and trivia on an episode with later ones out.
// Made-up people on a made-up show. That nothing later ever gets into it is scripts/dev-test/check-guesses-past.js's, over a real database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { blindOf, named } = jiti("../src/lib/game/blind.ts");
const { buildBingoPrompt, buildCheckPrompt, readAnswer, parseBingoAnswer } = require("../db/bingo-research.js");
const Trivia = require("../db/trivia-research.js");
const { madePrompt } = require("../src/lib/game/game-words/made.js");

const seeded = (n = 11) => () => ((n = (n * 16807) % 2147483647), n / 2147483647);
const person = (name, called = name.split(" ")[0], gone = false) => ({ name, goesBy: called, called, gone });
const PAST = {
  story: false, groups: ["Zanzu", "Raiders"],
  people: [person("Rose Quill"), person("Dev Marsh"), person("Mo Finch"), person("Danny K. Orr", "Danny K."), person("Kim Dale", "Kim", true), person("Sam Vane")],
  parts: [{ name: "Reward challenge", by: "result", every: true, seen: true }, { name: "The Zigzag", by: "headToHead", every: true, seen: true }, { name: "The Reckoning", by: "vote", every: false, seen: false }],
  nights: [
    { n: 1, words: "Rose beat Dev at Port Zebra, and host Bill Zed gave her $50,000. Danny K. fell out with Mo.", did: [{ label: "Won the Zigzag", who: ["Dev Marsh"] }] },
    { n: 2, words: "The Raiders sent Kim home in 2019 on Day 12. Rose found an idol under the Zigzag.", did: [{ label: "Went home", who: ["Kim Dale"] }] },
  ],
};
const REAL = ["Rose", "Quill", "Dev", "Marsh", "Danny", "Kim", "Sam", "Zanzu", "Raiders", "Zigzag", "Reckoning", "Zebra", "Bill", "Zed", "50,000", "2019", "Day 12", "Zeal Isle"];
const says = (text) => REAL.filter((x) => new RegExp(`(?<![\\p{L}\\p{N}])${x}(?![\\p{L}\\p{N}])`, "u").test(text));
const told = () => ({ ...blindOf(PAST, 2, seeded()), show: null, premise: null, avoid: ["Won the duel"] });
const given = (b, name) => b.names.find((x) => x.name === name).to;

test("nothing it's told says whose it is, and what came home has everybody's own names again", () => {
  const b = told();
  assert.deepEqual(says(JSON.stringify([b.nights, b.still, b.gone, b.parts, b.avoid])), []);
  assert.equal(b.gone.length, 1);
  assert.ok(!b.parts.join(" ").includes("some episodes"), "a part of it nobody's seen yet isn't told of");
  assert.deepEqual(told().nights, b.nights, "the same each time");
  assert.equal(b.back(`${given(b, "Rose Quill")} fell out with ${given(b, "Mo Finch")}`), "Rose fell out with Mo");
  assert.equal(named("Kit beat Sage", [{ to: "Kit", real: "Sage" }, { to: "Sage", real: "Kit" }]), "Sage beat Kit");
});

test("a season's own squares: no season, no searching, and never asked without what its writer's told", () => {
  const b = told();
  const ctx = { showName: "Zeal Isle", season: 4, episode: null, kind: "competition", avoid: ["Beat the Reckoning"], premise: "Zeal Isle: Rose again", blind: b };
  for (const p of [buildBingoPrompt(ctx), buildCheckPrompt({ ...ctx, squares: [{ label: "Rose falls in the Zigzag", likelihood: "maybe" }] })]) {
    assert.deepEqual(says(p), []);
    assert.match(p, /don't search the web/i);
    assert.doesNotMatch(p, /season 4|Reckoning/);
  }
  assert.match(buildBingoPrompt({ ...ctx, blind: { ...b, show: "Zeal Isle" } }), /the TV show Zeal Isle/, "a show with other seasons says nothing of which by its name");
  assert.throws(() => buildBingoPrompt({ ...ctx, blind: null }), /isn't told/);
  // One for an episode still to come is as it was: nobody knows it.
  assert.match(buildBingoPrompt({ showName: "Zeal Isle", season: 4, episode: 6, stillIn: [] }), /Search the web for Zeal Isle season 4/);
  const answer = JSON.stringify({ squares: [{ square: `Somebody falls in the ${b.parts[1].replace(/^The |:.*$/g, "")}`, likelihood: "maybe" }] });
  assert.equal(parseBingoAnswer(readAnswer(answer, b), { names: [] }).squares[0].label, "Somebody falls in the Zigzag");
});

test("trivia on an episode with later ones out is written and checked from our own record of it", () => {
  const b = told();
  const about = { showName: "Zeal Isle", season: 4, term: "castaways", cast: PAST.people.map((c) => ({ name: c.name, out: c.gone ? 2 : null })), later: true, blind: b };
  const write = Trivia.buildTriviaPrompt({ ...about, episode: 2 });
  assert.deepEqual(says(write), []);
  assert.match(write, /Episode 1: \p{Lu}\S+ beat/u);
  assert.match(write, /Don't search the web/);
  const [rose, dev, mo, sam] = ["Rose Quill", "Dev Marsh", "Mo Finch", "Sam Vane"].map((x) => given(b, x));
  const answer = JSON.stringify({ found: true, questions: [{ episode: 2, question: `Who found an idol under the duel?`, options: [rose, dev, mo, sam], answer: rose, why: `${rose} found it.` }] });
  const parsed = Trivia.parseTriviaAnswer(Trivia.readAnswer(answer, b), 2, PAST.people.map((c) => c.name), { "Danny K. Orr": "Danny K." }, true);
  assert.deepEqual(parsed.dropped, []);
  assert.deepEqual([parsed.questions[0].kind, parsed.questions[0].answer, parsed.questions[0].source, parsed.questions[0].why], ["cast", "Rose Quill", "", "Rose found it."]);
  const check = Trivia.buildCheckPrompt({ ...about, episode: 2, questions: parsed.questions });
  assert.deepEqual(says(check), []);
  assert.throws(() => Trivia.buildTriviaPrompt({ ...about, blind: null, episode: 2 }), /isn't told/);
  // The latest to air is as it was.
  assert.match(Trivia.buildTriviaPrompt({ ...about, later: false, blind: undefined, episode: 2 }), /Search the web for Zeal Isle season 4/);
});

test("made-for games are asked for without saying which show", () => {
  const p = madePrompt({ pack: { page: "this show" }, manual: "", menu: { kinds: [], wins: [], twists: [], bets: [] } });
  assert.match(p, /doesn't say which show it is/);
  assert.doesNotMatch(p, /what you know about the show/);
});
