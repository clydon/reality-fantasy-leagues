// What moving where you are does, said before it's saved (src/new/watching/where-words.ts). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { outWords, runName, whereChange } = jiti("../src/new/watching/where-words.ts");

const show = { one: (n) => `Episode ${n}`, many: "Episodes", named: false };
const team = { one: (n) => ["", "Chiefs at Bills", "Jets at Chiefs", "Chiefs at Broncos"][n], many: "Games", named: true };

test("what's out: of how many where that's known, in the show's own word", () => {
  assert.equal(outWords({ aired: 4, total: 16 }), "4 of 16 episodes out");
  assert.equal(outWords({ aired: 14, total: 14 }), "All 14 episodes out");
  assert.equal(outWords({ aired: 1, total: null }), "1 episode out so far");
  assert.equal(outWords({ aired: 3, total: 7, episodeWord: "Game" }), "3 of 7 games out");
  assert.equal(outWords({ aired: 0, total: 16 }), null);
});

test("a run of episodes as people say it", () => {
  assert.equal(runName(7, 7, show), "Episode 7");
  assert.equal(runName(7, 8, show), "Episodes 7 and 8");
  assert.equal(runName(7, 12, show), "Episodes 7 to 12");
  assert.equal(runName(1, 2, team), "Chiefs at Bills and Jets at Chiefs");
  assert.equal(runName(1, 3, team), "Chiefs at Bills to Chiefs at Broncos");
});

test("forward says what you'll be shown, in your games where you play", () => {
  assert.equal(whereChange(6, 7, { ...show, plays: true }), "Shows Episode 7’s results, in all your games.");
  assert.equal(whereChange(5, 8, { ...show, plays: true }), "Shows the results of Episodes 6 to 8, one at a time, in all your games.");
  assert.equal(whereChange(6, 7, { ...show, plays: false }), "Shows you Episode 7: what happened, the stats, what was said.");
});

test("back says what's hidden again; staying says nothing", () => {
  assert.equal(whereChange(7, 6, { ...show, plays: true }), "Hides Episode 7 again.");
  assert.equal(whereChange(7, 4, { ...show, plays: false }), "Hides Episodes 5 to 7 again.");
  assert.equal(whereChange(7, 0, { ...show, plays: false }), "Hides every one of them again.");
  assert.equal(whereChange(7, 7, { ...show, plays: true }), "");
});
