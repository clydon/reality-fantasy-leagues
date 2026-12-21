// A couch's sports game named by what you do in it (src/lib/sports/play-name.ts; the redesign's piece 3): Who wins, This week's picks
// (a past week's by its week), a draft by its kind, Squares, a team's games by the team; a show's game keeps its own name. No server.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { playName } = jiti("../src/lib/sports/play-name.ts");

const NOW = Date.parse("2026-12-19T17:00:00Z");
const at = (days) => new Date(NOW + days * 86_400_000).toISOString();
const g = (o) => ({ picked: null, sport: true, event: null, on: null, gameName: "", name: "", kickoff: null, ...o });

test("a one-game who-wins, called or a rivalry, is Who wins", () => {
  assert.equal(playName(g({ picked: "call", event: "1", gameName: "Call it", name: "Call it · Bills at Chiefs" }), NOW), "Who wins");
  assert.equal(playName(g({ picked: "rivalry", event: "1", gameName: "Rivalry", name: "Rivalry" }), NOW), "Who wins");
});

test("a week's sheet is this week's while its next lock is this week, else its week's", () => {
  const week = g({ on: { what: "Week 12" }, gameName: "Pick'em", name: "Pick'em · Week 12" });
  assert.equal(playName({ ...week, kickoff: at(1) }, NOW), "This week's picks");
  assert.equal(playName({ ...week, kickoff: at(-10) }, NOW), "Week 12 picks");
  assert.equal(playName({ ...week, kickoff: at(9) }, NOW), "Week 12 picks");
  // Over, it's its week's however recent its kickoff (lane 6 part 11: the Games sheet beside the page).
  assert.equal(playName({ ...week, kickoff: at(-1), over: true }, NOW), "Week 12 picks");
});

test("no jargon: a draft builds a team, squares are a score grid, a team's Pick'em is its games", () => {
  // Lane 6 part 28: a draft by its kind as its page titles it, never "Build a team".
  assert.equal(playName(g({ event: "1", gameName: "Game-night draft", name: "Draft" }), NOW), "Game-night draft");
  assert.equal(playName(g({ event: "1", gameName: "Riley's draft", name: "Riley's draft · Eagles at Jets, Week 12" }), NOW), "Riley's draft");
  assert.equal(playName(g({ event: "1", gameName: "Squares", name: "Squares" }), NOW), "Squares", "the gallery's and the page's name (lane 6 part 14)");
  assert.equal(playName(g({ on: { what: "Every Giants game" }, gameName: "Pick'em", name: "Alex's Pick'em" }), NOW), "Every Giants game");
});

test("a question keeps its question, and a show's game its own name", () => {
  assert.equal(playName(g({ event: "1", gameName: "More than 44 points?", name: "More than 44 points? · Bills at Chiefs" }), NOW), "More than 44 points?");
  assert.equal(playName({ picked: null, sport: false, on: null, gameName: "Weekly Lineup", name: "Lineup League" }, NOW), "Lineup League");
});
