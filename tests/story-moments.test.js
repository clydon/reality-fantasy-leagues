// What a story keeps of its people (src/lib/game/formats/story-moments.js; docs/PLAN-story-games.md). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const test = require("node:test");
const assert = require("node:assert/strict");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { compileRulebook, formatForRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
const { buildRulebookPrompt, reviewRulebook } = require("../src/lib/game/formats/rulebook-research.js");
const S = require("../src/lib/game/formats/story-moments.js");

const custom = (id, label, o = {}) => ({ id, label, counted: "yesNo", answeredBy: "research", reliability: "usually", ...o });
/** A story's rules as our AI wrote them before: small moments, one of them during a part of the episode, and its own points for them. */
const old = () => {
  const b = structuredClone(LIBRARY.scrubs.blocks);
  delete b.watchFor;
  b.customMoments = [custom("magicUsed", "Used magic", { counted: "eachTime" }), custom("friendshipBegins", "Began a friendship"), custom("argument", "Got in an argument", { counted: "eachTime", during: { segment: b.segments[0].id } }), custom("romanceBegins", "A romantic relationship begins"), custom("romanceEnds", "Ended a romance"), custom("sang", "Broke into song", { answeredBy: "league", reliability: "patchy" })];
  b.points = { magicUsed: 2, argument: -1 };
  return b;
};
const ids = (b, o) => momentsFor(b, o).map((m) => m.id).sort();

test("a story keeps who's gone, who got together and who broke up, however they're put, and none of the rest", () => {
  assert.deepEqual(ids(old()), ["characterKilledOff", "characterWrittenOut", "romanceBegins", "romanceEnds"]);
  assert.deepEqual(blocksProblems(old()), [], "what's saved is still a rulebook, its points for them too");
  assert.ok(momentsFor(old(), { includeOff: true }).find((m) => m.id === "magicUsed").off, "it's switched off, not gone: nothing takes its id");
  for (const l of ["Got together", "Broke up", "Gets engaged", "Got married", "Got divorced", "Began a romance"]) assert.ok(S.holdsOnStory({ id: "x", label: l, from: { custom: "x" }, custom: true, reliability: "usually" }, old()), l);
  for (const l of ["Engaged in a fight", "Kept a secret from their partner", "Reaffirmed a friendship", "Used magic", "Was in danger and survived"]) assert.ok(!S.holdsOnStory({ id: "x", label: l, from: { custom: "x" }, custom: true, reliability: "usually" }, old()), l);
});

test("a person's own moment stays, whatever it is", () => {
  const b = old();
  b.customMoments.push({ id: "sneezed", label: "Sneezed", counted: "eachTime", answeredBy: "research" }, custom("wore", "Wore a hat", { addedFrom: 3 }), { id: "ours", label: "Said it", counted: "yesNo", answeredBy: "league", aiFrom: 2 });
  assert.deepEqual(ids(b).filter((x) => ["sneezed", "wore", "ours"].includes(x)), ["ours", "sneezed", "wore"]);
});

test("any other show is untouched", () => {
  for (const [id, e] of Object.entries(LIBRARY)) if (id !== "scrubs") assert.equal(S.goneIds(e.blocks).size, 0, id);
  const b = { ...old(), start: "reality" };
  assert.ok(ids(b).includes("magicUsed"));
});

test("rules compiled before read as they'd be compiled now; a game that keeps them has them whole", () => {
  const was = compileRulebook({ ...old(), everything: true }, { reader: "research" }).data;
  assert.ok(was.events.some((e) => e.id === "magicUsed"));
  const now = compileRulebook(old(), { reader: "research" }).data;
  assert.deepEqual(S.heldData(was, old()), now);
  assert.doesNotThrow(() => formatForRulebook(S.heldData(was, old()), "research"));
  assert.equal(S.heldData(was, { ...old(), everything: true }), was);
  assert.equal(S.heldData(now, old()), now, "nothing to take out: the same rules");
  const told = S.heldData({ ...now, told: [{ from: 3, data: was }] }, old());
  assert.ok(!told.told[0].data.events.some((e) => e.id === "magicUsed"), "what they were before a change, too");
});

test("what our AI's asked, and what's kept of its answer: the two of a couple, and three things to count by eye, of the eight it gave", () => {
  const ask = buildRulebookPrompt({ show: "Some Drama", template: old() });
  assert.match(ask, /"watchFor": only for a scripted series/);
  assert.doesNotMatch(ask, /Used magic", *\n *"counted|"magicUsed"/, "a season written before doesn't teach the next one its moments");
  const line = (kind, label) => ({ kind, label });
  const answer = { ...old(), watchFor: [line("signature", "Cast a spell"), line("habit", "Discovered a secret"), line("habit", "Ate a snack"), line("line", "Said, 'no way'"), line("habit", "Something far too long to be a button"), line("signature", "Cast a spell"), line("habit", "Rode a bike"), line("line", "Got married")] };
  const r = reviewRulebook(answer);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.blocks.customMoments.map((m) => m.id), ["gotTogether", "brokeUp"]);
  assert.deepEqual(r.blocks.watchFor, [{ id: "castASpell", label: "Cast a spell", kind: "signature" }, { id: "ateASnack", label: "Ate a snack", kind: "habit" }, { id: "saidNoWay", label: "Said “no way”", kind: "line" }]);
  assert.deepEqual(r.blocks.watchSpares, [{ label: "Rode a bike", kind: "habit" }]);
  assert.deepEqual(reviewRulebook(r.blocks).blocks.watchFor, r.blocks.watchFor, "read again, it's the same three");
  assert.deepEqual(reviewRulebook(r.blocks).blocks.watchSpares, r.blocks.watchSpares);
  assert.doesNotMatch(buildRulebookPrompt({ show: "Some Drama", template: r.blocks }), /Cast a spell|Rode a bike/, "and never copied from one show to the next");
  assert.ok(r.warnings.some((w) => /Used magic/.test(w.message)));
  assert.ok(!momentsFor(r.blocks).some((m) => m.id === "castASpell"), "never a moment: nobody's asked it");
  const kept = reviewRulebook(old(), { keep: old().customMoments.map((m) => m.label) }).blocks.customMoments.map((m) => m.id);
  assert.deepEqual(kept, old().customMoments.map((m) => m.id), "a rulebook checked again keeps what's in it, and doesn't say a couple twice");
  assert.equal(reviewRulebook({ ...LIBRARY["below-deck"].blocks, watchFor: [{ id: "a", label: "A" }] }).blocks.watchFor, undefined);
});

test("what a story's watchers can count: what setup asked for, else what our AI had thought of counting, three at most", () => {
  assert.deepEqual(S.watchOf({ ...old(), watchFor: [{ id: "castASpell", label: "Cast a spell" }] }), [{ id: "castASpell", label: "Cast a spell" }]);
  assert.deepEqual(S.watchOf(old()).map((w) => w.id), ["magicUsed", "argument"], "only what happens more than once, in the order it thought of them");
  assert.ok(S.watchOf(old()).every((w) => w.label.length <= S.WATCH_LETTERS));
  assert.deepEqual(S.watchOf(LIBRARY["below-deck"].blocks), []);
});

test("several people counting: the middle, and the higher of two", () => {
  assert.equal(S.middleOf([]), 0);
  assert.equal(S.middleOf([4]), 4);
  assert.equal(S.middleOf([2, 9]), 9, "a tap's forgotten oftener than it's made by mistake");
  assert.equal(S.middleOf([1, 2, 4, 9]), 4);
  assert.equal(S.middleOf([9, 2, 3]), 3);
  assert.equal(S.middleOf([0, 0, 50]), 0, "one person can't run it up");
});
