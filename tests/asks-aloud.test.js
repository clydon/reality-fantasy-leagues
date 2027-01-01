// A question made from a show's moment, read aloud (src/lib/game/does-what.js): asked before it's been, so a guess never reads as news ("Who wins the Elimination?", "Josh wins the Elimination"), in the words a friend would
// use; a game already going has its words read the same way, and once its episode's been it's asked as what happened. And which yes or no an episode's asked (start-gallery: wondered): one that's anybody's guess, or none.
// Labels as rulebooks write them, never by show. No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const { askOfMoment, askOfWay, askNow, askThen } = require("../src/lib/game/does-what.js");
const C = require("../src/lib/game/start-gallery/index.js");

const q = (ask, take = "who", o = {}) => ({ ask, answer: "person", asked: "each", settle: { by: "moment", moment: "m", take }, ...o });

test("who does it, as it's still to come, and as it was", () => {
  for (const [label, now, then] of [
    ["Won the Elimination", "Who wins the Elimination?", "Who won the Elimination?"],
    ["Won the Daily Challenge", "Who wins the Daily Challenge?", "Who won the Daily Challenge?"],
    ["Nominated for the Arena", "Who gets nominated for the Arena?", "Who got nominated for the Arena?"],
    ["First in the Technical Challenge", "Who comes first in the Technical Challenge?", "Who came first in the Technical Challenge?"],
    ["Won the Star Baker", "Who is Star Baker?", "Who was Star Baker?"],
    ["Dropped a bake", "Who drops a bake?", "Who dropped a bake?"],
    ["Accused at the Round Table and survived", "Who gets accused at the Round Table and survives?", "Who got accused at the Round Table and survived?"],
    ["Team won the Dinner Service", "Which team wins the Dinner Service?", "Which team won the Dinner Service?"],
    ["Cut or burned themselves in the kitchen", "Who cuts or burns themselves in the kitchen?", null],
  ]) {
    assert.equal(askOfMoment(label, "who"), now);
    if (then) assert.equal(askThen(q(now)), then);
  }
  assert.equal(askOfMoment("Won the Reward challenge", "most"), "Who wins the Reward challenge the most?");
  assert.equal(askOfMoment("Season Winner", "who"), null, "a name for something is nothing anybody does");
});

test("a scorer's words as a friend would say them, by the words and never the show", () => {
  const who = (label) => askOfMoment(label, "who");
  assert.deepEqual(
    ["Received praise from a charter guest", "Accompanied charter guests on an excursion", "Performed an entertainment act for charter guests", "Served as team captain", "Was promoted or appointed to a leadership position", "Received a reprimand or warning from the captain", "Was late reporting for an assigned duty", "Zero votes at Round Table", "Undertook a secret mission"].map(who),
    ["Who gets praised by a guest?", "Who goes with the guests on an excursion?", "Who performs for the guests?", "Who is team captain?", "Who gets promoted?", "Who gets told off by the captain?", "Who is late for a shift?", "Who gets no votes at the Round Table?", "Who goes on a secret mission?"]
  );
});

test("a yes or no asks whether anyone does, and whether anyone did", () => {
  const does = (label, o) => askOfMoment(label, "happened", { when: " this episode", ...o });
  assert.equal(does("Got a clue"), "Does anyone get a clue this episode?");
  assert.equal(does("Got a clue", { whom: "Kim" }), "Does Kim get a clue this episode?");
  assert.equal(does("Hidden idol played"), "Is a hidden idol played this episode?");
  assert.equal(does("Served as team captain"), "Is anyone team captain this episode?");
  assert.equal(does("The host breaks character"), "Does the host break character this episode?");
  assert.equal(does("Team Gets Lost"), "Does a team get lost this episode?");
  assert.equal(askThen(q("Does anyone get a clue this episode?", "happened")), "Did anyone get a clue this episode?");
  assert.equal(askThen(q("Is a hidden idol played this episode?", "happened")), "Was a hidden idol played this episode?");
});

test("a game already going has the words our maker wrote read the same way, and nobody's own are touched", () => {
  for (const [was, take, now] of [
    ["Who won the Elimination?", "who", "Who wins the Elimination?"],
    ["Who’s nominated for elimination?", "who", "Who gets nominated for elimination?"],
    ["Who received praise from a charter guest?", "who", "Who gets praised by a guest?"],
    ["Which tribe won the Immunity challenge?", "who", "Which tribe wins the Immunity challenge?"],
    ["Who does it: Voted to end the game?", "who", "Who votes to end the game?"],
    ["Does it happen: Voted to banish again?", "happened", "Does anyone vote to banish again this episode?"],
    ["Somebody served as team captain this episode?", "happened", "Is anyone team captain this episode?"],
    ["Somebody’s nominated for elimination this episode?", "happened", "Does anyone get nominated for elimination this episode?"],
    ["A hidden idol played this episode?", "happened", "Is a hidden idol played this episode?"],
    ["Played an idol or advantage?", "happened", "Does anyone play an idol or advantage?"],
  ]) {
    assert.equal(askNow(q(was, take)), now);
    assert.equal(askNow(q(now, take)), now, "and it's asked that way once");
  }
  assert.equal(askNow(q("Kim Dale won the Daily this episode?", "happened", { settle: { by: "moment", take: "happened", moment: "m", who: "k" } })), "Does Kim Dale win the Daily this episode?");
  for (const same of ["Who wins immunity?", "Is an idol found?", "This week's sheet: Found an idol"]) assert.equal(askNow(q(same, same[0] === "W" ? "who" : "happened")), same);
  assert.equal(askNow(q("Who won Kim's heart?", "who", { own: true })), "Who won Kim's heart?");
  assert.equal(askThen(q("Who cried first?", "who", { own: true })), "Who cried first?");
  assert.equal(askNow({ ask: "Who won the toss?", settle: { by: "stat" } }), "Who won the toss?", "only what's settled by a moment is ours");
});

test("one way home asked as it's still to come", () => {
  assert.deepEqual(askOfWay("banished"), { who: "Who's banished?", to: "to be banished" });
  assert.deepEqual(askOfWay("lost The Jungle"), { who: "Who loses the Jungle?", to: "to lose the Jungle" });
  assert.deepEqual(askOfWay("last in a daily challenge").who, "Who comes last in a daily challenge?");
  assert.equal(askNow({ ask: "Who's lost The Jungle?", settle: { by: "results", take: "out", ways: ["Lost The Jungle"] } }), "Who loses the Jungle?");
});

// ---- which yes or no ----

const M = (id, label, defaultPoints, each) => ({ id, label, defaultPoints, answeredBy: "research", auto: false, off: false, ...(each ? { each: true } : {}) });
/** A show with these moments; `often`: how many of its episodes each came up in (null: no seasons to go by). */
const asks = (moments, often = null, id = "bank") => {
  const ctx = { results: true, winner: true, moments, show: "Any", couch: 3, often: often && { seasons: 5, episodes: 60, goes: 0.9, leave: 1, scoring: 1, moments: Object.fromEntries(Object.entries(often).map(([k, share]) => [k, { share, many: 1 }])) } };
  const pg = C.pageFacts({ ctx, pack: { cast: Array.from({ length: 16 }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), episodes: { aired: 0, next: { number: 1 }, total: 13 } } }, { show: "Any" });
  return C.baseSpec(C.baseById(id), { from: 1, to: null }, pg).ask.filter((x) => x.answer !== "ticket").map((x) => x.ask);
};
const DAILY = M("daily", "Won the Daily", 4, true), CAPTAIN = M("captain", "Served as team captain", 4), CLUE = M("clue", "Got a clue", 2);

test("an episode's yes or no is anybody's guess, and something they'd talk about", () => {
  // Known either way, or the show's own small print: never asked.
  assert.deepEqual(asks([DAILY, CAPTAIN, CLUE], { daily: 1, captain: 0.95, clue: 0.4 }), ["Who goes home?", "Who wins the Daily?", "Does anyone get a clue this episode?"]);
  // With nothing to go by, what there always is where there are teams isn't asked either, by what it says.
  assert.deepEqual(asks([DAILY, CAPTAIN, CLUE]), ["Who goes home?", "Who wins the Daily?", "Does anyone get a clue this episode?"]);
  // What the show makes most of goes before a small thing that's nearer even.
  const fight = M("save", "Saved by a shield", 6);
  assert.equal(asks([DAILY, CLUE, fight], { daily: 1, clue: 0.5, save: 0.3 })[2], "Does anyone get saved by a shield this episode?");
});

test("nothing worth a yes or no: who it is, where there's always somebody; else there are two", () => {
  const RARE = M("rare", "Saved by a shield", 6);
  for (const id of ["bank", "sheet"]) {
    for (const often of [null, { daily: 1, captain: 0.95 }]) assert.deepEqual(asks([DAILY, CAPTAIN], often, id), ["Who goes home?", "Who wins the Daily?", "Who is team captain?"]);
    assert.deepEqual(asks([DAILY], null, id), ["Who goes home?", "Who wins the Daily?"]);
  }
  assert.deepEqual(asks([DAILY, RARE], { daily: 1, rare: 0.1 }), ["Who goes home?", "Who wins the Daily?"], "never who does what's hardly ever done");
  // "Three guesses" says how many it asks: the nearest there is to anybody's guess.
  assert.deepEqual(asks([DAILY, RARE], { daily: 1, rare: 0.1 }, "sheet"), ["Who goes home?", "Who wins the Daily?", "Does anyone get saved by a shield this episode?"]);
});
