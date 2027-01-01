// Who won, from everybody who says so (src/lib/game/awards/winners.js; docs/PLAN-award-shows.md, section 4). Made-up pages and people. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { readPage } = require('../src/lib/game/awards/page.js');
const { merge, askable } = require('../src/lib/game/awards/lists.js');
const { onPage, heard, unsaid, decide, givenAt, reached, LATE_MS, STEADY_MS } = require('../src/lib/game/awards/winners.js');

const page = (name) => readPage(fs.readFileSync(path.join(__dirname, 'fixtures', 'award-pages', `${name}.txt`), 'utf8'));
const held = askable(merge([], page('before').awards, { source: 'page' }).list);
const MIN = 60_000;
/** Everybody's word in turn: [source, keys, at, couch?] */
const all = (...said) => said.reduce((v, [source, keys, at, couch = null]) => heard(v, { source, keys, at, couch }), []);
const say = (voices, couch = null) => {
  const d = decide(voices, { couch });
  return d && [d.winners.join('+'), d.how];
};

test("a page's winners by our own keys, a tie with both", () => {
  assert.deepEqual(onPage(held, page('before')), { read: 4, winners: {} });
  assert.deepEqual(onPage(held, page('after')), { read: 4, winners: { 'best-picture': ['paper-moons'], 'best-director': ['ada-quill'], 'best-actress': ['edie-frost', 'zoe-hale'] } });
});

test('a page that lost half its awards, or names somebody who is not up for it, says nothing', () => {
  assert.equal(onPage(held, { awards: page('after').awards.slice(0, 2) }), null);
  const odd = page('after');
  odd.awards[0].nominees[0].name = 'My Own Film';
  assert.equal(onPage(held, odd).winners['best-picture'], undefined);
});

test("one page counts once it's said it a minute, and settles with a second", () => {
  const once = all(['page', ['a'], 0]);
  assert.equal(say(once), null, 'an edit put right within a minute is never told');
  const twice = heard(once, { source: 'page', keys: ['a'], at: MIN });
  assert.deepEqual(say(twice), ['a', 'standing']);
  assert.deepEqual(say(heard(twice, { source: 'bot', keys: ['a'], at: 2 * MIN })), ['a', 'final']);
  assert.ok(STEADY_MS < MIN);
});

test('your own couch counts for you at once, for nobody else, and can be taken back', () => {
  const v = all(['couch', ['b'], 0, 'c1']);
  assert.deepEqual(say(v, 'c1'), ['b', 'standing']);
  assert.equal(say(v, 'c2'), null);
  assert.equal(say(v), null);
  assert.equal(say(unsaid(v, { source: 'couch', couch: 'c1' }), 'c1'), null);
  assert.deepEqual(say(all(['couch', ['b'], 0, 'c1'], ['couch', ['b'], 1, 'c2'])), ['b', 'final'], 'two couches that agree are two');
});

test('a page with the wrong name for ten minutes: the couch that tapped keeps theirs, and the page put right settles it', () => {
  let v = all(['couch', ['a'], 0, 'c1'], ['page', ['wrong'], MIN], ['page', ['wrong'], 2 * MIN]);
  assert.deepEqual(say(v, 'c1'), ['wrong', 'standing'], 'the newer counts till two agree');
  assert.deepEqual(decide(v, { couch: 'c1' }).against.map((x) => x.keys), [['a']]);
  v = heard(v, { source: 'page', keys: ['a'], at: 11 * MIN });
  assert.deepEqual(say(v, 'c1'), ['a', 'standing']);
  v = heard(v, { source: 'page', keys: ['a'], at: 12 * MIN });
  assert.deepEqual(say(v, 'c1'), ['a', 'final']);
});

test('a page and a couch both wrong, then both put right by two others: the pair made up last stands', () => {
  const v = all(['couch', ['x'], 0, 'c1'], ['page', ['x'], MIN], ['page', ['x'], 2 * MIN], ['bot', ['a'], 5 * MIN], ['couch', ['a'], 6 * MIN, 'c2']);
  assert.deepEqual(say(v), ['a', 'final']);
});

test('a tie is two together, and a person at the desk has the last word', () => {
  const v = all(['bot', ['a', 'b'], 0], ['couch', ['b', 'a'], 1, 'c1']);
  assert.deepEqual(say(v), ['a+b', 'final']);
  assert.deepEqual(say(heard(v, { source: 'desk', keys: ['c'], at: 9 })), ['c', 'final']);
  assert.equal(say([]), null);
});

test("when it was read out: the first to say what stands, and never somebody who had it wrong", () => {
  const v = all(['page', ['a'], 10 * MIN], ['couch', ['b'], 2 * MIN, 'one'], ['couch', ['a'], 9 * MIN, 'two'], ['bot', ['a'], 600 * MIN]);
  assert.equal(givenAt(v, ['a']), 9 * MIN);
  assert.ok(!reached(9 * MIN, 9 * MIN) && reached(9 * MIN, 9 * MIN + LATE_MS));
});
