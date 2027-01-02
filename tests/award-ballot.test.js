// "Pick the winners" (src/lib/game/awards/ballot.js; docs/PLAN-award-shows.md, section 6): what a pick's worth, who's the favorite, and who's ahead when two are level; and the same picks graded by the
// app's own grader. Everybody here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { settleChances, worths, ballotOf, likeliest, drawOf, guessOf, withLeft, wayOf, levelBy, giveUp, waitsOn, GIVE_UP_DAYS, sheetOrder, FIRST } = require('../src/lib/game/awards/ballot.js');
const Spec = require('../src/lib/game/game-spec/index.js');
const Bots = require('../src/lib/game/bot-logic.js');
const S = require('../src/lib/game/state-logic.js');
const path = require('path');
const jiti = require('jiti')(__filename, { alias: { '@': path.join(__dirname, '..', 'src') } });
const { tableOf } = jiti('../src/lib/game/game-view.ts');
const { aheadWords, settledWords } = jiti('../src/lib/game/level-split.ts');

const up = (...likely) => likely.map((l, i) => ({ key: 'abcdefgh'[i], name: `Name ${i}`, likely: l, state: 'in' }));
const LONG = wayOf({ longShots: true });
const points = (...likely) => Object.values(worths(up(...likely)).worth);

test('a long shot is worth more: one over the chance, from 1 to 10', () => {
  assert.deepEqual(points(60, 25, 10, 5), [2, 4, 10, 10]);
  assert.deepEqual(points(95, 4, 1), [1, 10, 10]);
  assert.deepEqual(points(20, 20, 20, 20, 20), [5, 5, 5, 5, 5]);
});

test('chances that come to more or less than 100 are held to it', () => {
  assert.deepEqual(points(120, 50, 20, 10), points(60, 25, 10, 5));
  const less = up(30, 12.5, 5, 2.5);
  settleChances(less);
  assert.deepEqual(Object.values(worths(less).worth), points(60, 25, 10, 5));
});

test("settled once, and then nobody who comes or goes moves anybody else's worth", () => {
  const a = up(65, 18, 12, null, null, null);
  const before = Object.values(worths(a).worth);
  settleChances(a);
  assert.deepEqual(a.map((n) => n.likely), [65, 18, 12, 1.7, 1.7, 1.7]);
  assert.deepEqual(Object.values(worths(a).worth), before);
  assert.deepEqual(Object.values(worths(a.slice(1)).worth), before.slice(1));
  assert.deepEqual(Object.values(worths([...a, { key: 'late', likely: null }]).worth), [...before, 10]);
  const none = up(null, null);
  settleChances(none);
  assert.deepEqual(none.map((n) => n.likely), [null, null]);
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
  const [q] = ballotOf([award], {}, {}, LONG);
  assert.deepEqual(q.options.map((o) => o.key), ['a', 'b']);
  assert.deepEqual([q.right, q.worth, q.favorite], [null, { a: 2, b: 3 }, 'a']);
  assert.deepEqual(((p) => [p.worth, p.favorite, p.fill])(ballotOf([award])[0]), [{ a: 1, b: 1 }, null, null], 'a plain count: a point each, and nobody called the favorite');
  assert.deepEqual(ballotOf([award], { 'best-picture': ['b'] })[0].right, ['b']);
});

const NIGHT = [{ id: 'picture', question: 'Picture', right: ['c'], given: 300 }, { id: 'actress', question: 'Actress', right: ['b'], given: 200 }, { id: 'score', question: 'Score', right: ['a'], given: 100 }];
/** Who's ahead of whom, and on what. */
const ahead = (ballot, x, y) => {
  const by = levelBy(ballot);
  const [a, b] = [by.key(x), by.key(y)];
  const at = a.findIndex((v, i) => v !== b[i]);
  return at < 0 ? 'level' : `${a[at] > b[at] ? 'first' : 'second'} on ${by.on[at]}`;
};

test('level: the last award that told them apart settles it, and says which', () => {
  assert.equal(ahead(NIGHT, { score: 'a', actress: 'x', picture: 'c' }, { score: 'x', actress: 'b', picture: 'c' }), 'second on Actress');
  assert.equal(ahead(NIGHT, { picture: 'c' }, { actress: 'b', score: 'a' }), 'first on Picture');
  assert.equal(ahead(NIGHT, { score: 'a', picture: 'x' }, { score: 'a', picture: 'y' }), 'level', 'both wrong two ways tells nobody apart');
  assert.equal(ahead(NIGHT, { score: 'a' }, null), 'first on Score');
});

test("level, on the table: a place each and why, and the same picks share one", () => {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  s.players = ['ann', 'bo', 'cy'].map((id) => ({ id, name: id, color: '#000' }));
  S.updateSettings(s, 'setupComplete', true);
  S.setGame(s, GAME(), { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } });
  const picks = { ann: { score: 'a' }, bo: { picture: 'c' }, cy: { picture: 'c' } };
  const by = levelBy(NIGHT);
  assert.deepEqual([by.awards.length, by.awards.every((k) => NIGHT.some((q) => q.id === k))], [by.on.length, true], 'and by its key, for a page that says which');
  const right = Object.assign(() => 1, { level: { on: by.on, key: (p) => by.key(picks[p]) } });
  const rows = tableOf(s, 'ann', () => null, right);
  assert.deepEqual(rows.map((r) => [r.playerId, r.rank, r.total]), [['bo', 'T1', 1], ['cy', 'T1', 1], ['ann', '3', 1]]);
  assert.equal(aheadWords(rows[1].split), 'ahead of you on Picture');
  assert.deepEqual(tableOf(s, 'ann', () => null, () => 1).map((r) => r.rank), ['T1', 'T1', 'T1'], 'as every other game');
});

test("level, on the reveal's card: what settled it, as the ballot's own end says it", () => {
  const s = S.defaultState();
  S.ensureNextEpisode(s);
  s.players = ['ann', 'bo'].map((id) => ({ id, name: id, color: '#000' }));
  S.updateSettings(s, 'setupComplete', true);
  S.setGame(s, GAME(), { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } });
  const picks = { ann: { score: 'a' }, bo: { picture: 'c' } }, by = levelBy(NIGHT.map((a) => ({ ...a, called: `Best ${a.question}` })));
  const level = { on: by.on, key: (p) => by.key(picks[p]) };
  const [first] = tableOf(s, 'ann', () => null, Object.assign(() => 5, { level: { ...level, settles: true } }));
  assert.equal(first.split.settles && settledWords(first.split, 'Ann', '5'), 'Level with Ann on 5. Best Picture settled it.');
  assert.equal(tableOf(s, 'ann', () => null, Object.assign(() => 5, { level }))[0].split.settles, undefined, 'how long picks lasted is nothing that happened');
});

test("level: by when they were given and not by how big, and only once they're all in or given up on", () => {
  const early = NIGHT.map((a) => (a.id === 'picture' ? { ...a, given: 50 } : a));
  assert.equal(ahead(early, { picture: 'c' }, { score: 'a' }), 'second on Score');
  const open = NIGHT.map((a) => (a.id === 'picture' ? { ...a, right: null, given: null } : a));
  assert.equal(levelBy(open), null);
  // The night's been over for hours and one still isn't in: it could be the one that settles it, so they're level till it is, or till nobody's asking any more.
  const DAY = 86400000, aired = 1000 * DAY, at = (days, isIn = () => false) => giveUp(open, isIn, aired, aired + days * DAY);
  assert.deepEqual([levelBy(at(0.5)), waitsOn(at(0.5))], [null, 1]);
  assert.equal(ahead(at(GIVE_UP_DAYS), { actress: 'b' }, { score: 'a' }), 'first on Actress', 'one nobody ever said stays out of it');
  assert.equal(levelBy(at(GIVE_UP_DAYS, (k) => k === 'picture')), null, "one that's in and covered for you isn't given up on");
  assert.equal(levelBy(giveUp(open, () => false, null)), null, 'nor is one on a night with no day yet');
  assert.equal(levelBy([]), null);
});

const PLAIN = { id: 'see', ask: 'Pick the winners', answer: 'see', settle: { by: 'see' }, asked: 'each', closes: 'start', points: 1, awards: true };
/** Long shots pay more, and what's left goes to the favorite: both of a ballot's choices, the other way from how it comes. */
const ASK = { ...PLAIN, longShots: true, left: 'favorite' };
const GAME = (ask = ASK) => ({ spec: 1, span: { from: 1, to: 1 }, get: { by: 'none' }, score: { by: 'answers' }, rank: { by: 'total' }, ask: [ask] });
const facts = (see) => ({ from: 1, to: 1, over: false, episodes: new Map(), names: new Map(), groupNames: new Map(), see: new Map([[1, see]]) });

test('graded by the app: each right pick at its own worth, two winners both right, one not told yet for nobody', () => {
  const awards = [{ key: 'picture', name: 'Picture', nominees: up(60, 25, 15) }, { key: 'song', name: 'Song', nominees: up(50, 30, 20) }, { key: 'score', name: 'Score', nominees: up(90, 10) }];
  const see = ballotOf(awards, { picture: ['b'], song: ['a', 'c'] }, {}, wayOf(ASK));
  const v = Spec.verdictOf(ASK, 1, facts(see));
  const said = (playerId, answer) => ({ playerId, answer });
  const got = Spec.pointsFor(ASK, v, [said('ann', { picture: 'b', song: 'a', score: 'b' }), said('bo', { picture: 'a', song: 'c' }), said('cy', { score: 'a' })], facts(see));
  // (Cy left Song: its favorite won, for 2.)
  assert.deepEqual([...got], [['ann', 6], ['bo', 5], ['cy', 2]]);
  // The same night as a plain count: a point for each one right, a long shot or not. (Bo's Score and Cy's two are their own guesses.)
  const count = ballotOf(awards, { picture: ['b'], song: ['a', 'c'] }, {}, wayOf(PLAIN));
  const all = { picture: 'b', song: 'a', score: 'b' };
  const plain = Spec.pointsFor(PLAIN, Spec.verdictOf(PLAIN, 1, facts(count)), [said('ann', all), said('bo', { ...all, picture: 'a' }), said('cy', { ...all, picture: 'a', song: 'b' })], facts(count));
  assert.deepEqual([...plain], [['ann', 2], ['bo', 1]]);
});

// Filling in for somebody must never beat answering: whoever stops at five comes first no more than their share. Made-up nights of 24 awards. The numbers are as modest about a favorite as the ones that
// get published. Everybody else goes by names: they've all heard of the same films, which are likelier too, so they're right about half the time, and right and wrong together. (What the four real
// ceremonies say is beside LOOSELY in awards/ballot.js.)
test("stopping at five never wins more than its share against people who pick all of them by the names they know", () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const top = (v) => v.indexOf(Math.max(...v));
  const deal = (v) => { let r = rnd() * v.reduce((a, b) => a + b, 0), i = 0; while (i < v.length - 1 && (r -= v[i]) > 0) i++; return i; };
  const shapes = [[90, 5, 3, 1, 1], [80, 10, 5, 3, 2], [70, 16, 8, 4, 2], [60, 22, 10, 5, 3], [42, 30, 14, 9, 5], [30, 25, 20, 15, 10]];
  const sheet = Array.from({ length: 24 }, (_, i) => ({ said: shapes[i % 6], wins: shapes[i % 6].map((p) => p ** 1.45), q: ballotOf([{ key: `award-${i}`, name: 'Award', nominees: up(...shapes[i % 6]) }])[0] }));
  const nights = 2500;
  // `fills`: who an award goes to for the one who stopped.
  const share = (fills) => {
    const first = { 6: 0, 12: 0 };
    for (let n = 0; n < nights; n++) {
      const got = Array(12).fill(0);
      for (const [i, a] of sheet.entries()) {
        const won = deal(a.wins);
        const heard = a.wins.map((p) => (p / 100) ** 0.35 * Math.exp(0.6 * gauss()));
        for (let who = 0; who < 12; who++) {
          const named = top(heard.map((x) => x * Math.exp(0.5 * gauss())));
          if ((who || i < 5 ? named : fills(a, `p_${n}`)) === won) got[who]++;
        }
      }
      for (const of of [6, 12]) {
        const in_ = got.slice(0, of), best = Math.max(...in_);
        if (got[0] === best) first[of] += 100 / nights / in_.filter((x) => x === best).length;
      }
    }
    return first;
  };
  const ours = share((a, who) => 'abcde'.indexOf(guessOf(a.q, who)));
  assert.ok(ours[6] <= 100 / 6 && ours[12] <= 100 / 12, `wins ${ours[6].toFixed(1)} nights in 100 among six (even is 16.7) and ${ours[12].toFixed(1)} among twelve (even is 8.3)`);
  const straight = share((a) => deal(a.said));
  assert.ok(straight[6] > 20 && straight[12] > 12, `straight from the chances they'd win ${straight[6].toFixed(1)} and ${straight[12].toFixed(1)}: if that isn't more than even, this test says nothing`);
});

const MANY = (n, of) => Array.from({ length: n }, (_, i) => of(`p_${i}`));
test("a guess: near enough by the chances, one person's own, the same every time, and it doesn't move when somebody else goes off the list", () => {
  const award = { key: 'picture', name: 'Picture', nominees: up(60, 25, 15) };
  const [q] = ballotOf([award]);
  const of = (x, n = 4000) => MANY(n, (who) => guessOf(x, who));
  const share = (x, k) => (100 * of(x).filter((g) => g === k).length) / 4000;
  for (const [k, want] of [['a', 49.3], ['b', 29.2], ['c', 21.5]]) assert.ok(Math.abs(share(q, k) - want) < 3, `${k}: ${share(q, k)} in 100`);
  assert.deepEqual(of(q), of(q));
  // Two awards, or two people whose seats differ by a letter: nothing to do with each other.
  const other = ballotOf([{ ...award, key: 'picturf' }])[0];
  const same = MANY(4000, (who) => guessOf(q, who) === guessOf(other, who)).filter(Boolean).length / 40;
  assert.ok(Math.abs(same - (24.3 + 8.5 + 4.6)) < 3, `${same} in 100 the same`);
  // Withdrawn before it starts: only whoever had them has another.
  const [less] = ballotOf([{ ...award, nominees: award.nominees.map((n) => (n.key === 'b' ? { ...n, state: 'out' } : n)) }]);
  MANY(500, (who) => [guessOf(q, who), guessOf(less, who)]).forEach(([was, is]) => assert.ok(was === 'b' ? is === 'a' || is === 'c' : is === was));
  // Withdrawn by hand once it's shut: whoever had them has nobody, and everybody else's stands.
  const [late] = ballotOf([{ ...award, nominees: award.nominees.map((n) => (n.key === 'b' ? { ...n, state: 'out', late: true } : n)) }]);
  MANY(500, (who) => [guessOf(q, who), guessOf(late, who)]).forEach(([was, is]) => assert.equal(is, was === 'b' ? null : was));
  // No chances: any of them. Given none at all beside others who have: hardly ever, and never impossible.
  const flat = ballotOf([{ ...award, nominees: up(null, null, null, null) }])[0];
  for (const k of 'abcd') assert.ok(Math.abs(share(flat, k) - 25) < 3);
  assert.deepEqual(drawOf(up(100, 0)), { a: 100, b: 0.5 });
  assert.equal(guessOf({ id: 'x', options: [], draw: {} }, 'ann'), null);
});

test("an award's favorite: the likeliest, however likely; nobody with no chances; and shut, it's never anybody else", () => {
  assert.equal(likeliest(up(20, 30, 25)), 'b');
  assert.equal(likeliest(up(30, 30, 40, 40)), 'c', 'two as likely: the first in the alphabet');
  assert.equal(likeliest(up(null, null)), null);
  assert.equal(likeliest([]), null);
  const [a, b] = up(70, 30);
  assert.equal(likeliest([{ ...a, state: 'out' }, b]), 'b', 'withdrawn before it starts: the next one is');
  assert.equal(likeliest([{ ...a, state: 'out', late: true }, b]), null, "withdrawn once it's shut: nobody takes the place");
  assert.equal(likeliest([a, { ...b, state: 'out', late: true }]), 'a');
});

const GOES = wayOf({ left: 'favorite' });
const LEFT = [{ key: 'picture', name: 'Picture', nominees: up(60, 25, 15) }, { key: 'song', name: 'Song', nominees: up(20, 50, 30) }, { key: 'sound', name: 'Sound', nominees: up(null, null) }];

test("where an award you leave goes to its favorite: once it's shut, if you've picked any; and which were picked and which weren't are kept apart", () => {
  const ballot = ballotOf(LEFT, {}, {}, GOES);
  const mine = { picture: 'b' };
  assert.deepEqual(withLeft(ballot, mine, 'ann'), { playing: true, picked: { picture: 'b' }, left: { song: 'b' }, had: { picture: 'b', song: 'b' } });
  assert.deepEqual(mine, { picture: 'b' }, 'nothing is written into what they said');
  for (const none of [null, undefined, {}]) assert.deepEqual(withLeft(ballot, none, 'ann'), { playing: false, picked: {}, left: {}, had: {} });
  assert.deepEqual(withLeft(ballot, mine, 'ann', () => false).left, {}, 'still open: still theirs to pick');
  assert.deepEqual(withLeft(ballot, { picture: 'gone', song: 'a' }, 'ann'), { playing: true, picked: { song: 'a' }, left: { picture: 'a' }, had: { song: 'a', picture: 'a' } }, 'picked somebody who was withdrawn: left');
});

test("where an award you leave is guessed: every one of them, chances or none, the same as it's graded by; and what you picked stays what you picked", () => {
  const ballot = ballotOf(LEFT);
  const g = withLeft(ballot, { picture: 'b' }, 'ann');
  assert.deepEqual([g.playing, g.picked, Object.keys(g.left)], [true, { picture: 'b' }, ['song', 'sound']]);
  assert.deepEqual(g.left, { song: guessOf(ballot[1], 'ann'), sound: guessOf(ballot[2], 'ann') });
  assert.deepEqual(withLeft(ballot, { picture: 'b' }, 'ann', () => false).left, {});
  assert.deepEqual(withLeft(ballot, {}, 'ann'), { playing: false, picked: {}, left: {}, had: {} });
  assert.ok(new Set(MANY(40, (who) => JSON.stringify(withLeft(ballot, { picture: 'b' }, who).left))).size > 3, 'not the same for everybody');
  // Told the night, each way: everybody's points are what they'd be had they tapped their guesses themselves.
  for (const ask of [PLAIN, { ...PLAIN, longShots: true }]) {
    const see = ballotOf(LEFT, { picture: ['b'], song: ['b'], sound: ['a'] }, {}, wayOf(ask));
    const v = Spec.verdictOf(ask, 1, facts(see));
    const people = MANY(60, (playerId) => ({ playerId, answer: { picture: 'b' } }));
    const tapped = people.map((p) => ({ ...p, answer: withLeft(see, p.answer, p.playerId).had }));
    const [a, b] = [people, tapped].map((x) => Spec.pointsFor(ask, v, x, facts(see)));
    assert.deepEqual([...a], [...b]);
    assert.ok(new Set(a.values()).size > 2, 'and they differ');
    assert.ok(Spec.isRight(ask, v, { playerId: 'p_1', answer: { picture: 'b' } }, people, facts(see)));
  }
});

test("graded by the app, the favorite: an award left is worth its favorite's points, and somebody who's picked nothing gets nothing", () => {
  const see = ballotOf(LEFT, { picture: ['b'], song: ['b'], sound: ['a'] }, {}, wayOf(ASK));
  const v = Spec.verdictOf(ASK, 1, facts(see));
  const said = (playerId, answer) => ({ playerId, answer });
  const got = Spec.pointsFor(ASK, v, [said('ann', { picture: 'b' }), said('bo', { picture: 'b', song: 'b' }), said('cy', { song: 'a' }), said('di', {}), said('ed', { sound: 'a' })], facts(see));
  // (Picture's b is worth 4 and Song's b 2. Sound has no chances, so no favorite: a point to whoever picked it, and nothing to whoever left it.)
  assert.deepEqual(['ann', 'bo', 'cy', 'di', 'ed'].map((p) => got.get(p) ?? 0), [6, 6, 0, 0, 3]);
  const { key } = levelBy(see);
  assert.deepEqual(key(withLeft(see, { picture: 'b' }, 'ann').had), key(withLeft(see, { picture: 'b', song: 'b' }, 'bo').had), 'level: by what each of them had, so these two share it');
});

test("a ballot's a game we can play, closing as the show starts, and it's said as what it is", () => {
  for (const ok of [ASK, PLAIN, { ...PLAIN, left: 'guess' }]) assert.deepEqual(Spec.specProblems(GAME(ok)), []);
  const ctx = (chances) => ({ awards: true, chances });
  assert.deepEqual([Spec.specProblems(GAME(PLAIN), ctx(false)).length, Spec.specProblems(GAME(ASK), ctx(false)).length > 0, Spec.specProblems(GAME(ASK), ctx(true)).length], [0, true, 0], 'long shots and favorites want somebody to have said how likely they are');
  for (const bad of [{ awards: undefined }, { longShots: false }, { left: 'nothing' }, { closes: 'finale' }, { book: true }, { awards: 'yes' }]) assert.ok(Spec.specProblems(GAME({ ...ASK, ...bad })).length, JSON.stringify(bad));
  const d = Spec.describeSpec(GAME(), { show: 'The Lantern Awards' });
  assert.match(d.sentence, /picks who wins each award.* Long shots are worth more\.$/);
  assert.ok(!/five|happens/i.test(d.sentence + d.rules.join(' ')), d.rules.join(' | '));
  assert.ok(/go to their favorites/.test(d.rules.join(' ')));
  assert.equal(d.rules.length, d.ruleAt.length);
  const p = Spec.describeSpec(GAME(PLAIN), { show: 'The Lantern Awards' });
  assert.match(p.sentence, /picks who wins each award.* A point for each one you get right\.$/);
  assert.ok(!/long shot|favorite|1 to 10/i.test(p.sentence + p.rules.join(' ')) && /are guessed for you/.test(p.rules.join(' ')), p.rules.join(' | '));
  assert.equal(p.rules.length, p.ruleAt.length);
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
  assert.ok(on('picture', 'a') > 90 && on('picture', 'a') < 140 && on('picture', 'b') > on('picture', 'c'), `${on('picture', 'a')} ${on('picture', 'b')} ${on('picture', 'c')}`);
  assert.ok(on('song', 'a') > 60 && on('song', 'b') > 60);
  assert.deepEqual(picks({ picture: ['c'], song: ['b'] }), out, 'who won changes nothing');
  const [q] = ballotOf(awards);
  assert.ok(out.every((a) => a.answer.picture === guessOf(q, a.playerId)), 'the same draw as the guess a person is given');
});

test('the order of a ballot: the five most people know, faces first and the one everybody waits for last of them; then the rest', () => {
  const list = ['picture:film', 'director:person', 'actress:person', 'actor:person', 'song:song', 'supporting:person', 'sound:film', 'short:film'].map((x) => ({ key: x.split(':')[0], kind: x.split(':')[1] }));
  const known = new Map(Object.entries({ picture: 4, actress: 4, actor: 4, supporting: 3, director: 3, song: 2, sound: 1, short: 1 }));
  const order = (k) => sheetOrder(list, k).map((a) => a.key);
  assert.deepEqual(order(known), ['actress', 'actor', 'director', 'supporting', 'picture', 'song', 'sound', 'short']);
  assert.deepEqual(order(), ['director', 'actress', 'actor', 'song', 'picture', 'supporting', 'sound', 'short'], 'nobody said how well known: as they came');
  assert.deepEqual(sheetOrder(list.slice(0, 2)).map((a) => a.key), ['director', 'picture']);
  assert.equal(FIRST, 5);
});

test('who most expected: the favorite at 40 or more, and nobody otherwise', () => {
  const { expectedOf } = require('../src/lib/game/awards/ballot.js');
  const n = (key, likely, more = {}) => ({ key, likely, ...more });
  assert.equal(expectedOf([n('a', 62), n('b', 30), n('c', 8)]), 'a');
  assert.equal(expectedOf([n('a', 39), n('b', 31), n('c', 30)]), null);
  assert.equal(expectedOf([n('a', 50), n('b', 50)]), null);
  assert.equal(expectedOf([n('a', null), n('b', null)]), null);
  // Taken out once it had begun: whoever's left wasn't who anybody expected.
  assert.equal(expectedOf([n('a', 62, { state: 'out', late: true }), n('b', 30), n('c', 8)]), null);
});

test('how the favorites did: of the awards that had one, and only those same ones for anybody set beside them', () => {
  const { favoritesOf } = require('../src/lib/game/awards/ballot.js');
  const given = [
    { key: 'one', winners: ['x'], favorite: 'x' },
    { key: 'two', winners: ['y'], favorite: 'z' },
    { key: 'open', winners: ['q'], favorite: null },
    { key: 'tie', winners: ['m', 'n'], favorite: 'n' },
  ];
  const people = [
    { id: 'all', had: { one: 'x', two: 'y', open: 'q', tie: 'm' } },
    // Two of the three that had a favorite, as the favorites did: the one nobody called doesn't put them ahead.
    { id: 'same', had: { one: 'x', two: 'z', open: 'q', tie: 'n' } },
  ];
  assert.deepEqual(favoritesOf(given, people), { right: 2, of: 3, beat: [{ id: 'all', right: 3 }] });
  assert.equal(favoritesOf([given[2]], people), null);
});

test("a ballot fills in what's left by itself: the shows' games' guess for whoever forgets never goes in as well", () => {
  const Spec = require("../src/lib/game/game-spec/index.js");
  assert.equal(Spec.guessable(PLAIN), false);
  assert.equal(Spec.guesses({ get: { by: "none" }, score: { by: "answers" }, ask: [PLAIN], extras: { forgot: "guess" } }), false);
});

test("a ballot nobody's named is called what it is", () => {
  assert.equal(require('../src/lib/game/game-spec/describe.js').shortSpec(GAME(PLAIN), {}).title, 'Pick the winners');
});
