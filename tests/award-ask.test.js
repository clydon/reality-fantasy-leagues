// An award show's two questions and how their answers are read (src/lib/game/awards/ask.js; docs/PLAN-award-shows.md, section 3). The ceremony, and everybody in it, is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { nomineesQuestion, readNominees, makeWinners, winnersQuestion, readWinners, youtubeId, AT_MOST } = require('../src/lib/game/awards/ask.js');

const SHOW = { show: 'The 12th Lantern Awards', year: 2027, date: '2027-03-07' };
const answer = (o = {}) => ({
  announced: true, ceremony: '12th Lantern Awards', date: '2027-03-07', starts: '20:00', zone: 'ET', channel: 'Channel Nine',
  awards: [
    { award: 'Best Picture', goesTo: 'film', big: true, onTv: true, nominees: [{ name: 'The Long Ferry', likely: 70 }, { name: 'Hollow Hill', likely: 30 }] },
    { award: 'Best Actress', goesTo: 'person', big: true, onTv: true, nominees: [{ name: 'Zoë Hale', for: 'Hollow Hill', likely: null }, { name: 'Edie Frost', for: 'The Long Ferry', likely: '40%', scene: 'https://youtu.be/abcdefghijk?t=3' }] },
  ],
  others: ['Best Hat'], sources: ['https://example.com/list', 'my memory'], ...o,
});

test('the question names the ceremony and its day, and never says who is ahead', () => {
  const q = nomineesQuestion(SHOW);
  assert.match(q, /The 12th Lantern Awards, held March 7, 2027/);
  assert.match(q, new RegExp(`more than ${AT_MOST} awards`));
  assert.match(nomineesQuestion({ show: 'X', year: 2027 }), /held in 2027/);
  assert.doesNotMatch(q, /undefined|null, null|NaN/);
});

test('an answer read back: by the alphabet, its numbers as numbers, only real addresses', () => {
  const r = readNominees(JSON.stringify(answer()));
  assert.equal(r.ok && r.announced, true);
  assert.deepEqual(r.awards[0].nominees.map((n) => [n.name, n.likely]), [['Hollow Hill', 30], ['The Long Ferry', 70]]);
  assert.deepEqual(r.awards[1].nominees.map((n) => [n.name, n.for, n.likely, n.scene]), [['Edie Frost', 'The Long Ferry', 40, 'abcdefghijk'], ['Zoë Hale', 'Hollow Hill', null, null]]);
  assert.deepEqual([r.starts, r.zone, r.channel, r.others, r.sources], ['20:00', 'ET', 'Channel Nine', ['Best Hat'], ['https://example.com/list']]);
});

test('with talk around it, a fence, or a comma too many, it still reads', () => {
  const j = JSON.stringify(answer(), null, 2);
  for (const s of [`Here you go!\n\`\`\`json\n${j}\n\`\`\`\nEnjoy {the show}.`, j.replace(/\}\s*\]\s*\}\s*\]/, (m) => m.replace(/\}\s*\]/, '},]'))]) assert.equal(readNominees(s).awards?.length, 2);
});

test('not announced yet is an answer, with its day when there is one', () => {
  assert.deepEqual(readNominees('{"announced": false, "when": "2027-01-21"}'), { ok: true, announced: false, when: '2027-01-21' });
  assert.deepEqual(readNominees('{"announced": false, "when": ""}'), { ok: true, announced: false, when: null });
});

test("one that stops partway, isn't an answer, or has no awards says what to do", () => {
  const whole = JSON.stringify(answer());
  for (const s of [whole.slice(0, -40), 'Sorry, I could not find it.', '', null, '{"awards": []}', '{"awards": [{}]}']) {
    const r = readNominees(s);
    assert.equal(r.ok, false, String(s));
    assert.match(r.error, /ChatGPT/);
  }
});

test('a row that says nothing is left out and the rest stands', () => {
  const r = readNominees(JSON.stringify(answer({ awards: [{ award: 'Best Picture', nominees: ['Salt', {}, { name: 'TBA' }, null, { name: 'Hollow Hill', likely: 400 }] }, { nominees: [] }] })));
  assert.deepEqual(r.awards[0].nominees.map((n) => [n.name, n.likely]), [['Hollow Hill', null], ['Salt', null]]);
  assert.equal(r.awards[0].onTv, null);
  assert.ok(r.notes.length >= 3);
});

test('only an address on YouTube is a video', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?app=desktop&v=abcdefghijk&t=1'), 'abcdefghijk');
  for (const s of ['https://example.com/watch?v=abcdefghijk', 'abcdefghijk', 'https://www.youtube.com/watch?v=short', undefined]) assert.equal(youtubeId(s), null);
});

// ---- who won ----

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const AWARDS = [
  { key: 'picture', name: 'Best Picture', nominees: [{ key: 'ferry', name: 'The Long Ferry' }, { key: 'hill', name: 'Hollow Hill' }, { key: 'salt', name: 'Salt' }] },
  { key: 'actress', name: 'Best Actress', nominees: [{ key: 'edie', name: 'Edie Frost', for: 'The Long Ferry' }, { key: 'zoe', name: 'Zoë Hale', for: 'Hollow Hill' }] },
  { key: 'honor', name: 'Lifetime', nominees: [{ key: 'x', name: 'Old Hand' }] },
];
const book = makeWinners({ awards: AWARDS, rand });
const code = (k) => book.awards.flatMap((a) => a.of).find((n) => n.key === k).code;
const address = (...keys) => `https://x.test/?r=${book.run}-${book.found}&a=${keys.map(code).join(',')}`;

test('every nominee has a code of its own, one name alone is not asked, and the example is nobody', () => {
  const all = book.awards.flatMap((a) => a.of.map((n) => n.code));
  assert.equal(new Set(all).size, 5);
  assert.ok(!book.awards.some((a) => a.key === 'honor'));
  for (const c of ['ABA', 'ECI', 'ODU']) assert.ok(!all.includes(c));
  const q = winnersQuestion(book, { ...SHOW, origin: 'https://x.test' });
  for (const c of all) assert.ok(q.includes(`${c} `));
  assert.ok(winnersQuestion(book, { ...SHOW, origin: 'https://x.test', plain: true }).includes('not a link'));
});

test('an answer read back: a winner, a tie, and what it left out is still open', () => {
  const r = readWinners(book, address('ferry', 'edie', 'zoe'));
  assert.deepEqual([r.ok, r.winners, r.ties, r.missing], [true, { picture: ['ferry'], actress: ['edie', 'zoe'] }, ['actress'], []]);
  assert.deepEqual(readWinners(book, address('ferry')).missing, ['actress']);
});

test('however it comes back: escaped, encoded, broken over lines, in small letters', () => {
  const a = address('ferry', 'edie');
  for (const s of [a.replace(/[&_=]/g, '\\$&'), a.replace(/,/g, '%2C'), a.replace('&a=', '\n&a='), a.toLowerCase(), `[Tap here](${a}).`]) assert.deepEqual(readWinners(book, s).winners, { picture: ['ferry'], actress: ['edie'] }, s);
});

test('a code that is one out is nobody, a whole list copied is no winner, and not found is not found', () => {
  const r = readWinners(book, `${address('ferry')},QQQ`);
  assert.deepEqual([r.winners, r.problems.length], [{ picture: ['ferry'] }, 1]);
  const listed = readWinners(book, address('ferry', 'hill', 'salt', 'edie'));
  assert.deepEqual([listed.winners, listed.missing], [{ actress: ['edie'] }, ['picture']]);
  assert.deepEqual([readWinners(book, `https://x.test/?r=${book.run}-${book.none}`).found, readWinners(book, `https://x.test/?r=${book.run}-${book.found}&a=ABA,ECI,ODU`).ok], [false, false]);
  assert.equal(readWinners(book, 'https://x.test/?r=OTHER1-AAAAA&a=ABC').refused, 'not-ours');
});
