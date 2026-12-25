/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A team's record waits for somebody only where it could tell on a game of theirs that's held (src/lib/sports/hide.ts teamsToldOn): every other row of a
// week's sheet keeps its own. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { gameScoreFor, teamsToldOn } = jiti("../src/lib/sports/hide.ts");

const NBA = "basketball/nba";
const game = (id, state, at, ...teams) => ({ id, league: NBA, state, final: state === "post", at, called: null, sides: teams.map((t) => ({ id: t })) });
const now = Date.parse("2026-12-24T23:00:00Z");
const week = [
  game("1", "post", "2026-12-23T00:00:00Z", "DET", "OKC"),
  game("2", "post", "2026-12-24T00:30:00Z", "SA", "BKN"),
  game("3", "in", "2026-12-24T22:00:00Z", "NY", "UTAH"),
  game("4", "pre", "2026-12-25T17:00:00Z", "SA", "NY"),
  game("5", "pre", "2026-12-25T19:30:00Z", "MIA", "BOS"),
];
/** The phone's own rule for one game, as useGameScores asks it: hiding, its hold's window from the 24th, and what's been shown. */
const heldFor = ({ hides = true, shown = [] } = {}) => (g) => {
  const s = gameScoreFor(g, { hidden: hides, shown: shown.includes(g.id), recording: false, place: null, windowFrom: Date.parse("2026-12-24T00:00:00Z") }, now);
  return s.started && !s.open;
};

test("held for the teams of a game that's begun and hidden, and for nobody else", () => {
  assert.deepEqual([...teamsToldOn(week, heldFor({}))].sort(), ["BKN", "NY", "SA", "UTAH"], "last night's final, and one that's on: from its start, so its end says nothing");
});

test("shown, a game tells on nobody; an old one is seen; nothing waits for somebody who shows scores", () => {
  assert.deepEqual([...teamsToldOn(week, heldFor({ shown: ["2"] }))].sort(), ["NY", "UTAH"]);
  assert.deepEqual([...teamsToldOn(week, heldFor({ hides: false }))], []);
  assert.deepEqual([...teamsToldOn([], heldFor({}))], []);
});
