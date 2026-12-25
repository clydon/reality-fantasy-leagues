// What the desk says of a season to an admin who's still watching it: when a stage began, and what changed, up to the episode they're on (src/lib/desk-held.ts).
// The page itself, and what it's sent: scripts/dev-test/check-desk-stages.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { lineUpTo, startsUpTo } = jiti("../src/lib/desk-held.ts");

test("a stage says when it began once they've come to it", () => {
  const starts = { pairs: 4, alone: 6, final: 9 };
  assert.deepEqual(startsUpTo(starts, 4), { pairs: 4 });
  assert.deepEqual(startsUpTo(starts, 3), {});
  assert.deepEqual(startsUpTo(starts, 0), {}, "added, and not begun");
  assert.deepEqual(startsUpTo(starts, Infinity), starts, "somebody who doesn't watch it, or who's asked to see it");
  assert.deepEqual(startsUpTo(null, 4), {});
});

test("a line of History says an episode they've seen, and of a later one only that it's later", () => {
  const four = (text) => lineUpTo(text, 4);
  assert.equal(four("Pairs started in Episode 4"), "Pairs started in Episode 4");
  assert.equal(four("The Final started in Episode 9"), "The Final started in a later episode");
  assert.equal(four("The show changed from Episode 12: a new advantage"), "The show changed from a later episode: a new advantage");
  assert.equal(four('Episode 9\'s "something new": not new'), 'A later episode\'s "something new": not new');
  assert.equal(four("Read again: Episodes 3, 5 and 9; Ep 2"), "Read again: later episodes; Ep 2");
  assert.equal(four("Read again: Episodes 1–4"), "Read again: Episodes 1–4");
  assert.equal(four("Fixed a mistake: 12 people, 3 teams"), "Fixed a mistake: 12 people, 3 teams", "a number that isn't an episode's stays");
  assert.equal(lineUpTo("The Final started in Episode 9", Infinity), "The Final started in Episode 9");
});
