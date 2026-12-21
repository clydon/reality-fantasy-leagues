// A tour's season in words (lane 6 part 25, S9: a golf season by place): an event with no teams named by its own name, never "Game 1"
// (show-words.ts eventLabel); a tour's episode word (sports/matchup.ts eventWord); the race tournament by tournament (race.ts
// seasonRaceOf's names, raceStep); a place leading a player's line, said as one (box-words.ts statWords: "Won", "3rd", never "3 POS").
// Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { eventLabel, epName } = jiti("../src/lib/game/show-words.ts");
const { eventWord } = jiti("../src/lib/sports/matchup.ts");
const { seasonRaceOf, raceStep } = jiti("../src/lib/sports/race.ts");
const { statWords } = jiti("../src/lib/sports/box-words.ts");

test("an event is named by its own name; its tag drops the kind word, never Open", () => {
  assert.deepEqual(eventLabel("Cedar Ridge Invitational"), { long: "Cedar Ridge Invitational", short: "Cedar Ridge Invitational", tag: "Cedar Ridge", col: "CR" });
  assert.equal(eventLabel("TOUR Championship").tag, "TOUR");
  assert.equal(eventLabel("TOUR Championship").col, "TOUR");
  assert.equal(eventLabel("US Open").tag, "US Open");
  assert.equal(eventLabel("Lakeshore Championship").col, "LAK");
  assert.equal(eventLabel("  Masters   Tournament ").long, "Masters Tournament");
  const words = { episode: "Tournament", names: { 3: eventLabel("Cedar Ridge Invitational") } };
  assert.equal(epName(words, 3, "tag"), "Cedar Ridge");
  assert.equal(epName(words, 4), "Tournament 4");
});

test("a tour's episode word: a tournament, a race, an event; a sport of games keeps Game", () => {
  assert.equal(eventWord("golf/pga"), "Tournament");
  assert.equal(eventWord("golf/zt-pga"), "Tournament");
  assert.equal(eventWord("tennis/atp"), "Tournament");
  assert.equal(eventWord("racing/f1"), "Race");
  assert.equal(eventWord("mma/ufc"), "Event");
  assert.equal(eventWord("football/nfl"), null);
});

test("the race steps through a tour's tournaments by name; a season of weeks keeps Wk", () => {
  const rows = { a: [{ episode: 1, points: 10, total: 10 }, { episode: 2, points: 5, total: 15 }], b: [{ episode: 1, points: 8, total: 8 }, { episode: 2, points: 9, total: 17 }] };
  const table = [{ playerId: "a", userId: "ua", name: "Alex" }, { playerId: "b", userId: "ub", name: "Riley" }];
  const names = { 1: eventLabel("TOUR Championship"), 2: eventLabel("Coral Bay Championship") };
  const toured = seasonRaceOf({ episodes: [1, 2], rows, table, you: "a", names });
  assert.deepEqual(toured.labels, ["TOUR", "Coral Bay"]);
  assert.deepEqual(seasonRaceOf({ episodes: [1, 2], rows, table, you: "a" }).labels, ["Wk 1", "Wk 2"]);
  assert.equal(raceStep("Tournament"), "tournament");
  assert.equal(raceStep("Race"), "race");
  assert.equal(raceStep("Game"), "week");
  assert.equal(raceStep(null), "week");
});

test("a place leads a player's line, said as one: Won, 3rd; never 3 POS", () => {
  const counts = statWords([{ key: "BIR", value: 19 }, { key: "PAR", value: 42 }], "golf/pga");
  assert.equal(statWords([{ key: "BIR", value: 19 }, { key: "POS", value: 3 }, { key: "PAR", value: 42 }], "golf/pga"), `3rd · ${counts}`);
  assert.match(statWords([{ key: "POS", value: 1 }, { key: "BIR", value: 21 }], "golf/pga"), /^Won · 21 BIR$/);
  assert.match(statWords([{ key: "POS", value: 11 }], "golf/pga"), /^11th$/);
});
