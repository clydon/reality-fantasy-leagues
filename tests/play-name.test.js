// A couch's sports game named by what you do in it (src/lib/sports/play-name.ts; the redesign's piece 3): Who wins, Week 12 picks,
// a draft by its kind, Squares, a team's games by the team; a show's game keeps its own name. No server.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { playName, sportsGameName, isTurnPicks, turnIn, picksAsked, oneAsked, closesAt } = jiti("../src/lib/sports/play-name.ts");

const g = (o) => ({ picked: null, sport: true, event: null, on: null, gameName: "", name: "", ...o });

test("a one-game who-wins, called or a rivalry, is Who wins", () => {
  assert.equal(playName(g({ picked: "call", event: "1", gameName: "Call it", name: "Call it · Bills at Chiefs" })), "Who wins");
  assert.equal(playName(g({ picked: "rivalry", event: "1", gameName: "Rivalry", name: "Rivalry" })), "Who wins");
});

test("a week's sheet has one name, its week's, before, during and after", () => {
  // "This week's picks" on one screen was "Week 12 picks" on the next (lane 6 part 63).
  assert.equal(playName(g({ on: { what: "Week 12" }, gameName: "Pick'em", name: "Pick'em · Week 12" })), "Week 12 picks");
  assert.equal(sportsGameName({ name: "Pick'em · Week 12", on: { what: "Week 12" } }), "Week 12 picks");
});

test("only the picks are a week's or a day's picks: what else is played that week keeps its own name, and the week after it", () => {
  const said = (name, what) => [playName(g({ on: { what }, gameName: name.split(" · ")[0], name })), sportsGameName({ name, on: { what } })];
  assert.deepEqual(said("A draft · Week 16", "Week 16"), ["A draft", "A draft · Week 16"]);
  assert.deepEqual(said("Confidence pool · Week 16", "Week 16"), ["Confidence pool", "Confidence pool · Week 16"]);
  // A day by its name where it has one, else its date; never "Day 63".
  assert.deepEqual(said("Pick'em · Christmas", "Christmas"), ["Christmas picks", "Christmas picks"]);
  assert.deepEqual(said("Pick'em · Sat, Dec 26", "Sat, Dec 26"), ["Sat, Dec 26 picks", "Sat, Dec 26 picks"]);
  // What a tap on a winner puts you on, which Home doesn't take for a sport of yours.
  const turn = (name, what, event = null) => isTurnPicks({ name, gameName: name, on: what && { what }, event });
  assert.deepEqual([turn("Pick'em · Week 16", "Week 16"), turn("Pick'em · Christmas", "Christmas"), turn("A draft · Week 16", "Week 16"), turn("Pick'em", "Every Giants game"), turn("Pick'em · Bills at Chiefs", "Bills at Chiefs", "1")], [true, true, false, false, false]);
});

test("a week's picks as a stranger's asked to them: what to do, never a show's words", () => {
  const picks = (what, league, games, o = {}) => ({ name: `Pick'em · ${what}`, gameName: "Pick'em", on: { what }, event: null, many: { league, games }, ...o });
  assert.deepEqual(picksAsked(picks("Week 16", "football/nfl", 16)), { of: "NFL, 16 games", line: "Tap who you think wins", message: "Pick the winners with me: NFL, Week 16." });
  assert.equal(picksAsked(picks("Christmas", "basketball/nba", 5)).message, "Pick the winners with me: NBA, Christmas.");
  assert.deepEqual([picksAsked(picks("Week 16", "football/nfl", 16, { gameName: "A draft", name: "A draft · Week 16" })), picksAsked(picks("Week 16", "football/nfl", 16, { many: undefined }))], [null, null]);
});

test("who wins one game, put to a stranger: the game by its name and what to do, for that alone", () => {
  const one = (what, o = {}) => oneAsked({ name: `Pick'em · ${what}`, gameName: "Pick'em", on: { what }, sport: true, event: "401873140", kickoff: "2026-12-25T01:15:00.000Z", ...o });
  assert.deepEqual(one("Texans at Eagles"), { name: "Texans at Eagles", line: "Tap who you think wins", message: "Who wins, Texans at Eagles? Pick it with me." });
  assert.deepEqual([one("Week 16"), one("Christmas"), one("Texans at Eagles", { kickoff: null }), one("Texans at Eagles", { gameName: "A draft", name: "A draft · Texans at Eagles" })], [null, null, null, null]);
  // When it's closed: as its one game starts, and never as a week's first does (the link to a week's picks said it had closed, with fifteen games to pick).
  const at = (o) => closesAt({ sport: true, event: "401873140", kickoff: "2026-12-25T01:15:00.000Z", ...o });
  assert.deepEqual([at({}), at({ event: null }), at({ kickoff: null }), at({ sport: false })], [Date.parse("2026-12-25T01:15:00.000Z"), null, null, null]);
});

test("the turn a game's own name says it's on, as a push says it", () => {
  assert.deepEqual(["Pick'em · Week 16", "Pick'em · Wk 4", "Pick'em · Christmas", "Pick'em · Sat, Dec 26"].map(turnIn), ["Week 16", "Week 4", "Christmas", "Sat, Dec 26"]);
  assert.deepEqual(["Pick'em", "Pick'em · Bills at Chiefs", "Every Giants game", "Our Christmas pool"].map(turnIn), [null, null, null, null]);
});

test("no jargon: a draft builds a team, squares are a score grid, a team's Pick'em is its games", () => {
  // Lane 6 part 28: a draft by its kind as its page titles it, never "Build a team".
  assert.equal(playName(g({ event: "1", gameName: "Game-night draft", name: "Draft" })), "Game-night draft");
  assert.equal(playName(g({ event: "1", gameName: "Riley's draft", name: "Riley's draft · Eagles at Jets, Week 12" })), "Riley's draft");
  assert.equal(playName(g({ event: "1", gameName: "Squares", name: "Squares" })), "Squares", "the gallery's and the page's name (lane 6 part 14)");
  assert.equal(playName(g({ on: { what: "Every Giants game" }, gameName: "Pick'em", name: "Alex's Pick'em" })), "Every Giants game");
});

test("a question keeps its question, and a show's game its own name", () => {
  assert.equal(playName(g({ event: "1", gameName: "More than 44 points?", name: "More than 44 points? · Bills at Chiefs" })), "More than 44 points?");
  assert.equal(playName({ picked: null, sport: false, on: null, gameName: "Weekly Lineup", name: "Lineup League" }), "Lineup League");
});
