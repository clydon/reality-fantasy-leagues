// Saving what's tapped on a game's settings (src/new/manage/saving.ts): on the screen at once, sent once the tapping stops, all of a sheet under one batch however many times it's sent, one
// "Saved" when it's shut, and everything that isn't in put back when it can't be. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { makeSaver } = jiti("../src/new/manage/saving.ts");

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Till it's so, however busy the machine is; then a moment more, for whatever mustn't follow. */
async function till(is) {
  for (const end = Date.now() + 10000; !is() && Date.now() < end; ) await wait(2);
  await wait(4);
}
/** A server that keeps a number: a tap sets it. `held`: it answers once it's let (w.answer()). `no`: refuses, saying so. */
function world({ held = false, n = 3 } = {}) {
  const w = { n, start: {}, sent: [], said: [], batches: 0, no: null, page: n, answer: null };
  w.saver = makeSaver({
    waitMs: 15,
    newBatch: () => `b${++w.batches}`,
    send: async (taps, batch, last) => {
      w.sent.push({ taps: taps.map((t) => t.set[2]), batch, last });
      await (held ? new Promise((ok) => (w.answer = ok)) : wait(1));
      if (w.no) throw new Error(w.no);
      w.start[batch] ??= w.n;
      for (const t of taps) w.n = t.set[2];
      return { board: w.n, batch: w.n === w.start[batch] ? null : batch };
    },
    landed: (page) => void (w.page = page),
    saved: (batch) => w.said.push(`saved ${batch}`),
    wrong: (why) => w.said.push(`wrong: ${why}`),
  });
  w.tap = (v) => w.saver.tap({ t: { set: ["size", "n", v] }, to: () => v });
  /** What's on the screen. */
  w.see = () => w.saver.now().waiting.reduce((x, e) => e.to(x), w.page);
  return w;
}

test("a tap's on the screen at once, and three quick ones go together", async () => {
  const w = world();
  for (const v of [4, 5, 4]) {
    w.tap(v);
    assert.equal(w.see(), v);
  }
  assert.equal(w.sent.length, 0);
  await till(() => w.page === 4);
  assert.deepEqual(w.sent, [{ taps: [4, 5, 4], batch: "b1", last: false }]);
  assert.equal(w.see(), 4);
  assert.deepEqual(w.said, [], "nothing's said while the sheet's open");
  w.saver.shut();
  await till(() => w.said.length);
  assert.deepEqual(w.said, ["saved b1"]);
});

test("a tap with no sheet over it is saved, and said, once the tapping stops; two close together are one", async () => {
  const w = world();
  const alone = (v) => w.saver.tap({ t: { set: ["waivers", "hours", v] }, to: () => v }, { alone: true });
  alone(4);
  alone(5);
  assert.equal(w.see(), 5);
  await till(() => w.said.length);
  assert.deepEqual(w.sent, [{ taps: [4, 5], batch: "b1", last: false }]);
  assert.deepEqual(w.said, ["saved b1"]);
  alone(6);
  await till(() => w.said.length === 2);
  assert.deepEqual([w.sent[1].batch, w.said], ["b2", ["saved b1", "saved b2"]], "the next is its own");
  // It can't be saved: it goes back, and it's said, with no sheet there to say it.
  w.no = "No signal";
  alone(9);
  await till(() => w.said.length === 3);
  assert.deepEqual([w.see(), w.said.at(-1)], [6, "wrong: No signal"]);
});

test("a sheet that's sent twice is one batch, said once; the next sheet's is another", async () => {
  const w = world();
  w.tap(4);
  await till(() => w.page === 4);
  w.tap(5);
  w.saver.shut();
  await till(() => w.said.length);
  assert.deepEqual(w.sent.map((x) => x.batch), ["b1", "b1"]);
  assert.deepEqual(w.said, ["saved b1"]);
  w.tap(2);
  w.saver.shut();
  await till(() => w.said.length === 2);
  assert.deepEqual([w.sent.at(-1).batch, w.said.at(-1)], ["b2", "saved b2"]);
});

test("shut before the tapping's stopped long enough: it goes then, not after", async () => {
  const w = world();
  w.tap(4);
  w.saver.shut();
  assert.equal(w.sent.length, 1, "at once");
  await till(() => w.said.length);
  assert.equal(w.n, 4);
  assert.deepEqual(w.said, ["saved b1"]);
});

test("tapped while one's on its way: never lost, never out of order, never off the screen", async () => {
  const w = world({ held: true });
  w.tap(4);
  await till(() => w.answer);
  assert.equal(w.sent.length, 1);
  w.tap(5);
  assert.equal(w.see(), 5);
  await wait(40);
  assert.equal(w.sent.length, 1, "the second waits for the first");
  const first = w.answer;
  w.answer = null;
  first();
  await till(() => w.page === 4 && w.answer);
  assert.equal(w.see(), 5, "the first is in, the second still drawn over it");
  w.answer();
  await till(() => w.page === 5);
  assert.deepEqual([w.n, w.see(), w.sent.map((x) => x.taps)], [5, 5, [[4], [5]]]);
});

test("back where it was: nothing to say, nothing to undo", async () => {
  const w = world();
  w.tap(4);
  await till(() => w.page === 4);
  w.tap(3);
  w.saver.shut();
  await till(() => w.page === 3);
  assert.equal(w.n, 3);
  assert.deepEqual(w.said, []);
});

test("shut with nothing tapped says nothing", async () => {
  const w = world();
  w.saver.shut();
  await wait(5);
  assert.deepEqual([w.sent, w.said], [[], []]);
});

test("it can't be saved: it goes back, and the open sheet says why; the next tap tries again", async () => {
  const w = world();
  w.no = "No connection";
  w.tap(4);
  await till(() => w.saver.now().failed);
  assert.deepEqual([w.see(), w.saver.now().failed, w.said], [3, "No connection", []]);
  w.no = null;
  w.tap(5);
  assert.equal(w.saver.now().failed, null);
  w.saver.shut();
  await till(() => w.said.length);
  assert.deepEqual([w.n, w.see(), w.said], [5, 5, ["saved b2"]]);
});

test("it can't be saved and the sheet's gone: it's said out loud, once", async () => {
  const w = world();
  w.no = "It’s over";
  w.tap(4);
  w.saver.shut();
  await till(() => w.said.length);
  assert.deepEqual([w.see(), w.said], [3, ["wrong: It’s over"]]);
});

test("some of a sheet's in and the rest isn't: what's in is kept and can be undone", async () => {
  const w = world();
  w.tap(4);
  await till(() => w.page === 4);
  w.no = "No connection";
  w.tap(5);
  w.saver.shut();
  await till(() => w.said.length === 2);
  assert.deepEqual([w.n, w.see()], [4, 4]);
  assert.deepEqual(w.said.sort(), ["saved b1", "wrong: No connection"]);
});

test("the phone leaves the page: what's left goes at once, and outlives it", async () => {
  const w = world();
  w.tap(4);
  w.saver.leave();
  assert.deepEqual(w.sent, [{ taps: [4], batch: "b1", last: true }]);
});
