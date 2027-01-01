// Out of a hat on an award night (src/lib/game/awards/hat.js; docs/PLAN-award-shows.md, section 6): what there is to deal, the deal, somebody late, and the points. Every film and person here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { worksOf, hopes, handOf, dealOut, dealLate, hatOf, picksOf, hatPoints } = require('../src/lib/game/awards/hat.js');
const { levelBy } = require('../src/lib/game/awards/ballot.js');

const nom = (name, likely, more = {}) => ({ key: `${name}-${more.for || more.who || ''}`.toLowerCase().replace(/[^a-z]+/g, '-'), name, for: '', who: '', likely, state: 'in', ...more });
const CHANCES = [55, 20, 10, 8, 7];
/** A made-up night: 20 awards, 8 of them big, over 40 films. One film's up for most of it and usually the favorite; two more are close behind. */
function night(o = {}) {
  const film = (i) => `Film ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? 'x' : ''}`;
  return Array.from({ length: 20 }, (_, a) => ({
    key: `award-${a}`, name: `Award ${a}`, kind: a % 4 === 1 ? 'person' : 'film', big: a < 8, state: 'in',
    nominees: CHANCES.map((c, j) => {
      const f = film(j === 0 ? (a % 3 === 2 ? 1 : 0) : j === 1 ? 2 + (a % 3) : (5 + a * 3 + j) % 40);
      return a % 4 === 1 ? nom(`Person ${a}${j}`, o.none ? null : c, { for: f }) : nom(f, o.none ? null : c);
    }),
  }));
}
const people = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

test('a film is dealt once, with every award it and the people in it are up for', () => {
  const works = worksOf([
    { key: 'picture', kind: 'film', big: true, nominees: [nom('Salt: The Movie', 60), nom('Hollow Hill', 40)] },
    { key: 'actress', kind: 'person', big: false, nominees: [nom('Edie Frost', 50, { for: 'Salt' }), nom('Flo Garnet', 50, { for: 'Low Tide' }), nom('Una Vane', 90, { for: 'Gone Out', state: 'out' })] },
    { key: 'song', kind: 'song', big: false, nominees: [nom('Salt Song', 50, { for: 'Salt' }), nom('Tide Song', 50, { for: 'Low Tide' })] },
  ]);
  assert.deepEqual(works.map((w) => [w.name, w.in.map((x) => x.award).join(), w.big]), [['Salt: The Movie', 'picture,actress,song', true], ['Low Tide', 'actress,song', false], ['Hollow Hill', 'picture', true]]);
});

test("at a music night it's artists: two on one song are each of them, where either's up by themselves", () => {
  const works = worksOf([
    { key: 'record', kind: 'song', nominees: [nom('One', null, { who: 'Kit Vale & Jo Marsh' }), nom('Two', null, { who: 'Ren, the Painter' }), nom('Three', null, { who: 'Ash & Oak' })] },
    { key: 'album', kind: 'album', nominees: [nom('Four', null, { who: 'Kit Vale' }), nom('Five', null, { who: 'Dot Lane' })] },
    { key: 'new', kind: 'person', nominees: [nom('Dot Lane', null), nom('Jo Marsh', null)] },
  ]);
  const of = (n) => works.find((w) => w.name === n)?.in.map((x) => x.award).sort().join();
  assert.equal(of('Kit Vale'), 'album,record');
  assert.equal(of('Jo Marsh'), 'new,record');
  assert.equal(of('Dot Lane'), 'album,new');
  assert.equal(of('Ren, the Painter'), 'record');
  assert.equal(of('Ash & Oak'), 'record');
});

test('which awards are big: as the list says, or the best known, or the first', () => {
  const awards = night();
  const bigs = (l, known) => new Set(worksOf(l, known).filter((w) => w.big).flatMap((w) => w.in.map((x) => x.award)));
  const plainly = awards.map((a) => ({ ...a, big: null, nominees: a.nominees.map((n, j) => ({ ...n, for: '', name: `Only ${a.key} ${j}` })) }));
  assert.deepEqual([...bigs(plainly)].sort(), awards.slice(0, 8).map((a) => a.key).sort());
  assert.ok(bigs(plainly, new Map([['award-15', 4]])).has('award-15'));
});

for (const none of [false, true])
  test(`from 2 people to 30${none ? ', with nobody saying how likely anybody is' : ''}: the same number each, none twice, and every film of a big award is somebody's`, () => {
    const works = worksOf(night({ none }));
    for (let n = 2; n <= 30; n++) {
      const hands = Object.values(dealOut(works, people(n), `game-${n}`));
      assert.equal(hands.length, n);
      assert.ok(hands.every((h) => h.length === handOf(works, n) && new Set(h).size === h.length), `${n}`);
      const held = new Set(hands.flat());
      assert.deepEqual(works.filter((w) => w.big && !held.has(w.key)).map((w) => w.name), [], `${n} people`);
    }
  });

test("nobody's left with only long shots: everybody's likelier than not to win something, and far likelier", () => {
  const works = worksOf(night());
  const by = new Map(works.map((w) => [w.key, w]));
  for (const n of [2, 3, 6, 12, 30]) for (const h of Object.values(dealOut(works, people(n), `long-${n}`))) assert.ok(hopes(h.map((k) => by.get(k))).none < 0.25, `${n}: ${h}`);
});

test("one film that's half the night isn't one person's for having the luck of it, once there's a room of you", () => {
  const works = worksOf(night());
  const holds = (n) => Object.values(dealOut(works, people(n), 'top')).filter((h) => h.includes(works[0].key)).length;
  assert.equal(holds(2), 1);
  assert.ok(holds(12) >= 4, String(holds(12)));
});

test('no two of you are dealt the same films', () => {
  const works = worksOf(night());
  for (const n of [2, 6, 12, 30]) assert.equal(new Set(Object.values(dealOut(works, people(n), `two-${n}`)).map((h) => [...h].sort().join())).size, n, `${n}`);
});

test('the same game deals the same hands, and another game deals others', () => {
  const works = worksOf(night());
  assert.deepEqual(dealOut(works, people(6), 'a'), dealOut(works, people(6), 'a'));
  assert.notDeepEqual(dealOut(works, people(6), 'a'), dealOut(works, people(6), 'b'));
  assert.throws(() => dealOut(works, people(1), 'a'), /2 to 30/);
  assert.throws(() => dealOut(works, people(31), 'a'), /2 to 30/);
  assert.throws(() => dealOut([], people(3), 'a'), /nothing in the hat/);
});

test("somebody who's late gets a hand of their own, about as good, with whatever nobody holds first", () => {
  const works = worksOf(night());
  const by = new Map(works.map((w) => [w.key, w]));
  const hands = dealOut(works, people(4), 'late');
  delete hands.p1;
  const held = new Set(Object.values(hands).flat());
  const loose = works.filter((w) => w.big && !held.has(w.key)).map((w) => w.key);
  const late = dealLate(works, hands, 'late:p9');
  assert.equal(late.length, hands.p0.length);
  assert.equal(new Set(late).size, late.length);
  assert.ok(loose.length > 0 && loose.slice(0, late.length).every((k) => late.includes(k)));
  const of = (h) => hopes(h.map((k) => by.get(k))).mean;
  const many = dealOut(works, people(12), 'late');
  const hand = dealLate(works, many, 'late:p13');
  const mean = Object.values(many).reduce((t, h) => t + of(h), 0) / 12;
  assert.ok(Math.abs(of(hand) - mean) < mean * 0.15, `${of(hand)} beside ${mean}`);
  assert.ok(Object.values(many).every((h) => [...h].sort().join() !== [...hand].sort().join()));
});

test('a point for every award your films win, a long shot the same as a favorite, and one where two of yours are up or two tie', () => {
  const awards = night();
  const works = worksOf(awards);
  const key = (a, j) => awards[a].nominees[j].key;
  const ballot = hatOf(awards, { 'award-0': [key(0, 0)], 'award-1': [key(1, 4)], 'award-3': [key(3, 0), key(3, 1)] }, { 'award-0': 1000, 'award-1': 2000, 'award-3': 3000 });
  const whose = (a, j) => works.find((w) => w.in.some((x) => x.award === `award-${a}` && x.nominee === key(a, j))).key;
  const both = picksOf(works, [whose(3, 0), whose(3, 1)], ballot);
  assert.equal(both['award-3'].length, 2);
  assert.equal(hatPoints(ballot, both), whose(0, 0) === whose(3, 0) ? 2 : 1);
  assert.equal(hatPoints(ballot, picksOf(works, [whose(1, 4)], ballot)), 1);
  assert.equal(hatPoints(ballot, picksOf(works, [], ballot)), 0);
  // Dealt in after the first two: those weren't theirs.
  assert.deepEqual(['award-0', 'award-1', 'award-3'].map((k) => k in picksOf(works, works.map((w) => w.key), ballot, 2500)), [false, false, true]);
});

test("level: the last award that told them apart, by the ballot's own rule", () => {
  const awards = night().slice(0, 2);
  const won = { 'award-0': [awards[0].nominees[0].key], 'award-1': [awards[1].nominees[0].key] };
  const level = levelBy(hatOf(awards, won, { 'award-0': 2000, 'award-1': 1000 }));
  assert.equal(level.on[0], 'Award 0');
  assert.deepEqual(level.key({ 'award-0': ['nobody', won['award-0'][0]] }), [1, 0]);
  assert.deepEqual(level.key({ 'award-1': [won['award-1'][0]] }), [0, 1]);
});
