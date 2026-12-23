const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { whyWorth } = jiti("../src/lib/game/waiver-worth.ts");

const free = [
  { id: "a", total: 48, last: 2, tag: "Won immunity" },
  { id: "b", total: 30, last: 12, tag: null },
  { id: "c", total: 20, last: 1, tag: "Won immunity ×2" },
  { id: "d", total: 4, last: 0, tag: null },
];

test("the most points, the best last episode, what the show says, else nothing", () => {
  assert.equal(whyWorth("a", free, "episode"), "Most points of anyone free");
  assert.equal(whyWorth("b", free, "game"), "Best last game of anyone free: 12");
  assert.equal(whyWorth("c", free, "episode"), "Won immunity ×2");
  assert.equal(whyWorth("d", free, "episode"), null);
});

test("level at the top is said as level, and nobody's the best of nothing", () => {
  assert.equal(whyWorth("a", [free[0], { ...free[1], total: 48 }], "episode"), "Level for the most points of anyone free");
  assert.equal(whyWorth("a", [{ id: "a", total: 0, last: 0, tag: null }, { id: "b", total: 0, last: null, tag: null }], "episode"), null);
});
