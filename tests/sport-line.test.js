// How it plays' line in a sport's words (src/new/show/sport-line.ts): a game on one game says "One game", never its span's
// number in the season ("Game 12 · Draft 3": lane 6 part 21).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src") } });
const { sportLine } = jiti("../src/new/show/sport-line.ts");

test("a game on one game: its span is One game, whatever the season calls the week", () => {
  for (const span of ["Game 12", "Ep 12", "Week 12", "Wk 12", "All season"]) assert.equal(sportLine(`${span} · Draft 3`, "football/nfl", true), "One game · Draft 3", span);
});

test("a longer game keeps its span, and a show's line is left as written", () => {
  assert.equal(sportLine("Game 12 · Draft 3", "football/nfl", false), "Game 12 · Draft 3");
  assert.equal(sportLine("Ep 12 · Draft 3", null, true), "Ep 12 · Draft 3");
});
