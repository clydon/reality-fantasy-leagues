// The episode thread answers the calls (src/lib/game/thread-calls.ts; docs/PLAN-show-calls.md step 7): the model only labels, this
// decides. Predictions never count; one or two reactions aren't enough; a split below the share isn't an answer; the moment is the
// third reaction's; the grammar holds the model to the call's answers; a garbled answer reads as nothing. No model, no database.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const T = jiti("../src/lib/game/thread-calls.ts");

const MIN = 60_000;
const c = (id, min, body) => ({ id, atMs: min * MIN, body });
const l = (id, kind, answer = null) => ({ id, kind, answer, segment: null });

test("three reactions to one answer decide it, at the third's moment; predictions never count", () => {
  const comments = [c("a", 20, "Dina has this"), c("b", 21, "Savu will win"), c("c", 29, "YES DINA"), c("d", 29.5, "dina won!!"), c("e", 30, "lets go Dina"), c("f", 31, "ugh Savu")];
  const labels = [l("a", "prediction", "Dina"), l("b", "prediction", "Savu"), l("c", "won", "Dina"), l("d", "won", "Dina"), l("e", "won", "Dina"), l("f", "other", "Savu")];
  assert.deepEqual(T.threadVerdict(labels, comments), { answer: "Dina", atMs: 30 * MIN, support: 3, against: 0 });
});

test("a call counts only its own event: cheering a win never reads as someone going home", () => {
  const comments = [c("a", 45, "MIKE!!!"), c("b", 45, "mike wins it"), c("c", 46, "Mike immunity yes"), c("d", 52, "bye brady"), c("e", 52, "noooo Brady"), c("f", 53, "brady blindsided")];
  const labels = [l("a", "won", "Mike"), l("b", "won", "Mike"), l("c", "won", "Mike"), l("d", "out", "Brady"), l("e", "out", "Brady"), l("f", "out", "Brady")];
  assert.equal(T.threadVerdict(labels, comments, T.RULE, "won").answer, "Mike");
  assert.equal(T.threadVerdict(labels, comments, T.RULE, "out").answer, "Brady");
});

test("the episode's winner segments are named: a reward win never counts for immunity", () => {
  const wins = ["Reward challenge", "Immunity challenge"];
  const comments = [c("a", 20, "MIKE wins reward"), c("b", 20, "reward for mike's team"), c("c", 21, "mike reward lol"), c("d", 50, "carter immunity!!"), c("e", 50, "CARTER"), c("f", 51, "carter necklace")];
  const labels = T.parseLabels("1: won reward Mike\n2: won reward Mike\n3: won reward Mike\n4: won immunity Carter\n5: won immunity Carter\n6: won immunity Carter\n", comments, ["Mike", "Carter"], wins);
  assert.equal(labels[0].segment, "Reward challenge");
  assert.equal(T.threadVerdict(labels, comments, T.RULE, "won", "Immunity challenge").answer, "Carter");
  assert.equal(T.threadVerdict(labels, comments, T.RULE, "won", "Reward challenge").answer, "Mike");
  assert.match(T.labelGrammar(["Mike"], 1, wins), /kind ::= "won reward" \| "won immunity" \| "out"/);
  assert.match(T.labelPrompt({ question: "q", options: ["Mike"], wins }, comments), /"won immunity" if it says someone just won the immunity/);
});

test("not enough, or split below the share: no answer yet", () => {
  const comments = [c("a", 29, "x"), c("b", 29, "x"), c("d", 30, "x"), c("e", 30, "x")];
  assert.equal(T.threadVerdict([l("a", "won", "Dina"), l("b", "won", "Dina")], comments).answer, null, "two reactions");
  const split = T.threadVerdict([l("a", "won", "Dina"), l("b", "won", "Dina"), l("d", "won", "Dina"), l("e", "won", "Savu")], comments);
  assert.deepEqual([split.answer, split.support, split.against], ["Dina", 3, 1], "3 of 4 is 75%: enough");
  const close = T.threadVerdict([l("a", "won", "Dina"), l("b", "won", "Dina"), l("d", "won", "Dina"), l("e", "won", "Savu"), l("x", "won", "Savu")], [...comments, c("x", 31, "x")]);
  assert.equal(close.answer, null, "3 of 5 is under 75%");
  assert.equal(T.agreed({ answer: "Dina" }, { answer: "Dina" }), true);
  assert.equal(T.agreed(null, { answer: "Dina" }), false, "one read alone never settles it");
});

test("the model's page, its grammar, and reading its answer back", () => {
  const comments = [c("a", 1, "Kim  is\ngoing home tonight"), c("b", 2, 'they said "Shane"')];
  const p = T.labelPrompt({ question: "Who's murdered next?", options: ["Kim Daily", "Shane Beatty"], show: "The Traitors", event: "the murder" }, comments);
  assert.match(p, /A friend asked: "Who's murdered next\?" That's about the murder in tonight's episode\./);
  assert.match(p, /"other" for everything else: who will win the whole season, edits/);
  assert.match(p, /1\. Kim is going home tonight/);
  assert.ok(p.endsWith("Labels:"));
  const g = T.labelGrammar(["Kim Daily", 'Sh"ane'], 2);
  assert.match(g, /^root ::= l1 l2$/m);
  assert.match(g, /kind ::= "won" \| "out" \| "guess" \| "other"/);
  assert.match(g, /ans ::= "none" \| "Kim Daily" \| "Sh\\"ane"/);
  const labels = T.parseLabels("1: guess Kim Daily\n2: out Nobody\n", comments, ["Kim Daily", "Shane Beatty"]);
  assert.deepEqual(labels, [l("a", "prediction", "Kim Daily"), l("b", "out", null)]);
  assert.deepEqual(T.parseLabels("garbage", comments, ["Kim Daily"]).map((x) => x.kind), ["other", "other"]);
});

test("only comments naming someone go to the model: a whole name or a part of one, never a word inside another", () => {
  const cast = ["Dina Alvarez", "Mike White", "Al Li"];
  assert.equal(T.namesSomeone("DINA!!!", cast), true);
  assert.equal(T.namesSomeone("dina's necklace", cast), true);
  assert.equal(T.namesSomeone("white wins it", cast), true, "a last name counts");
  assert.equal(T.namesSomeone("this challenge is brutal", cast), false);
  assert.equal(T.namesSomeone("Michael is the host", cast), false, "Mike isn't inside Michael");
  assert.equal(T.namesSomeone("whiteboard puzzle again", cast), false, "a name inside a word doesn't count");
  assert.equal(T.namesSomeone("al is out", cast), false, "two-letter parts are too common to count alone");
  assert.equal(T.namesSomeone("bye Al Li", cast), true, "the whole name does");
  assert.equal(T.namesSomeone("anything", []), true, "no names to look for: every comment goes");
});

test("the faster page: the model lists only the reactions, then done; what it leaves out is other", () => {
  const comments = [c("a", 1, "Mike will win this"), c("b", 2, "MIKE WON"), c("c", 3, "lol edit")];
  const p = T.labelPrompt({ question: "Who wins immunity?", options: ["Mike White"], show: "Survivor", event: "the immunity challenge" }, comments, true);
  assert.match(p, /List only the comments that say it just happened on screen/);
  assert.match(p, /Leave out guesses/);
  assert.ok(p.endsWith("Reactions:"));
  const g = T.reactionsGrammar(["Mike White", 'Sh"ane'], 3);
  assert.match(g, /^root ::= line\* "done"$/m);
  assert.match(g, /^num ::= "1" \| "2" \| "3"$/m);
  assert.match(g, /^kind ::= "won" \| "out"$/m);
  assert.match(g, /^ans ::= "Mike White" \| "Sh\\"ane"$/m);
  assert.deepEqual(T.parseLabels("2: won Mike White\ndone", comments, ["Mike White"]), [l("a", "other"), l("b", "won", "Mike White"), l("c", "other")]);
  assert.deepEqual(T.parseLabels("done", comments, ["Mike White"]).map((x) => x.kind), ["other", "other", "other"]);
});

test("the short-code page: a code a comment, the person by a short name (never a number); read back as labels", () => {
  const comments = [c("a", 1, "Mike will win this"), c("b", 2, "MIKE WON"), c("c", 3, "bye Dina"), c("d", 4, "lol edit")];
  const people = ["Dina Alvarez", "Mike White", "Mike Pinsky"];
  assert.deepEqual(T.shortNames(people), ["Dina", "Mike White", "Mike Pinsky"], "a shared first name keeps the whole name");
  const p = T.codesPrompt({ question: "Who wins immunity?", options: people, show: "Survivor", event: "the immunity challenge" }, comments);
  assert.match(p, /The people: Dina, Mike White, Mike Pinsky\./);
  assert.match(p, /W and the person if it says that person just won/);
  assert.ok(p.endsWith("Codes:"));
  const g = T.codesGrammar(people, 4);
  assert.match(g, /^root ::= l1 l2 l3 l4$/m);
  assert.match(g, /^l3 ::= "3 " code "\n"$/m);
  assert.match(g, /^code ::= "-" \| "G" \| \("W " \| "O "\) who$/m);
  assert.match(g, /^who ::= "Dina" \| "Mike White" \| "Mike Pinsky"$/m);
  assert.deepEqual(T.parseCodes("1 G\n2 W Mike Pinsky\n3 O dina\n4 -\n", comments, people), [l("a", "prediction"), l("b", "won", "Mike Pinsky"), l("c", "out", "Dina Alvarez"), l("d", "other")]);
  assert.deepEqual(T.parseCodes("2 W Nobody\nnonsense", comments, people).map((x) => [x.kind, x.answer]), [["other", null], ["won", null], ["other", null], ["other", null]], "a name not the call's names no one");
});
