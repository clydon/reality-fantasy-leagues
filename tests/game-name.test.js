// A one-episode game's name (start-game.ts gameName): its kind, then its episode; a second of its kind on the same episode is
// numbered by its kind, never after the episode (lane 6 part 26: "A draft · Cowboys at Giants, Week 12 2" read as "Week 12 2").
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { gameName } = jiti("../src/lib/server/start-game.ts");
const { kindOf } = jiti("../src/lib/game/spans.ts");

const one = { episode: 12, word: "Week", label: "Cowboys at Giants, Week 12" };
const game = (name) => ({ name });

test("a second game of one kind on one matchup is numbered by its kind", () => {
  assert.equal(gameName("A draft", [], one, false), "A draft · Cowboys at Giants, Week 12");
  const second = gameName("A draft", [game("A draft · Cowboys at Giants, Week 12")], one, false);
  assert.equal(second, "A draft 2 · Cowboys at Giants, Week 12");
  assert.equal(kindOf(second), "A draft 2", "its kind says which");
  assert.equal(gameName("A draft", [game("A draft · Cowboys at Giants, Week 12"), game(second)], one, false), "A draft 3 · Cowboys at Giants, Week 12");
  assert.equal(gameName("Call it", [game("A draft · Cowboys at Giants, Week 12")], one, false), "Call it · Cowboys at Giants, Week 12", "another kind needs no number");
});

test("an event's game and a show's episode number the kind too; a typed name keeps its words", () => {
  const ev = { episode: 1, word: "Game", label: "US Open" };
  assert.equal(gameName("Bracket", [game("Bracket · US Open")], ev, false), "Bracket 2 · US Open");
  const ep = { episode: 5, word: "Episode", label: null };
  assert.equal(gameName("Prediction sheet", [game("Prediction sheet · Episode 5")], ep, false), "Prediction sheet 2 · Episode 5");
  assert.equal(gameName("Our night", [], ep, true), "Our night");
  assert.equal(gameName("Our night", [game("Our night")], ep, true), "Our night · Episode 5");
});

// Lane 6 part 28 (the main session's call over part 26's "A draft 2", which read as a sequel): a second of a kind carries its maker's
// name; only when the same person made both does it fall back to a number.
test("a second game of one kind carries its maker's name; the same maker's second is numbered", () => {
  const jordan = { userId: "u-jordan", name: "Jordan" };
  const riley = { userId: "u-riley", name: "Riley" };
  const byRiley = { name: "A draft · Cowboys at Giants, Week 12", madeBy: "u-riley" };
  assert.equal(gameName("A draft", [], one, false, jordan), "A draft · Cowboys at Giants, Week 12", "the first is its kind");
  const second = gameName("A draft", [byRiley], one, false, jordan);
  assert.equal(second, "Jordan's draft · Cowboys at Giants, Week 12");
  assert.equal(kindOf(second), "Jordan's draft", "its kind says whose");
  const byJordan = { name: "A draft · Cowboys at Giants, Week 12", madeBy: "u-jordan" };
  assert.equal(gameName("A draft", [byJordan], one, false, jordan), "Jordan's draft 2 · Cowboys at Giants, Week 12", "the same maker: a number");
  const jordans = { name: second, madeBy: "u-jordan" };
  assert.equal(gameName("A draft", [byRiley, jordans], one, false, jordan), "Jordan's draft 2 · Cowboys at Giants, Week 12", "Jordan's second of their own");
  assert.equal(gameName("A draft", [byRiley, jordans], one, false, riley), "Riley's draft 2 · Cowboys at Giants, Week 12");
  assert.equal(gameName("A draft", [byRiley, jordans], one, false, { userId: "u-sam", name: "Sam" }), "Sam's draft · Cowboys at Giants, Week 12");
  assert.equal(gameName("Call it", [byRiley], one, false, jordan), "Call it · Cowboys at Giants, Week 12", "another kind needs no name");
  // An event's game: its kind, the maker's name before it, and kindOf still reads it.
  const ev = { episode: 1, word: "Game", label: "US Open" };
  const bracket = gameName("Bracket", [{ name: "Bracket · US Open", madeBy: "u-riley" }], ev, false, jordan);
  assert.equal(bracket, "Jordan's Bracket · US Open");
  assert.equal(kindOf(bracket), "Jordan's Bracket");
});

test("the watch along's chip says whose: the maker's name and the kind's word", () => {
  const { chipWord } = jiti("../src/lib/game/chip-word.ts");
  assert.equal(chipWord("Jordan's draft · Cowboys at Giants, Week 12"), "Jordan's draft");
  assert.equal(chipWord("Jordan's draft 2 · Cowboys at Giants, Week 12"), "Jordan's draft 2");
  assert.equal(chipWord("Jordan's Pick a few · Bills at Chiefs, Week 3"), "Jordan's Pick a few");
  assert.equal(chipWord("A draft 2 · Cowboys at Giants, Week 12"), "draft 2");
  // A slash stays the word's own (the NBA live test, b170f450: OVER/UNDER, never OVERUNDER).
  assert.equal(chipWord("Over/under · Celtics at Knicks, Dec 20"), "Over/under");
  assert.equal(chipWord("Riley's over/under 2 · Celtics at Knicks, Dec 20"), "Riley's over/under 2");
});

test("the watch along's tabs past their room count the games mostly out of view, never leave a lone colour square (lane 6 part 53)", () => {
  const { hiddenPast } = jiti("../src/lib/game/chip-word.ts");
  // The strip ends at 318: chips at 0-80, 80-160, 160-240 in view; 240-330 mostly in (a half label reads as a tab); 310-390 (its
  // square alone under the fade) and 390-470 past it: "+2".
  const chips = [[0, 80], [80, 160], [160, 240], [240, 330], [310, 390], [390, 470]].map(([left, right]) => ({ left, right }));
  assert.equal(hiddenPast(318, chips), 2);
  // Every chip in view (a few games): no count.
  assert.equal(hiddenPast(318, chips.slice(0, 3)), 0);
  // Scrolled to the end: the strip's right past every chip.
  assert.equal(hiddenPast(470, chips), 0);
});

test("a long kind on a long matchup drops its last part, never a cut word (the NHL live test: 'Over/under · Whole ga')", () => {
  const { fitKind } = jiti("../src/lib/server/start-game.ts");
  const suffix = " · Capitals at Maple Leafs, Mon, Dec 21";
  assert.equal(fitKind("Over/under · Whole game", 60 - suffix.length), "Over/under");
  assert.equal(fitKind("Over/under · Whole game", 40), "Over/under · Whole game");
  assert.equal(fitKind("Most shots on goal in the whole game", 20), "Most shots on goal");
});

test("a second long kind on a long matchup keeps its number", () => {
  const long = { episode: 1, word: "Game", label: "Capitals at Maple Leafs, Mon, Dec 21" };
  const first = gameName("Over/under · Whole game", [], long, false);
  assert.equal(first, "Over/under · Capitals at Maple Leafs, Mon, Dec 21");
  assert.equal(gameName("Over/under · Whole game", [game(first)], long, false), "Over/under 2 · Capitals at Maple Leafs, Mon, Dec 21");
});
