// The bell's row, off a notice's own words (src/lib/game/bell-row.ts): your place as its picture, and the word on its button.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { nightPlace, askWord } = jiti("../src/lib/game/bell-row.ts");

test("a night's line gives your place, whether it moved, and the rest once", () => {
  const of = (title, body) => nightPlace(title, body);
  assert.deepEqual(of("Rivals: you lost to Riley", "Down to 5th · You 1, Riley 3"), { place: { rank: "5th", moved: "down" }, body: "1 point to Riley’s 3" });
  assert.deepEqual(of("Rivals: you beat Sam", "Still 1st · You 12.5, Sam 9"), { place: { rank: "1st", moved: null }, body: "12.5 points to Sam’s 9" });
  assert.deepEqual(of("Couch Cup: Carter went home", "Still 1st · 2 points ahead of Jordan"), { place: { rank: "1st", moved: null }, body: "2 points ahead of Jordan" });
  assert.deepEqual(of("Pool Party: Ori stayed", "Still tied 1st · 5 in a row"), { place: { rank: "1st", moved: null }, body: "Tied · 5 in a row" });
  assert.deepEqual(of("Couch Cup: Alexis went home", "Up to tied 2nd · 3 points behind Alex"), { place: { rank: "2nd", moved: "up" }, body: "Tied · 3 points behind Alex" });
  assert.deepEqual(of("Lineup League: Eric scored 1", "Still tied 2nd with Sam · starting Ori would've put you 1st"), { place: { rank: "2nd", moved: null }, body: "Tied with Sam · Starting Ori would've put you 1st" });
});

test("a place the title says is the picture, and the line under it stays whole", () => {
  assert.deepEqual(nightPlace("Lineup League: up to 2nd", "+6 points · 4 points behind Alex"), { place: { rank: "2nd", moved: "up" }, body: "+6 points · 4 points behind Alex" });
  assert.deepEqual(nightPlace("Duos: your team's down to 3rd", "No points"), { place: { rank: "3rd", moved: "down" }, body: "No points" });
});

test("the finale's eve and the end keep what else they say", () => {
  assert.deepEqual(nightPlace("Finale next in Lineup League", "2nd · starting Mike would've passed Jordan"), { place: { rank: "2nd", moved: null }, body: "Starting Mike would've passed Jordan" });
  assert.deepEqual(nightPlace("Couch Cup: Ori went home", "Finale next · 2nd · 4 points behind Jordan"), { place: { rank: "2nd", moved: null }, body: "Finale next · 4 points behind Jordan" });
  assert.deepEqual(nightPlace("Jordan won Lineup League", "You were 2nd · your bench would've won it"), { place: { rank: "2nd", moved: null }, body: "Your bench would've won it" });
});

test("a line with no place in it has none", () => {
  for (const [t, b] of [
    ["Nine Lives: you lost a life", "Alexis went home · 2 lives and a buyback left"],
    ["Long Game: Jenna, your winner, is out", "Points come at the end"],
    ["You won Pool Party", "13 in a row"],
    ["Ep 5 results are in", "Survivor 51 · Reveal when you've watched."],
    ["Riley planned a watch along", "Survivor 51 · Episode 6, as it airs, Sun 8:00 PM"],
  ])
    assert.equal(nightPlace(t, b), null, t);
});

test("a reminder's button says what the reminder does", () => {
  const said = {
    "Pick who stays by 8 PM tonight": "Pick",
    "Set your lineup by 8 PM tonight": "Set it",
    "Choose a replacement by Sat 8 PM": "Choose",
    "Replace Carter by 8:00 PM": "Choose",
    "Answer 3 questions before you watch": "Answer",
    "2 things to do by 8 PM tonight": "Do them",
    "3 picks left · locks 8 PM tonight": "Pick",
    "Watch Ep 5, then pick who stays": "Watch it",
    "Something else entirely": "Do it",
  };
  for (const [title, word] of Object.entries(said)) assert.equal(askWord(title), word, title);
});
