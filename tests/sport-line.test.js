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

test("a sport's game says how it's won to someone new, never its places by position (lane 6 part 64)", () => {
  const { sportIntro } = jiti("../src/new/show/sport-line.ts");
  const text = "Everyone drafts 13 and starts 10 each week (1 PG, 1 SG, 1 G, 1 SF, 1 PF, 1 F, 2 C and 2 Util).";
  assert.equal(sportIntro(text, null, "Week"), "Everyone drafts 13 and starts 10 each week.");
  assert.equal(sportIntro(text, { by: "categories", stats: Array(9).fill("x") }, "Week"), "Everyone drafts 13 and starts 10 each week. Each week, take more of the 9 categories than your opponent.");
  assert.equal(sportIntro("Everyone drafts 23.", { by: "roto", stats: Array(10).fill("x") }, "Week"), "Everyone drafts 23. The best season totals in 10 categories win.");
});
