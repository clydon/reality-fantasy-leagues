// Who each of you said deserved an award, and where two ballots part (src/lib/game/awards/deserved.js). Everybody here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { deservedOf, couchAwards, beside } = require('../src/lib/game/awards/deserved.js');

const said = [{ id: 'ann', key: 'hill' }, { id: 'bo', key: 'moons' }, { id: 'cy', key: 'moons' }];

test("not a word of it, not even how many, till you've been told who won", () => assert.equal(deservedOf(said, 'ann', false, ['hill']), null));

test("how many have said, and not who or whom, till you've said yourself", () => {
  const d = deservedOf(said, 'dee', true, ['hill']);
  assert.deepEqual(d, { mine: null, said: 3, on: null, gave: [], same: null });
  assert.ok(!/ann|bo|cy|moons/.test(JSON.stringify(d)));
});

test('once you have: everybody, whom the most of you said, and whether they got it', () => {
  assert.deepEqual(deservedOf(said, 'ann', true, ['hill']), { mine: 'hill', said: 3, on: { hill: ['ann'], moons: ['bo', 'cy'] }, gave: ['moons'], same: false });
  assert.equal(deservedOf(said, 'ann', true, ['hill', 'moons']).same, true);
  assert.deepEqual(deservedOf(said.slice(0, 2), 'ann', true, ['hill']).gave, ['hill', 'moons']);
  assert.equal(deservedOf(said, 'ann', true).same, null);
});

test("the couch's own awards: the first one first, then where you'd have chosen differently, then the ones they got right", () => {
  const a = (key, won, list, me = 'ann') => ({ key, won, deserved: deservedOf(list, me, true, won || []) });
  const two = (x) => [{ id: 'ann', key: x }, { id: 'bo', key: x }];
  const own = couchAwards([a('picture', ['x'], two('x')), a('actor', ['x'], two('x')), a('song', ['x'], two('y')), a('score', ['x'], [{ id: 'ann', key: 'y' }]), a('editing', null, two('y')), a('sound', ['x'], two('y'), 'dee')]);
  assert.deepEqual(own.map((x) => [x.award, x.gave[0], x.same]), [['picture', 'x', true], ['song', 'y', false], ['actor', 'x', true]]);
  assert.deepEqual(couchAwards([a('score', ['x'], [{ id: 'ann', key: 'y' }])], true).map((x) => x.award), ['score']);
});

test("side by side: a friend's pick is hidden where you haven't made yours, till picks close", () => {
  const [you, bo] = [{ a: 'x', b: 'x', c: 'x' }, { a: 'x', b: 'y', d: 'y' }];
  const keys = ['a', 'b', 'c', 'd', 'e'];
  const open = beside(keys, you, bo, () => false);
  assert.deepEqual(open.map((x) => x.is), ['same', 'split', 'you', 'hidden', 'none']);
  assert.equal(open[3].theirs, null);
  assert.deepEqual(beside(keys, you, bo, () => true)[3], { award: 'd', is: 'them', yours: null, theirs: 'y' });
});
