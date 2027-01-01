// "Pick the winners" (src/lib/game/awards/ballot.js; docs/PLAN-award-shows.md, section 6): what a pick's worth, who's the favorite, and who's ahead when two are level; and the same picks graded by the
// app's own grader. Everybody here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { worths, ballotOf, apart } = require('../src/lib/game/awards/ballot.js');
const Spec = require('../src/lib/game/game-spec/index.js');
const Bots = require('../src/lib/game/bot-logic.js');
const S = require('../src/lib/game/state-logic.js');

const up = (...likely) => likely.map((l, i) => ({ key: 'abcdefgh'[i], name: `Name ${i}`, likely: l, state: 'in' }));
const points = (...likely) => Object.values(worths(up(...likely)).worth);

test('a long shot is worth more: one over the chance, from 1 to 10', () => {
  assert.deepEqual(points(60, 25, 10, 5), [2, 4, 10, 10]);
  assert.deepEqual(points(95, 4, 1), [1, 10, 10]);
  assert.deepEqual(points(20, 20, 20, 20, 20), [5, 5, 5, 5, 5]);
});

test('chances that come to more or less than 100 are held to it', () => {
  assert.deepEqual(points(120, 50, 20, 10), points(60, 25, 10, 5));
  assert.deepEqual(points(30, 12.5, 5, 2.5), points(60, 25, 10, 5));
});

test("one nobody gave a chance shares what's left, and with nothing left it's a long shot", () => {
  assert.deepEqual(points(50, 30, null, null), [2, 3, 10, 10]);
  assert.deepEqual(points(50, null), [2, 2]);
  assert.deepEqual(points(70, 30, null), [1, 3, 10]);
});

test('no chances at all: a point each, and no favorite', () => {
  assert.deepEqual(worths(up(null, null, null)), { worth: { a: 1, b: 1, c: 1 }, favorite: null });
  assert.deepEqual(worths([]), { worth: {}, favorite: null });
});

test('the favorite is the likeliest, where anybody is at 40 or more, and never two', () => {
  const favorite = (...l) => worths(up(...l)).favorite;
  assert.equal(favorite(20, 40, 25, 15), 'b');
  assert.equal(favorite(39, 31, 30), null);
  assert.equal(favorite(50, 50), null);
});

test("an award's a question: only who's in, and what won only where it's said", () => {
  const award = { key: 'best-picture', name: 'Best Picture', nominees: [...up(60, 40), { key: 'x', name: 'Out', likely: 50, state: 'out' }] };
  const [q] = ballotOf([award]);
  assert.deepEqual(q.options.map((o) => o.key), ['a', 'b']);
  assert.deepEqual([q.right, q.worth, q.favorite], [null, { a: 2, b: 3 }, 'a']);
  assert.deepEqual(ballotOf([award], { 'best-picture': ['b'] })[0].right, ['b']);
});

const NIGHT = [{ id: 'score', right: ['a'] }, { id: 'actress', right: ['b'] }, { id: 'picture', right: ['c'] }];
const from = (picks) => (id, award) => picks[id][award];

test('level: the last award that told them apart settles it, and says which', () => {
  const picks = { ann: { score: 'a', actress: 'x', picture: 'c' }, bo: { score: 'x', actress: 'b', picture: 'c' } };
  assert.deepEqual(apart(['ann', 'bo'], NIGHT, from(picks)), [{ ids: ['bo'], by: 'actress' }, { ids: ['ann'], by: null }]);
});

test('the same picks all the way share it, and both wrong in two ways tells nobody apart', () => {
  const picks = { ann: { score: 'a', picture: 'x' }, bo: { score: 'a', picture: 'y' }, cy: { score: 'x' } };
  assert.deepEqual(apart(['ann', 'bo', 'cy'], NIGHT, from(picks)), [{ ids: ['ann', 'bo'], by: 'score' }, { ids: ['cy'], by: null }]);
  assert.deepEqual(apart(['ann'], NIGHT, from(picks)), [{ ids: ['ann'], by: null }]);
});

test('three level: each pair told apart by its own award', () => {
  const picks = { ann: { picture: 'c' }, bo: { actress: 'b' }, cy: { score: 'a' } };
  assert.deepEqual(apart(['cy', 'bo', 'ann'], NIGHT, from(picks)), [{ ids: ['ann'], by: 'picture' }, { ids: ['bo'], by: 'actress' }, { ids: ['cy'], by: null }]);
});

const ASK = { id: 'see', ask: 'Pick the winners', answer: 'see', settle: { by: 'see' }, asked: 'each', closes: 'start', points: 1, awards: true };
const GAME = (ask = ASK) => ({ spec: 1, span: { from: 1, to: 1 }, get: { by: 'none' }, score: { by: 'answers' }, rank: { by: 'total' }, ask: [ask] });
const facts = (see) => ({ from: 1, to: 1, over: false, episodes: new Map(), names: new Map(), groupNames: new Map(), see: new Map([[1, see]]) });

test('graded by the app: each right pick at its own worth, two winners both right, one left out a zero, one not told yet for nobody', () => {
  const awards = [{ key: 'picture', name: 'Picture', nominees: up(60, 25, 15) }, { key: 'song', name: 'Song', nominees: up(50, 30, 20) }, { key: 'score', name: 'Score', nominees: up(90, 10) }];
  const see = ballotOf(awards, { picture: ['b'], song: ['a', 'c'] });
  const v = Spec.verdictOf(ASK, 1, facts(see));
  const said = (playerId, answer) => ({ playerId, answer });
  const got = Spec.pointsFor(ASK, v, [said('ann', { picture: 'b', song: 'a', score: 'b' }), said('bo', { picture: 'a', song: 'c' }), said('cy', { score: 'a' })], facts(see));
  assert.deepEqual([...got], [['ann', 6], ['bo', 5]]);
});

test("a ballot's a game we can play, closing as the show starts, and it's said as what it is", () => {
  assert.deepEqual(Spec.specProblems(GAME()), []);
  for (const bad of [{ closes: 'finale' }, { book: true }, { awards: 'yes' }]) assert.ok(Spec.specProblems(GAME({ ...ASK, ...bad })).length, JSON.stringify(bad));
  const d = Spec.describeSpec(GAME(), { show: 'The Lantern Awards' });
  assert.match(d.sentence, /picks who wins each award.* Long shots are worth more\.$/);
  assert.ok(!/five|happens/i.test(d.sentence + d.rules.join(' ')), d.rules.join(' | '));
  assert.equal(d.rules.length, d.ruleAt.length);
});

test('a bot fills in the whole ballot, on a show with no cast, by how likely each one is and never by who won', () => {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  S.updateSettings(s, 'showId', 'lantern-awards');
  S.updateSettings(s, 'wikiSeason', 12);
  s.players = [{ id: 'ann', name: 'Ann', color: '#000' }, ...Array.from({ length: 200 }, (_, i) => ({ id: `bot${i}`, name: `Bot ${i}`, color: '#000', automated: true, botLevel: 'solid' }))];
  S.updateSettings(s, 'setupComplete', true);
  assert.deepEqual(S.setGame(s, GAME(), { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } }), []);
  const awards = [{ key: 'picture', name: 'Picture', nominees: up(70, 20, 10) }, { key: 'song', name: 'Song', nominees: up(null, null) }];
  const picks = (won) => {
    const see = ballotOf(awards, won);
    return Bots.answers(s, [], { now: 0, ctx: { facts: facts(see), faces: new Map([['see|1', new Set(see.flatMap((q) => q.options.map((o) => `${q.id}:${o.key}`)))]]) } });
  };
  const out = picks({});
  assert.equal(out.length, 200);
  const on = (award, k) => out.filter((a) => a.answer[award] === k).length;
  // (Worth 1, 5 and 10: the favorite gets ten picks in thirteen.)
  assert.ok(on('picture', 'a') > 125 && on('picture', 'a') < 180 && on('picture', 'b') > on('picture', 'c'), `${on('picture', 'a')} ${on('picture', 'b')} ${on('picture', 'c')}`);
  assert.ok(on('song', 'a') > 60 && on('song', 'b') > 60);
  assert.deepEqual(picks({ picture: ['c'], song: ['b'] }), out, 'who won changes nothing');
});
