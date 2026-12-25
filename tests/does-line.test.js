// What a game has you do, in a line, off its spec (src/lib/game/does-line.ts): what an invite says of each of a couch's games.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { doesLine } = jiti("../src/lib/game/does-line.ts");
const BASES = require("../src/lib/game/start-gallery/bases.json");
const { expand } = require("../src/lib/game/start-gallery");

const list = BASES.bases ?? BASES;
const says = (id, each) => doesLine(expand(list.find((b) => b.id === id).spec), each);

test("a drafted lineup, a survival pool, questions, and a game that's one night", () => {
  assert.equal(says("fantasy"), "Draft 5, start 3 each episode. Most fantasy points wins");
  assert.equal(says("pool"), "Pick who stays each episode. Longest streak wins");
  assert.equal(says("pool", null), "Pick who stays. Longest streak wins");
  assert.equal(says("sheet"), "Three questions each episode. Most points wins");
  assert.equal(says("coop"), "One question each episode. You all win or lose together");
  assert.equal(doesLine(null), null);
});

test("every way to play Start a game has says something, short enough for a phone", () => {
  for (const b of list) {
    if (!b.spec) continue;
    const line = doesLine(expand(b.spec));
    assert.ok(line && line.length <= 90 && !/undefined|null|NaN/.test(line), `${b.id}: ${line}`);
  }
});
