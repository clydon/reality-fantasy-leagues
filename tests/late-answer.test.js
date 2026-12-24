// An answer to a mid-game call sent after its answerer had been told how it went (src/lib/sports/late.ts; docs/PLAN-lost-signal.md): refused by
// when the closing play had reached the server and whether their phone was still on live after it, never by the wall's clock. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { reached, hadBy, toldFirst } = jiti("../src/lib/sports/late.ts");

const s = (n) => n * 1000;

test("when a play reached us is the first read that went that far", () => {
  const log = [];
  reached(log, s(100), s(60));
  reached(log, s(110), s(60)); // nothing new
  reached(log, s(130), s(95));
  assert.equal(log.length, 2);
  assert.equal(hadBy(log, s(60)), s(100));
  assert.equal(hadBy(log, s(61)), s(130));
  assert.equal(hadBy(log, s(96)), null);
});

test("a play taken back doesn't move it", () => {
  const log = reached([], s(100), s(90));
  reached(log, s(110), s(70));
  assert.equal(hadBy(log, s(80)), s(100));
});

test("live, tapped as the play was on its way: it counts, though the play had happened", () => {
  // The snap was at 50; it reached us at 90; they tapped at 88 and it came at 92, their phone heard from every 5 s all along.
  assert.equal(toldFirst(s(90), s(91), s(92)), false);
  // A slow send, still.
  assert.equal(toldFirst(s(90), s(115), s(118)), false);
});

test("live, and told of it a minute ago: too late", () => {
  assert.equal(toldFirst(s(90), s(148), s(150)), true);
});

test("silent since before it reached us: not told", () => {
  assert.equal(toldFirst(s(90), s(60), s(200)), false);
  assert.equal(toldFirst(s(90), s(99), s(200)), false);
});

test("behind live from the start, or the server knows nothing of them: on their word, as ever", () => {
  assert.equal(toldFirst(s(90), 0, s(5000)), false);
  assert.equal(toldFirst(null, s(100), s(5000)), false);
});
