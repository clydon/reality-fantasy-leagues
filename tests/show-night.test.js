/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// Tonight's episode on a show's Games tab: when there's a card for it, and its words (src/new/show/us/night.tsx, couch/us/night-card.tsx;
// docs/design-round/show-games-tab-spec.md, piece 5). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { nightNow } = jiti("../src/new/show/us/night.tsx");
const { inWords } = jiti("../src/new/couch/us/night-card.tsx");

// Local times: the card's day is the reader's own.
const at = (h, d = 23) => new Date(2026, 11, d, h, 0).getTime();
const show = (o = {}) => ({
  solo: false, readOnly: null, couch: { id: "c" }, header: { show: { kind: "reality" } }, following: true, plays: true, seenThrough: 5,
  people: [{ userId: "you" }, { userId: "riley" }],
  upNext: { number: 6, airAt: new Date(at(20)).toISOString(), live: false },
  ...o,
});

test("from the morning of its day till it starts, for somebody who's up to it", () => {
  assert.deepEqual(nightNow(show(), at(9)), { n: 6, at: at(20), on: false });
  assert.deepEqual(nightNow(show(), at(19)), { n: 6, at: at(20), on: false });
  assert.equal(nightNow(show(), at(22, 22)), null, "the night before isn't its day");
  assert.equal(nightNow(show(), at(20) + 60000), null, "past its hour and not said to be on: nothing's asked");
  assert.equal(nightNow(show({ seenThrough: 4 }), at(9)), null, "an episode behind: what's next is the one before it");
  assert.deepEqual(nightNow(show({ seenThrough: null, upNext: { number: 1, airAt: new Date(at(20)).toISOString(), live: false } }), at(9)), { n: 1, at: at(20), on: false }, "the first one, before anybody's seen any");
});

test("once it's on, for whoever hasn't seen it", () => {
  const on = { number: 6, airAt: new Date(at(20)).toISOString(), live: true };
  assert.deepEqual(nightNow(show({ upNext: on }), at(20) + 24 * 60000), { n: 6, at: at(20), on: true });
  assert.equal(nightNow(show({ upNext: on, seenThrough: 6 }), at(21)), null);
  assert.equal(nightNow(show({ upNext: on, seenThrough: 4 }), at(21)), null);
});

test("only where there's somebody to watch it with", () => {
  assert.equal(nightNow(show({ people: [{ userId: "you" }] }), at(9)), null, "nobody else on the couch watches it");
  assert.equal(nightNow(show({ people: null }), at(9)), null, "not known yet");
  assert.equal(nightNow(show({ solo: true }), at(9)), null);
  assert.equal(nightNow(show({ couch: null }), at(9)), null);
  assert.equal(nightNow(show({ readOnly: {} }), at(9)), null, "looked at by whoever looks after the site");
  assert.equal(nightNow(show({ header: { show: { kind: "sport" } } }), at(9)), null, "a sport's games have their own");
  assert.equal(nightNow(show({ upNext: null }), at(9)), null);
  assert.equal(nightNow(show({ upNext: { number: 6, airAt: null, live: false } }), at(9)), null, "no hour known");
});

test("who's in, in words", () => {
  const p = (...names) => names.map((name) => ({ id: name, name }));
  assert.equal(inWords([]), "Nobody’s in yet");
  assert.equal(inWords(p("You")), "Just you so far");
  assert.equal(inWords(p("Riley")), "Riley is in");
  assert.equal(inWords(p("You", "Riley")), "You and Riley are in");
  assert.equal(inWords(p("You", "Riley", "Sam")), "Three of you are in");
});
