/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A mid-game call never comes over somebody writing in the talk, and the cursor alone isn't writing (src/new/sports/midgame/writing.ts): on Android the
// Back button puts the keyboard away and leaves it there. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { writing, keyboardWatch, KEY_MS, KEYBOARD_PX } = jiti("../src/new/sports/midgame/writing.ts");
const { toChange } = jiti("../src/new/sports/midgame/midgame.tsx");

test("writing is letters in the box or a key a moment ago, never the cursor alone", () => {
  assert.equal(writing({ focused: true, text: "", sinceKey: Infinity }), false, "one word sent long ago, the cursor still there");
  assert.equal(writing({ focused: true, text: "   ", sinceKey: KEY_MS }), false);
  assert.equal(writing({ focused: true, text: "", sinceKey: KEY_MS - 1 }), true, "just sent, or about to start");
  assert.equal(writing({ focused: true, text: "Eag", sinceKey: Infinity }), true, "half a word, thinking");
  assert.equal(writing({ focused: false, text: "Eag", sinceKey: 0 }), false, "the box let go of");
});

test("the keyboard has gone once the height it took is back", () => {
  const watch = keyboardWatch(760);
  assert.deepEqual([760, 700, 455, 455, 470, 455, 760].map(watch), [false, false, false, false, false, false, true], "up at 455, another keyboard, then gone");
  assert.equal(watch(760), false, "said once");
  assert.deepEqual([450, 720].map(watch), [false, true], "and again the next time, the browser's bar back over the page");
});

test("the browser's own bars aren't a keyboard, nor is a phone that never showed one", () => {
  const bars = keyboardWatch(700);
  assert.deepEqual([760, 700, 760 - KEYBOARD_PX, 760].map(bars), [false, false, false, false]);
  const already = keyboardWatch(455);
  assert.deepEqual([455, 400].map(already), [false, false]);
});

test("your answer can be changed: the other of two, another of more", () => {
  assert.equal(toChange(2), "Tap the other one to change it");
  assert.equal(toChange(4), "Tap another to change it");
});
