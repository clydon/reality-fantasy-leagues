/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Which of Start a game's kinds a game is, for its picture (src/lib/game/game-kind.ts).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "../src") } });
const { gameKind } = jiti("../src/lib/game/game-kind.ts");

test("what Start a game said it was, whatever it's called since", () => {
  assert.equal(gameKind({ made: "guillotine", name: "The Blade", gameType: "active-roster" }), "guillotine");
  assert.equal(gameKind({ made: "sp-props", name: "Prop sheet", sport: true }), "sp-props");
  assert.equal(gameKind({ made: "sp-props", name: "Fantasy league", gameType: "active-roster" }), "fantasy", "a sport's isn't a show's");
});
test("one from before it did: by its name, then by how it's won, then by its type", () => {
  const show = (name, o = {}) => gameKind({ name, ...o });
  assert.equal(show("Survival pool"), "pool");
  assert.equal(show("Three guesses · Episode 9"), "sheet");
  assert.equal(show("Weekly Lineup"), "fantasy");
  assert.equal(show("Couch Cup", { gameType: "active-roster", lead: { module: "head-to-head" } }), "h2h");
  assert.equal(show("Couch Cup", { gameType: "active-roster", lead: { module: "still-in", cut: { every: 1 } } }), "guillotine");
  assert.equal(show("Our bank", { gameType: "questions", lead: { module: "points-race", unit: "bank" } }), "bank");
  assert.equal(show("Last Ones", { gameType: "classic-draft" }), "outlast");
  assert.equal(show("Something", {}), null);
});
test("a sport's, by its name", () => {
  const sport = (name) => gameKind({ name, sport: true });
  assert.equal(sport("Pick'em · Week 16"), "sp-pickem");
  assert.equal(sport("Week 16 picks"), "sp-pickem");
  assert.equal(sport("Squares · Texans at Eagles, Week 12"), "sp-squares");
  assert.equal(sport("Fantasy league"), "sp-league");
  assert.equal(sport("Call it · Vikings at Patriots, Week 14"), "sp-pickem-team");
  assert.equal(sport("Patriots game"), null);
});
