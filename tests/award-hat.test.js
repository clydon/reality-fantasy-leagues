// Out of a hat on an award night (src/lib/game/awards/hat.js; docs/PLAN-award-shows.md, section 6): what there is to deal, the deal, somebody late, and the points. Every film and person here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { hopes, handOf, dealOut, dealLate, handsFor } = require('../src/lib/game/awards/hat.js');
const { worksOf, sheetOf } = require('../src/lib/game/awards/works.js');
const { levelBy, wayOf, withLeft } = require('../src/lib/game/awards/ballot.js');
const Spec = require('../src/lib/game/game-spec/index.js');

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

const ASK = { id: 'see', ask: 'Who wins each award?', answer: 'see', points: 1, settle: { by: 'see' }, asked: 'each', closes: 'start', awards: true, films: 'hat' };
const HAT = wayOf(ASK);
test('whoever has none is given theirs: everybody at once, then whoever comes, and nobody else\u2019s changes', () => {
  const works = worksOf(night());
  const first = handsFor(works, people(4), {}, 'g');
  assert.deepEqual(first, dealOut(works, people(4), 'g'));
  const more = handsFor(works, people(6), first, 'g');
  assert.deepEqual(Object.keys(more), ['p4', 'p5']);
  assert.ok(Object.values(more).every((h) => h.length === first.p0.length));
  assert.deepEqual(handsFor(works, people(6), { ...first, ...more }, 'g'), {});
  // More of you than it deals at once: everybody has theirs all the same.
  assert.equal(Object.keys(handsFor(works, people(33), {}, 'g')).length, 33);
});

test('a point for every award your films win, a long shot the same as a favorite, and one where two of yours are up or two tie', () => {
  const awards = night();
  const works = worksOf(awards);
  const key = (a, j) => awards[a].nominees[j].key;
  const won = { 'award-0': [key(0, 0)], 'award-1': [key(1, 4)], 'award-3': [key(3, 0), key(3, 1)] };
  const sheet = sheetOf(awards, won, { 'award-0': 1000, 'award-1': 2000, 'award-3': 3000 }, HAT);
  const whose = (a, j) => works.find((w) => w.in.some((x) => x.award === `award-${a}` && x.nominee === key(a, j))).key;
  const facts = { see: new Map([[1, sheet]]), episodes: new Map() };
  const points = (answer) => Spec.pointsFor(ASK, Spec.verdictOf(ASK, 1, facts), [{ playerId: 'p0', answer }], facts).get('p0') ?? 0;
  const both = [whose(3, 0), whose(3, 1)];
  assert.equal(points({ films: both }), whose(0, 0) === whose(3, 0) ? 2 : 1);
  assert.equal(points({ films: [whose(1, 4)] }), 1);
  assert.equal(points({ films: [] }), 0);
  assert.equal(points(null), 0);
  // Given theirs after the first two were read out: those weren't theirs.
  assert.equal(points({ films: works.map((w) => w.key) }), 3);
  assert.equal(points({ films: works.map((w) => w.key), from: 2500 }), 1);
});

test('two of yours up for one award: the one that won it, and till that\u2019s known the likelier', () => {
  const awards = night().slice(0, 1);
  const works = worksOf(awards), [a, b] = [0, 2].map((j) => works.find((w) => w.in[0].nominee === awards[0].nominees[j].key).key);
  const has = (won) => withLeft(sheetOf(awards, won, {}, HAT), { films: [b, a] }, 'p0').had['award-0'];
  assert.equal(has({}), awards[0].nominees[0].key);
  assert.equal(has({ 'award-0': [awards[0].nominees[2].key] }), awards[0].nominees[2].key);
  assert.equal(has({ 'award-0': [awards[0].nominees[4].key] }), awards[0].nominees[0].key);
  // (None of theirs is up for it: nobody, and nothing's guessed for them.)
  const none = withLeft(sheetOf(awards, {}, {}, HAT), { films: ['another'] }, 'p0');
  assert.deepEqual(none, { playing: true, picked: {}, left: {}, had: {} });
});

test("level: the last award that told them apart, by the ballot's own rule", () => {
  const awards = night().slice(0, 2);
  const won = { 'award-0': [awards[0].nominees[0].key], 'award-1': [awards[1].nominees[0].key] };
  const level = levelBy(sheetOf(awards, won, { 'award-0': 2000, 'award-1': 1000 }, HAT));
  assert.equal(level.on[0], 'Award 0');
  assert.deepEqual(level.key({ 'award-0': won['award-0'][0] }), [1, 0]);
  assert.deepEqual(level.key({ 'award-1': won['award-1'][0] }), [0, 1]);
});

test('a game played with films: nothing else about a ballot goes with it, and only where there are films and how likely each is has been said', () => {
  const of = (more = {}, ctx = {}) => Spec.specProblems({ spec: 1, span: { from: 1, to: 1 }, get: { by: 'none' }, ask: [{ ...ASK, ...more }], score: { by: 'answers' }, rank: { by: 'total' } }, { awards: true, chances: true, works: true, ...ctx }).map((p) => p.problem).join();
  assert.equal(of(), '');
  assert.match(of({ films: 'lucky' }), /films is hat/);
  assert.match(of({ longShots: true }), /Nobody picks/);
  assert.match(of({ awards: undefined }), /Only an award show/);
  assert.match(of({}, { works: false }), /isn't films/);
  assert.match(of({}, { chances: false }), /how likely/);
});
