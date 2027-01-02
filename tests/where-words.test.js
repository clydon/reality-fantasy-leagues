// What a move of where you are says before it's saved, and how far everybody else has got (src/new/watching/where-words.ts). `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { runName, whereChange, farWords } = jiti("../src/new/watching/where-words.ts");

const show = { one: (n) => `Episode ${n}`, many: "Episodes", named: false, plays: false };
const team = { one: (n) => ["", "Rays at Brewers", "Chiefs at Bills", "Jets at Bills"][n], many: "Games", named: true, plays: false };

test("a run of episodes, by number; of a team's games, by name or by how many", () => {
  assert.equal(runName(7, 7, show), "Episode 7");
  assert.equal(runName(7, 8, show), "Episodes 7 and 8");
  assert.equal(runName(7, 12, show), "Episodes 7 to 12");
  assert.equal(runName(2, 2, team), "Chiefs at Bills");
  assert.equal(runName(1, 3, team), "3 games");
});

test("going on shows, going back hides again", () => {
  assert.equal(whereChange(6, 9, show), "Shows Episodes 7 to 9");
  assert.equal(whereChange(6, 7, show), "Shows Episode 7");
  assert.equal(whereChange(6, 5, show), "Hides Episode 6 again");
  assert.equal(whereChange(6, 4, show), "Hides Episodes 5 and 6 again");
  assert.equal(whereChange(6, 0, show), "Hides all 6 again");
  assert.equal(whereChange(1, 0, show), "Hides Episode 1 again");
  assert.equal(whereChange(6, 6, show), "");
  assert.equal(whereChange(0, 2, team), "Shows 2 games");
});

test("on a season you play, going on is its reveal, one at a time", () => {
  assert.equal(whereChange(7, 8, { ...show, plays: true }), "Its reveal is next");
  assert.equal(whereChange(7, 9, { ...show, plays: true }), "Their reveals are next");
});

test("everybody else by what they've still to watch, never as behind", () => {
  assert.deepEqual([0, 4, 8, 9, 10].map((n) => farWords(n, 9)), ["Not started", "5 to watch", "1 to watch", "All caught up", "All caught up"]);
});

test("a show that's one night has no number: seen, not seen, or on now", () => {
  assert.deepEqual([0, 1].map((n) => farWords(n, 1, true)), ["Hasn’t seen it", "Seen it"]);
  assert.equal(farWords(0, 0, true), "", "nobody hasn't seen what hasn't been on");
  const night = { one: () => "the show", many: "Shows", named: false, night: true };
  assert.equal(whereChange(0, 1, { ...night, plays: false }), "Shows who won");
  assert.equal(whereChange(1, 0, { ...night, plays: false }), "Hides who won again");
  assert.equal(whereChange(0, 1, { ...night, plays: true }), "Its reveal is next");
});
