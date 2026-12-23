// A couch's own moments, looked up by our AI (2026-12-23; src/lib/server/own-looks.ts): what's in a rulebook, how a look and a person's
// word settle one, the ask that counts, and the check that gives other words. Pure, no database: the doors, the run and the games are
// scripts/dev-test/check-own-looks.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { settleCouchMoment } = jiti("../src/lib/game/couch-answers.ts");
const { contextOf } = jiti("../src/lib/game/question-choices.ts");
const MR = require("../db/moments-research.js");
const W = require("../src/lib/game/game-words/index.js");
const G = require("../src/lib/game/game-spec/index.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");

const CRIES = { id: "someoneCries", label: "Someone cries", counted: "yesNo", answeredBy: "league", aiFrom: 6 };
const BASE = BUILT_IN_BLOCKS.survivor.blocks;
const withOwn = (m = CRIES) => ({ ...JSON.parse(JSON.stringify(BASE)), customMoments: [...(BASE.customMoments || []), m] });
const a = (userId, picks, at, runs = false) => ({ userId, runs, picks, at });
const look = (happened, ...names) => ({ happened, picks: names.map((name) => ({ name })) });

test("in a rulebook: the couch's own, looked for from an episode on; one that can't be is refused", () => {
  assert.deepEqual(blocksProblems(withOwn()), []);
  assert.deepEqual(blocksProblems(withOwn({ ...CRIES, counted: "eachTime" })), []);
  const m = momentsFor(withOwn()).find((x) => x.id === "someoneCries");
  assert.equal(m.aiFrom, 6);
  assert.equal(m.answeredBy, "league", "still the couch's own: nobody else's, and a person's word stands over our AI's");
  for (const bad of [{ aiFrom: 0 }, { answeredBy: "research" }, { counted: "perUnit" }]) assert.ok(blocksProblems(withOwn({ ...CRIES, ...bad })).some((p) => /aiFrom/.test(p.at)), JSON.stringify(bad));
});

test("a game can ask about one our AI looks for, and not about one only the couch can say", () => {
  const spec = { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "c", ask: "Will someone cry?", answer: "yesNo", points: 1, asked: "each", settle: { by: "moment", moment: "someoneCries", take: "happened" } }] };
  assert.deepEqual(G.specProblems(spec, contextOf({ blocks: withOwn() })), []);
  assert.ok(G.specProblems(spec, contextOf({ blocks: withOwn({ ...CRIES, aiFrom: undefined }) })).length > 0);
});

test("what our AI found is the result till a person says otherwise; what it couldn't tell waits for one", () => {
  assert.deepEqual(settleCouchMoment([], "yesNo", look("yes", "Eric"), true), { settled: [{ name: "Eric" }], by: "ai", waiting: [] });
  assert.deepEqual(settleCouchMoment([], "yesNo", look("no"), true), { settled: [], by: "ai", waiting: [] });
  assert.equal(settleCouchMoment([], "yesNo", look("unknown"), true).by, null);
  assert.equal(settleCouchMoment([], "yesNo", look(null), true).by, null);
  // One person's word, the newest, over our AI's or where it couldn't tell; nobody at all is an answer.
  const danny = settleCouchMoment([a("jordan", [{ name: "Eric" }], 1), a("sam", [{ name: "Danny" }], 2)], "yesNo", look("yes", "Eric"), true);
  assert.deepEqual([danny.by, danny.settled], ["person", [{ name: "Danny" }]]);
  assert.deepEqual(settleCouchMoment([a("sam", [], 1)], "yesNo", look("yes", "Eric"), true), { settled: [], by: "person", waiting: [] });
  assert.equal(settleCouchMoment([a("sam", [{ name: "Danny" }], 9), a("alex", [{ name: "Eric" }], 1, true)], "yesNo", look("unknown"), true).by, "runner");
  // A count, kept only where it's counted.
  const twice = { happened: "yes", picks: [{ name: "Eric", times: 2 }] };
  assert.deepEqual(settleCouchMoment([], "eachTime", twice, true).settled, [{ name: "Eric", times: 2 }]);
  assert.deepEqual(settleCouchMoment([], "yesNo", twice, true).settled, [{ name: "Eric" }]);
});

test("the ask counts one that scores every time, and leaves a yes or no's words as they were", () => {
  const o = { showName: "Survivor", season: 51, episode: 6, cast: ["Ann Lee", "Bo Ray"], term: "castaways" };
  const p = MR.buildMomentsPrompt({ ...o, moments: [{ id: "cries", question: "This episode, who cried?", counted: "eachTime" }, { id: "fell", question: "This episode, who fell?", counted: "yesNo" }] });
  assert.match(p, /cries: This episode, who cried\? And how many times each\?/);
  assert.match(p, /"cries": \{"happened": "unknown", "who": \[\], "times": \{\}, "sure": "low"/);
  assert.match(p, /"fell": \{"happened": "unknown", "who": \[\], "sure": "low"/);
  assert.match(p, /- times: how many times/);
  assert.doesNotMatch(MR.buildMomentsPrompt({ ...o, moments: [{ id: "fell", question: "Who fell?" }] }), /times/);
  const said = (x) => MR.parseMomentsAnswer(JSON.stringify({ moments: { cries: { happened: "yes", who: ["Ann Lee", "Bo Ray"], sure: "high", ...x } } }), ["cries"], o.cast).moments.cries;
  assert.deepEqual(said({ times: { "ann lee": 3, "Bo Ray": 1, Zed: 4 } }).times, { "Ann Lee": 3 }, "two or more, of whoever it named");
  assert.equal(said({ times: { "Ann Lee": 99 } }).times["Ann Lee"], 20);
  assert.equal(said({}).times, undefined, "none given: once");
});

test("the check behind it: rated, with other words where recaps hardly ever say such a thing", () => {
  const p = W.ownMomentsPrompt({ pack: W.packOf({ label: "Survivor 51" }), moments: ["sad vibes", "Someone cries"] });
  assert.match(p, /1\. [\s\S]*sad vibes[\s\S]*2\. [\s\S]*Someone cries/);
  assert.match(p, /"nearest": \[.*\], "better": null \| \{ "label": "\.\.\.", "question": "\.\.\." \} \}/);
  assert.match(p, /- better: only when reliable is "low"/);
  const [vibes, cries] = W.readMoments(JSON.stringify([
    { reliable: "low", about: "person", question: "Who had sad vibes?", label: "Sad vibes", better: { label: "Somebody cries at the Tribal Council", question: "This episode, who cried at the Tribal Council?" } },
    { reliable: "medium", about: "person", question: "This episode, who cried?", label: "Cried", better: { label: "Half a wording" } },
  ]), 2);
  assert.equal(vibes.better.label, "Somebody cries at the Tribal Council");
  assert.equal(cries.better, undefined, "one with no question isn't one");
});
