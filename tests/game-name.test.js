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
