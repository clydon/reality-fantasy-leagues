// A show's stat columns in words everyone can read (docs/PLAN-watch-along-split.md W7; src/lib/stats/words.ts): a head is the moment's
// label less its chip's words, only where those words go as a whole phrase; a short is flagged when it doesn't read alone.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fullWords, shortFlags } = jiti("../src/lib/stats/words.ts");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");

test("a head drops its chip's words where they're a whole phrase", () => {
  assert.equal(fullWords("Received votes at Tribal Council and survived", "Tribal Council"), "Received votes and survived");
  assert.equal(fullWords("Zero votes at Tribal Council", "Tribal Council"), "Zero votes");
  assert.equal(fullWords("Won the Immunity challenge", "Immunity challenge"), "Won");
  assert.equal(fullWords("2nd in the Immunity challenge", "Immunity challenge"), "2nd");
  assert.equal(fullWords("Tribe won the Immunity challenge", "Immunity challenge"), "Tribe won");
  assert.equal(fullWords("Skipped a task with an Express Pass", "Express Pass"), "Skipped a task");
  assert.equal(fullWords("Game goes to extra innings", "Game"), "Goes to extra innings");
  assert.equal(fullWords("Won the Game", "Game"), "Won");
});

test("a head stays whole when the chip's words aren't a phrase of their own, or nothing would read", () => {
  assert.equal(fullWords("Pitcher completes the entire game", "Game"), "Pitcher completes the entire game");
  assert.equal(fullWords("Sat out a challenge", "Immunity challenge"), "Sat out a challenge");
  assert.equal(fullWords("Voted with the majority", "Tribal Council"), "Voted with the majority");
  assert.equal(fullWords("Immunity challenge", "Immunity challenge"), "Immunity challenge");
});

test("a short that's an abbreviation or cut off part-way is flagged; one that reads alone isn't", () => {
  assert.deepEqual(shortFlags("Pts/ep", "Points an episode"), ["abbreviation"]);
  assert.deepEqual(shortFlags("TC votes", "Votes at Tribal Council"), ["abbreviation"]);
  assert.deepEqual(shortFlags("Received votes", "Received votes at Tribal Council and survived", "Tribal Council"), ["cut off"]);
  assert.deepEqual(shortFlags("Host breaks", "The host breaks character"), ["cut off"]);
  assert.deepEqual(shortFlags("Made a direct", "Made a direct accusation"), ["cut off"]);
  assert.deepEqual(shortFlags("Won", "Won the Game", "Game"), []);
  assert.deepEqual(shortFlags("Apologized", "Apologized to another cast member"), []);
  assert.deepEqual(shortFlags("Survived votes", "Received votes at Tribal Council and survived", "Tribal Council"), []);
});

test("Survivor's own shorts all read alone", () => {
  const b = BUILT_IN_BLOCKS.survivor.blocks;
  const segs = new Map((b.segments ?? []).map((s) => [s.id, s.name]));
  for (const m of momentsFor(b)) assert.deepEqual(shortFlags(m.short, m.label, segs.get(m.from.segment) ?? ""), [], `${m.id}: "${m.short}" of "${m.label}"`);
});

test("a one-word deed drops a chip named straight after it; a longer one keeps it", () => {
  assert.equal(fullWords("Played Diamond Power of Veto", "Diamond Power of Veto"), "Played");
  assert.equal(fullWords("Had Diamond Power of Veto used against them", "Diamond Power of Veto"), "Had Diamond Power of Veto used against them");
  assert.deepEqual(shortFlags("Made a relationship", "Made a relationship or family announcement"), ["cut off"]);
});
