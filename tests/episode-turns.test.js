// A swipe from one episode to the next on a show's Episodes tab (docs/PLAN-episodes-tab.md, "The swipe"): what a thumb means and where a long
// page stands as it comes in (src/new/ui/page-turn.ts), and which episodes are drawn and asked for beside the one that's open, and when
// (the same; src/new/show/record/beside.tsx does it). No browser: scripts/dev-test/check-episodes-tab.js does it with a finger. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const T = jiti("../src/new/ui/page-turn.ts");

test("a thumb is going across only when it's clearly not going down, and says nothing until it has moved", () => {
  assert.equal(T.wayOf(4, 3), null);
  assert.equal(T.wayOf(20, 5), "across");
  assert.equal(T.wayOf(-20, 15), "across");
  assert.equal(T.wayOf(12, 14), "down");
  assert.equal(T.wayOf(3, -30), "down");
});

test("letting go: past half way, or on its way there; one pulled back at the last moment stays", () => {
  const W = 390;
  assert.equal(T.turns(-210, 0, W), 1);
  assert.equal(T.turns(210, 0, W), -1);
  assert.equal(T.turns(-150, 0, W), 0, "half a swipe, held");
  assert.equal(T.turns(-60, -0.8, W), 1, "a flick");
  assert.equal(T.turns(50, 0.45, W), -1, "a light one");
  assert.equal(T.turns(60, 0.8, W), -1);
  assert.equal(T.turns(-220, 0.6, W), 0, "far, but going back");
  assert.equal(T.turns(-6, -2, W), 0, "a tap that slipped");
});

test("the ends give, less and less, never a sixth of the page", () => {
  assert.ok(T.give(40, 390) > 8 && T.give(40, 390) < 40);
  assert.ok(T.give(-900, 390) > -0.16 * 390 && T.give(-900, 390) < -50);
});

const page = { over: 242, overNew: 242, title: 130, left: null, tall: 2500, foot: 96, view: 844 };
test("a page comes in where it will stand: with the header still, the title kept in view", () => {
  assert.deepEqual(T.comingIn({ ...page, at: 0 }), { header: "stays", land: 0, down: 0 });
  assert.deepEqual(T.comingIn({ ...page, at: 100 }), { header: "stays", land: 100, down: 0 }, "the title's in view: nothing goes up or down");
  assert.deepEqual(T.comingIn({ ...page, at: 220 }), { header: "stays", land: 130, down: 0 }, "it had begun to go: it comes back");
  assert.equal(T.comingIn({ ...page, at: 100, tall: 300 }).land, 0, "a page too short to be scrolled that far");
});
test("from far down, the header comes in with it, at its top", () => {
  const c = T.comingIn({ ...page, at: 1500, overNew: 274 });
  assert.deepEqual(c, { header: "comes", land: 0, down: 1532 });
  // On screen: what's over the pages now, less how far it's scrolled, and how much further down it stands, is the new header's foot.
  assert.equal(242 - 1500 + c.down, 274);
});
test("one just read is found where it was left, the header gone from over it", () => {
  const c = T.comingIn({ ...page, at: 0, left: 900 });
  assert.deepEqual(c, { header: "leaves", land: 900, down: -900 });
  assert.deepEqual(T.comingIn({ ...page, at: 1500, left: 5000 }).land, 242 + 2500 + 96 - 844, "no further than it goes");
  assert.equal(T.comingIn({ ...page, at: 1500, left: 60 }).header, "comes", "left near its top is its top");
});

/** Turned to by you. */
const go = (b, n) => T.movedTo({ ...b, to: n }, n);
/** Everything `ready`, drawn a piece at a time until there's nothing left to: what was drawn, in order ("6" its first screen, "6+" all of it). */
const drawAll = (b, first, ready = () => true) => {
  const said = [];
  for (let up; (up = T.nextUp(b, first, ready)); b = T.drawnIn(b, up.k, up.whole)) said.push(`${up.k}${up.whole ? "+" : ""}`);
  return { b, said: said.join(" ") };
};
test("beside the one that's open: the one before your last first, each its first screen and then the rest, never more than three", () => {
  const { b, said } = drawAll(T.opened(8), -1, (k) => k >= 1 && k <= 9);
  assert.equal(said, "7 7+ 9 9+");
  const on = go(b, 7);
  assert.deepEqual([on.drawn, on.way, on.whole.sort()], [[8], -1, [7, 8]], "the one you came from stays, the far one goes");
  assert.equal(drawAll(on, -1, (k) => k >= 1 && k <= 9).said, "6 6+");
  assert.equal(T.movedTo(b, 9).way, 0, "how far you've got moved it, not you");
});
test("one not ready is waited for; one a thumb is after comes first; one that landed on its first screen gets the rest first", () => {
  assert.equal(drawAll(T.opened(8), -1, (k) => k === 9).said, "9 9+");
  assert.deepEqual(T.nextUp({ ...T.opened(5), want: 6 }, -1, () => true), { k: 6, whole: false });
  const thin = go(T.drawnIn(T.opened(8), 7, false), 7);
  assert.deepEqual(T.nextUp(thin, -1, () => true), { k: 7, whole: true });
  const off = T.undrawn(T.drawnIn(T.opened(8), 7, false), 7, false);
  assert.deepEqual(T.nextUp(off, -1, () => true), { k: 7, whole: false }, "called off by a finger, it's still to do");
  assert.deepEqual(T.undrawn(T.drawnIn(T.drawnIn(T.opened(8), 7, false), 7, true), 7, true), T.drawnIn(T.opened(8), 7, false), "and its first screen stays");
});
test("while the page slides, only the first screen of the one after; a jump draws the page whole", () => {
  const b = T.heading(drawAll(T.opened(8), -1).b, 7);
  assert.deepEqual([b.drawn, T.nextUp(b, -1, () => true)], [[7], { k: 6, whole: false }]);
  const on = T.movedTo(T.drawnIn(b, 6, false), 7);
  assert.deepEqual(on.drawn.sort(), [6, 8]);
  const far = go(b, 2);
  assert.deepEqual([far.drawn, far.whole, far.way], [[], [2], 0]);
});

test("what's asked for: one on opening, then two together whenever fewer than two are in hand, that way only", () => {
  const has = new Set([8]);
  const calls = [];
  const ask = (b) => {
    const ks = T.toAsk(b, -1, (k) => k >= 1 && k <= 8 && !has.has(k));
    if (ks.length) calls.push(ks.join("+"));
    ks.forEach((k) => has.add(k));
  };
  let b = T.opened(8);
  ask(b);
  ask(b);
  assert.deepEqual(calls, ["7"], "nobody who only looks is asked for more");
  for (const n of [7, 6, 5, 4, 3]) ask((b = go(b, n)));
  assert.deepEqual(calls, ["7", "6+5", "4+3", "2+1"]);
  for (const n of [4, 5]) ask((b = go(b, n)));
  assert.equal(calls.length, 4, "and back over them, nothing");
});
