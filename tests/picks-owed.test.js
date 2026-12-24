/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// When a week's picks somebody has made some of are still theirs to finish (src/lib/server/answers.ts summaryOf's `one`: Home and the bell leave it be).
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { summaryOf } = jiti("../src/lib/server/answers.ts");

const NFL = "football/nfl";
/** Week 16 of 2026: Thursday night, Christmas's three, then the rest of it. */
const WEEK = [["thu", "2026-12-25T01:15:00Z"], ["xmas1", "2026-12-25T18:00:00Z"], ["xmas2", "2026-12-25T21:30:00Z"], ["xmas3", "2026-12-26T01:15:00Z"], ["sun1", "2026-12-27T18:00:00Z"], ["sun2", "2026-12-27T21:25:00Z"]].map(([id, startsAt]) => ({ id, league: NFL, startsAt, started: false, called: null, sides: [{ id: "a", name: "A" }, { id: "b", name: "B" }] }));
const owed = (picked, o = {}) => {
  const games = o.games ?? WEEK;
  const q = { id: "winner", ask: "Who wins?", answer: "side", each: "game", asked: "each", status: "open", points: 1, closesAt: games[0].startsAt, games, mine: picked.length ? Object.fromEntries(picked.map((id) => [id, "a"])) : null };
  const m = summaryOf({ out: null, done: null, bank: null, word: o.word ?? "Week", episode: 16, questions: [q], cast: [], groups: [], ...(o.came ? { came: true } : {}) }, false);
  return !!m && m.answered < m.of && !m.one;
};

test("a week begun on is asked for till it's done; one game tapped by itself isn't a week begun on", () => {
  assert.equal(owed([]), true, "on the sheet with nothing picked: joined to play it");
  assert.equal(owed(["sun1"]), false, "one, made on that game's own page");
  assert.equal(owed(["sun1", "sun2"]), true);
  assert.equal(owed(WEEK.map((g) => g.id)), false, "all of it");
});

test("nor are Christmas's, however many of the three", () => {
  assert.equal(owed(["xmas1", "xmas2"]), false);
  assert.equal(owed(["xmas1", "xmas2", "xmas3"]), false);
  assert.equal(owed(["xmas1", "xmas2", "sun1"]), true, "another day's as well: a week begun on");
});

test("somebody who came for the week's picks, by its link or its button, is asked for the rest from their first", () => {
  assert.deepEqual([owed([], { came: true }), owed(["sun1"], { came: true }), owed(["xmas1", "xmas2"], { came: true }), owed(WEEK.map((g) => g.id), { came: true })], [true, true, true, false]);
  assert.equal(owed(["xmas1"], { came: true, games: WEEK.slice(1, 4).map((g) => ({ ...g, league: "basketball/nba" })), word: "Day" }), false, "a night's is still nobody's to finish");
});

test("a league with a game most nights owes nobody the rest of a night", () => {
  const five = WEEK.slice(1, 4).map((g) => ({ ...g, league: "basketball/nba" }));
  assert.equal(owed(["xmas1", "xmas2"], { games: five, word: "Day" }), false);
  assert.equal(owed([], { games: five, word: "Day" }), false);
});
