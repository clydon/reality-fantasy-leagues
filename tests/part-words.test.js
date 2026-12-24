// What people call a part of a show and winning it (src/lib/game/part-words.ts): a thing that's won is said bare, something that happens keeps its name
// and its "the", and a title is something somebody's named. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { partName, resultIn, wonWords } = jiti("../src/lib/game/part-words.ts");

test("a prize is said without the challenge it's won at; anything else by its whole name", () => {
  assert.deepEqual(["Immunity Challenge", "Reward challenge", "Head of Household competition", "Power of Veto competition"].map(partName), ["Immunity", "Reward", "Head of Household", "Power of Veto"]);
  assert.deepEqual(["Daily Challenge", "Technical Challenge", "Veto ceremony", "Tribal Council", "Challenge", "The Mission"].map(partName), ["Daily Challenge", "Technical Challenge", "Veto ceremony", "Tribal Council", "Challenge", "The Mission"]);
});

test("winning it reads as somebody would say it", () => {
  assert.deepEqual(["Immunity Challenge", "Head of Household competition"].map((s) => wonWords(s, "castaway")), ["Won Immunity", "Won Head of Household"]);
  assert.deepEqual(["Daily Challenge", "The Gulag", "Block Buster", "Dance-Off"].map((s) => wonWords(s, "player")), ["Won the Daily Challenge", "Won the Gulag", "Won the Block Buster", "Won the Dance-Off"]);
});

test("in a box's one line, a result is said with the part it was at, never by the word it leans on", () => {
  const said = (l, p) => resultIn(l, p);
  assert.deepEqual(["Won the Head of Household competition", "Won the Power of Veto competition", "Won the Block Buster", "Tribe won the Immunity challenge", "Team won the Daily Challenge", "Won the Mission"].map((l) => said(l)),
    ["Won HOH", "Won the Veto", "Won Block Buster", "Won Immunity", "Won the Daily", "Won the Mission"]);
  assert.equal(said("Won the Star Baker", "baker"), "Named Star Baker");
  assert.deepEqual(["Won the Challenge", "Won the Dinner Service", "Won the Lip Sync for Your Life", "Lost the Dance-Off", "Won the Final Head of Household competition"].map((l) => said(l)),
    ["Won Challenge", "Dinner Service", "Won the Lip Sync", "Lost Dance-Off", "Won Final HOH"]);
  assert.deepEqual(["First in the Pit Stop", "Last in the Technical Challenge", "Among the best at the Maxi Challenge", "At risk at the Nominations"].map((l) => said(l)), ["First, Pit Stop", "Last, Technical", "Among the best", "At risk"]);
  // Anything a part doesn't build is left to the words it has; one nothing short says is no line at all, never half a name.
  assert.deepEqual(["Got a compliment from the captain", "Lost their vote", "Won a luxury"].map((l) => said(l)), [null, null, null]);
  assert.deepEqual(["Won the Lip Sync Smackdown", "Lost the Extraordinarily Long Tournament", "First in the Extraordinarily Long Tournament"].map((l) => said(l)), ["", "", "Came first"]);
});

test("one of several by its number takes no the", () => {
  assert.deepEqual(["Day One", "Round 2", "The Last Leg", "Day Trip"].map((s) => wonWords(s)), ["Won Day One", "Won Round 2", "Won the Last Leg", "Won the Day Trip"]);
  assert.equal(resultIn("First in Day One"), "First, Day One");
});

test("a title named for one of the show's people is something they're named, and a contest that only mentions them isn't", () => {
  assert.deepEqual([wonWords("Star Baker", "baker"), wonWords("Chef of the Week", "chef"), wonWords("Team Relay", "team"), wonWords("Star Baker", null)], ["Named Star Baker", "Named Chef of the Week", "Won the Team Relay", "Won the Star Baker"]);
});
