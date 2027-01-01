// A game's plays as lines of its talk (src/lib/sports/talk-plays.ts), from four real games.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { spoken, toldPlays } = jiti("../src/lib/sports/talk-plays.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");

const read = (league, file) => {
  const game = require(`./fixtures/espn/${file}.json`);
  const sides = game.header.competitions[0].competitors.map((x) => ({ id: String(x.id ?? x.team.id), abbr: x.team.abbreviation, home: x.homeAway === "home" }));
  const plays = sportOf(league).timeline(game);
  return { plays, sides, told: toldPlays(league, plays, sides) };
};

test("football: every play, by last names, with its yards; a score has the score it made it", () => {
  const { told } = read("football/nfl", "nfl-401872958");
  assert.ok(told.length > 150);
  assert.ok(told.some((t) => t.words === "No catch, Brissett to Brooks" && t.n === 0));
  const td = told.find((t) => t.words.startsWith("Touchdown"));
  assert.equal(td.words, "Touchdown, Purdy to Evans");
  assert.deepEqual(td.score, [0, 7]);
  assert.equal(told.filter((t) => t.score).every((t) => t.team !== null), true);
});

test("on its own, a play says its yards too", () => {
  const { told } = read("football/nfl", "nfl-401872958");
  assert.equal(spoken(told.find((t) => t.words === "No catch, Brissett to Brooks")), "No catch, Brissett to Brooks");
  const at = (n) => spoken({ ...told[0], words: "Run, Hall", n });
  assert.deepEqual([12, 1, 0, -3].map(at), ["Run, Hall, 12 yards", "Run, Hall, 1 yard", "Run, Hall, no gain", "Run, Hall, lost 3 yards"]);
  assert.equal(spoken({ ...told[0], words: "Halftime", n: null }), "Halftime");
});

test("baseball: every batter and each half as it starts, never a pitch; a name with Jr. in it isn't cut", () => {
  const { told } = read("baseball/mlb", "mlb-401907924");
  assert.ok(told.some((t) => t.words === "Top of the 2nd" && t.team === null));
  assert.ok(!told.some((t) => /^Pitch \d/.test(t.words)));
  assert.ok(!told.some((t) => / Jr$/.test(t.words)));
});

test("basketball and hockey: what changed the score, and how each part ended", () => {
  const nba = read("basketball/nba", "nba-401909093").told;
  assert.ok(nba.every((t) => t.team === null || t.score));
  assert.ok(nba.some((t) => t.n === 3 && /^Merrill, three from \d+ feet$/.test(t.words)));
  const nhl = read("hockey/nhl", "nhl-401892547").told;
  assert.ok(nhl.some((t) => t.words === "Goal, Montour"));
});

test("only what it's given: a game up to a moment says nothing after it", () => {
  const { plays, sides } = read("football/nfl", "nfl-401872958");
  const upTo = plays.slice(0, 40), ids = new Set(upTo.map((p) => p.id));
  assert.ok(toldPlays("football/nfl", upTo, sides).every((t) => ids.has(t.play.id)));
});
