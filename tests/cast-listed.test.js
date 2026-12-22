"use strict";
// What the show calls someone, in the questions we ask an AI and in what comes back (src/lib/game/formats/cast-listed.js): a list says
// "Danny Kilby (the show says Kilby)" and nothing else changes; where nobody goes by anything else a question is word for word what it
// was (the recorded seasons are found by it); and an answer that says "Kilby", or "Boston Rob" for Rob Mariano, lands on them.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
process.env.AUTH_DATABASE_URL ||= "postgres://nobody@127.0.0.1:1/none"; // never connected
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { listedAs, listed, listedNote, whoIs, rosterOf, calledIn } = require("../src/lib/game/formats/cast-listed.js");
const Codes = require("../src/lib/game/formats/answer-codes.js");
const Research = require("../db/episode-research.js");
const Bot = require("../db/bot-research.js");
const Facts = require("../db/facts-research.js");
const Moments = require("../db/moments-research.js");
const Calls = require("../db/show-call-research.js");
const Trivia = require("../db/trivia-research.js");
const Bingo = require("../db/bingo-research.js");
const BotCall = require("../db/call-research.js");
const Formats = require("../src/lib/game/formats/index.js");
const EpisodeFacts = require("../src/lib/game/formats/episode-facts.js");
const Wikis = require("../src/lib/game/sources/wiki-survivor.js");
const SurvivoR = require("../src/lib/game/sources/survivor-r.js");

const NAMES = ["Danny Kilby", "Rob Mariano", "Chris “CT” Tamburello", "Maggie Nestor"];
const CALLED = { "Danny Kilby": "Kilby", "Rob Mariano": "Boston Rob" };
const NOTE = "What the show says is there to help you find them: in your answer, write the name before it.";

test("a list says what the show calls someone only where the name doesn't say it already", () => {
  assert.deepEqual(listed(NAMES, CALLED), ["Danny Kilby (the show says Kilby)", "Rob Mariano (the show says Boston Rob)", "Chris “CT” Tamburello", "Maggie Nestor"]);
  assert.equal(listedAs("Chris “CT” Tamburello", "CT"), "Chris “CT” Tamburello", "his nickname is in his name");
  assert.equal(listedAs("Kween Kong", "Kween Kong"), "Kween Kong");
  assert.equal(listedAs("Maggie Nestor", "maggie"), "Maggie Nestor");
  assert.deepEqual(listed(NAMES), NAMES);
  assert.equal(listedNote(NAMES, CALLED), NOTE);
  assert.equal(listedNote(NAMES, {}), null);
  assert.deepEqual(calledIn([{ name: "Danny Kilby", goesBy: "Kilby" }, { name: "Maggie Nestor", goesBy: null }]), { "Danny Kilby": "Kilby" });
});

test("whose name an answer says: the one on the list, or the one the show calls that; never a first name alone, nor part of one", () => {
  const is = (said) => whoIs(said, [...NAMES, "Danny Reed"], CALLED);
  assert.equal(is("danny kilby"), "Danny Kilby");
  assert.equal(is("Kilby"), "Danny Kilby");
  assert.equal(is("Danny Kilby (the show says Kilby)"), "Danny Kilby", "the list's own words, given back");
  assert.equal(is("Boston Rob"), "Rob Mariano");
  assert.equal(is("CT"), "Chris “CT” Tamburello");
  assert.equal(is("Chris Tamburello"), "Chris “CT” Tamburello");
  for (const nobody of ["Rob", "Danny", "Maggie", "Nestor", "Jeff", "", null]) assert.equal(is(nobody), null, String(nobody));
  assert.equal(whoIs("Ace", ["Al Dunn", "Bo Dunn"], { "Al Dunn": "Ace", "Bo Dunn": "Ace" }), null, "two called the same");
});

// Each question about the cast, with nobody's name known and with two: every line the same but the list's (and its note).
const format = Formats.formatFor("survivor");
const terms = { castaway: "castaway", castaways: "castaways", tribe: "tribe" };
const cast = (called) => NAMES.map((name) => ({ name, ...(called[name] ? { goesBy: called[name] } : {}), out: name === "Rob Mariano" ? 2 : null }));
const checklist = format.data.research.checklist;
const rand = () => {
  let n = 7;
  return () => ((n = (n * 16807) % 2147483647), (n - 1) / 2147483646);
};
const QUESTIONS = {
  "the checklist in codes": (called) => Codes.buildQuestion(Codes.makeBook({ checklist, people: NAMES.slice(0, 2), others: NAMES.slice(2), rand: rand() }), { show: "Survivor", season: 51, episode: 4, origin: "https://x", called }),
  "the write-up in codes": (called) => Codes.buildQuestion(Codes.makeBook({ story: true, rand: rand() }), { show: "Survivor", season: 51, episode: 4, origin: "https://x", cast: NAMES, called }),
  "the full research": (called) => Object.values(Research.buildPrompt({ showName: "Survivor", season: 51, episodeNumber: 4, castNames: NAMES, called, castGroups: { "Danny Kilby": "Toka" }, terms, format })).join("\n"),
  "the full research, pasted": (called) => Research.buildPastePrompt({ showName: "Survivor", season: 51, episodeNumber: 4, castNames: NAMES, called, terms, format }, [], { structured: true }),
  "the quick check": (called) => Bot.buildQuickPrompt({ showName: "Survivor", season: 51, episodeNumber: 4, castNames: NAMES, called, terms, format }, null, "America/New_York"),
  "the facts": (called) => Facts.buildFactsPrompt({ showName: "Survivor", season: 51, episode: 4, cast: NAMES, called }),
  "the added moments": (called) => Moments.buildMomentsPrompt({ showName: "Survivor", season: 51, episode: 4, cast: NAMES, called, moments: [{ id: "cried", label: "Cried" }] }),
  "the couch's calls": (called) => Calls.buildCallsPrompt({ showName: "Survivor", season: 51, episode: 4, cast: NAMES, called, calls: [{ key: "k", ask: { form: "anyone", question: "Anyone cry?" } }] }),
  "trivia": (called) => Trivia.buildTriviaPrompt({ showName: "Survivor", season: 51, episode: 4, cast: cast(called) }),
  "bingo": (called) => Bingo.buildBingoPrompt({ showName: "Survivor", season: 51, episode: 4, stillIn: NAMES, called }),
  "the bot's own calls": (called) => BotCall.buildCallPrompt({ showName: "Survivor", season: 51, episode: 4, asked: [], cast: cast(called).map((c, i) => ({ id: `c${i}`, ...c })), state: { settings: {}, episodes: [], castaways: [] } }),
  "the write-ups": (called) => jiti("../src/lib/server/episode-recaps.ts").recapPrompt({ show: "Survivor", seasonLabel: "season 51", kind: "competition", words: { episode: "Episode", episodes: "Episodes" }, cast: NAMES, called, missing: [{ number: 4, airAt: null, title: null }] }),
};
for (const [what, ask] of Object.entries(QUESTIONS))
  test(`${what}: the list says what the show calls them, and nothing else moves`, () => {
    const before = ask({});
    const after = ask(CALLED);
    assert.ok(!before.includes("the show says"), "nobody's name known: nothing said");
    assert.ok(before.includes("Danny Kilby") && before.includes("Rob Mariano"));
    assert.match(after, /Danny Kilby \(the show says Kilby\)/);
    assert.match(after, /Rob Mariano \(the show says Boston Rob\)/);
    assert.ok(!after.includes("Tamburello (the show says"));
    // Take what was added back out, and it's the question it was.
    const stripped = after.replace(/ \(the show says [^)]*\)/g, "").split("\n").filter((l) => l.trim() !== NOTE).join("\n").replaceAll(` ${NOTE}`, "").replaceAll(`. ${NOTE}`, "");
    const same = (t) => t.replace(/\n{2,}/g, "\n");
    assert.equal(same(stripped), same(before));
  });

test("the full research's answer: an entry for Kilby is Danny Kilby's, under his name on the list; a vote for him counts as one", () => {
  const entry = (name, over = {}) => ({ name, leftTheGame: "no", exitMethod: null, newGroup: null, confidence: "high", sources: ["https://x"], ...over });
  const answer = () => ({ castaways: [entry("Kilby"), entry("Boston Rob"), entry("Chris Tamburello"), entry("Maggie Nestor"), entry("Jeff")] });
  const read = answer();
  const r = Research.validateResearch(read, NAMES, terms, format, { called: CALLED });
  assert.deepEqual(r.fatal, []);
  assert.deepEqual(read.castaways.map((c) => c.name), [...NAMES, "Jeff"], "someone who isn't in the cast stays a stranger");
  // Nobody's name known: as before, the whole answer is refused for the people it doesn't cover.
  assert.match(Research.validateResearch(answer(), NAMES, terms, format, {}).fatal[0], /no answers for 2 castaways: Danny Kilby, Rob Mariano/);
  // His own entry is there too: the other is a stranger's, and never takes its place.
  const twice = { castaways: [...NAMES.map((n) => entry(n)), entry("Kilby", { leftTheGame: "yes" })] };
  Research.validateResearch(twice, NAMES, terms, format, { called: CALLED });
  assert.equal(twice.castaways.filter((c) => c.name === "Danny Kilby").length, 1);
});

test("the quick check, the moments, the calls, trivia, the bot's calls and the title quote: the show's name lands on them", () => {
  const quick = Bot.parseQuickAnswer('{"found": true, "left": [{"name": "Boston Rob", "how": "Voted Out"}], "headline": "x"}', NAMES, CALLED);
  assert.deepEqual(quick.left, [{ name: "Rob Mariano", how: "Voted Out", matched: true }]);
  assert.equal(Bot.parseQuickAnswer('{"found": true, "left": [{"name": "Boston Rob"}], "headline": "x"}', NAMES).left[0].matched, false, "not known: a stranger, as before");
  assert.deepEqual(Moments.parseMomentsAnswer('{"moments": {"cried": {"happened": "yes", "who": ["Kilby", "Jeff"], "sure": "high"}}}', ["cried"], NAMES, CALLED).moments.cried.who, ["Danny Kilby"]);
  const leaves = { key: "k", ask: { form: "leaves", question: "Who's voted out next?", answers: "people", options: [] } };
  assert.equal(Calls.parseCallsAnswer('{"calls": {"k": {"answer": "Boston Rob", "sure": "high"}}}', [leaves], NAMES, CALLED).words.k.answer, "Rob Mariano");
  const q = { episode: 1, question: "Who found the idol?", options: ["Kilby", "Boston Rob", "CT", "Maggie Nestor"], answer: "Kilby", why: "", source: "https://x" };
  const t = Trivia.parseTriviaAnswer(JSON.stringify({ found: true, questions: [q] }), 1, NAMES, CALLED).questions[0];
  assert.deepEqual([t.kind, t.answer, t.options], ["cast", "Danny Kilby", NAMES]);
  const asked = [{ id: "q1", window: 4, q: { id: "q1", answer: "person" }, faces: [{ id: "k", name: "Danny Kilby", goesBy: "Kilby" }, { id: "m", name: "Maggie Nestor" }] }];
  assert.equal(BotCall.parseCallAnswer('{"episode": 4, "calls": {"q1": {"answer": "Kilby"}}}', 4, asked).calls[0].answer, "k");
  const faces = [{ id: "k", name: "Danny Kilby", goesBy: "Kilby" }, { id: "ct", name: "Chris “CT” Tamburello" }, { id: "j", name: "Jeff Kent" }];
  assert.equal(EpisodeFacts.personIn(faces, "Kilby"), "k");
  assert.equal(EpisodeFacts.personIn(faces, "CT"), "ct");
  assert.equal(EpisodeFacts.personIn(faces, "Jeff"), null, "a first name alone can be the host's");
  // A square naming him by it counts as naming someone.
  const named = Bingo.parseBingoAnswer(JSON.stringify({ squares: [{ square: "Boston Rob laughs", likelihood: "maybe" }] }), { names: NAMES, called: CALLED, anyone: false });
  assert.equal(named.squares[0].status, "dropped");
});

test("a show's own sources, and a line typed in Score it, find them by it too", () => {
  assert.deepEqual(Wikis.namesIn("Boston Rob / Kilby", NAMES, CALLED), ["Rob Mariano", "Danny Kilby"]);
  assert.deepEqual(Wikis.namesIn("Boston Rob", NAMES), [], "not known: left over, as before");
  assert.deepEqual(Wikis.namesIn("Chris", ["Chris “CT” Tamburello", "Chris Underwood"], {}), [], "a wiki's first name two people have is still nobody's");
  const rows = [{ castaway_id: "US1", castaway: "Boston Rob", full_name: "Robert M." }, { castaway_id: "US2", castaway: "Kilby", full_name: "Daniel K." }];
  assert.deepEqual([...SurvivoR.matchPeople(["Rob Mariano", "Danny Kilby"], rows, CALLED).ids], [["Rob Mariano", "US1"], ["Danny Kilby", "US2"]]);

  const { readTyped } = jiti("../src/lib/game/score-read.ts");
  const { stagesOf } = jiti("../src/lib/game/score-stages.ts");
  const { entryShapes } = require("../src/lib/game/formats/rulebook-entry.js");
  const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
  const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
  const blocks = BUILT_IN_BLOCKS.survivor.blocks;
  const shapes = entryShapes(blocks);
  const src = (people) => ({ shapes, labels: Object.fromEntries(momentsFor(blocks).map((m) => [m.id, m.label])), cast: people.map((c) => ({ photo: null, group: null, ...c })), groups: [], stages: stagesOf({ shapes, groups: [], phases: ["merged"] }), vote: 1 });
  const who = (line, people) => readTyped(line, src(people)).flatMap((r) => r.people ?? []);
  assert.deepEqual(who("Boston won immunity", [{ name: "Rob Mariano", goesBy: "Boston Rob" }, { name: "Maggie Nestor" }]), ["Rob Mariano"]);
  const two = [{ name: "Chris “CT” Tamburello" }, { name: "Chris Underwood" }];
  assert.deepEqual(who("Chris won immunity", two), ["Chris Underwood"], "the other Chris is only ever CT");
  assert.deepEqual(who("CT won immunity", two), ["Chris “CT” Tamburello"]);
  assert.deepEqual(who("Chris won immunity", [{ name: "Chris Underwood" }, { name: "Chris Noble" }]), [], "two called the same: nobody, so it asks who");
  // An apostrophe is never half of a pair of quotes: his own first name and surname, whole.
  assert.deepEqual(who("dangelo won immunity", [{ name: "D'Angelo O'Neal" }, { name: "Neal Reed" }]), ["D'Angelo O'Neal"]);
  assert.deepEqual(who("neal won immunity", [{ name: "D'Angelo O'Neal" }, { name: "Neal Reed" }]), ["Neal Reed"]);
});

test("the engine's roster from names carries what they go by", () => {
  assert.deepEqual(rosterOf(["Danny Kilby", "Maggie Nestor"], CALLED), { castaways: [{ id: "0", name: "Danny Kilby", goesBy: "Kilby" }, { id: "1", name: "Maggie Nestor" }] });
});
