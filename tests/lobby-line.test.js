// The one comment on a watch along's tile (src/lib/game/lobby-line.ts): nothing in it for somebody who hasn't seen the episode. Made-up comments and people.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { saysNothing, lineFrom } = jiti("../src/lib/game/lobby-line.ts");

const NAMES = new Set(["rose", "quill", "dev", "marsh", "jeff", "mo"]);
const ok = (x) => saysNothing(x, NAMES);

test("what anybody could say in the first two minutes of anything", () => {
  for (const x of ["I want to pet an elephant so bad", "Did he just do a cartwheel?", "This music is so good", "Why is it so dark, lol", "I’m already stressed", "That boat looks tiny!", "So happy to be watching live"]) assert.ok(ok(x), x);
});
test("nobody's named: not the cast, however it's typed, nor anybody with a capital", () => {
  for (const x of ["Rose looks so happy here", "I love rose so much", "I love Rose’s hat so much", "dev is my favorite already", "This is so Gordon", "Probst looks great tonight", "What is jeff wearing", "I love this, Cam", "LOOK at this boat", "This is SO good"]) assert.ok(!ok(x), x);
});
test("no number, however it's said", () => {
  for (const x of ["I need 3 of those boats", "There are two of them", "This is my first time", "I love both of them"]) assert.ok(!ok(x), x);
});
test("not a word of who won, left, voted, cried or died, nor what only somebody who'd seen it would say", () => {
  for (const x of ["I hope he wins this", "He is so voted off", "She already left us", "I am crying already", "Someone dies I bet", "They sent him home", "So he goes home then", "This is the best season", "I know what happens here", "That twist was crazy", "Not again with this guy", "He should be out"]) assert.ok(!ok(x), x);
});
test("nor a link, a tag, a picture, swearing or a shout; nor too short or long to be anything", () => {
  for (const x of ["see http://x.example", "u/somebody is so right", "[this](x) is so good", "This is so good 😂", "I am so *happy*", "lol", "I love it", "I have been waiting for this for such a very long time", "What the fuck is this", "This is bullshit already"]) {
    if (x === "I love it") assert.ok(ok(x), "three words is enough");
    else assert.ok(!ok(x), x);
  }
});
test("the most upvoted that passes, from the first two minutes; none's fine", () => {
  const at = (min, score, body) => ({ at: min * 60_000, score, body });
  const all = [at(1, 90, "Rose wins this"), at(0.5, 12, "This music is so good"), at(1.5, 40, "That boat looks tiny!"), at(3, 200, "Why is it so dark, lol"), at(-1, 300, "I am so ready for this")];
  assert.equal(lineFrom(all, NAMES).body, "That boat looks tiny!");
  assert.equal(lineFrom(all.slice(0, 1), NAMES), null);
});
