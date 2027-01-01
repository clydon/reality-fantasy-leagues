// An award show's two questions and how their answers are read (src/lib/game/awards/ask.js; docs/PLAN-award-shows.md, section 3). The ceremony, and everybody in it, is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { nomineesQuestion, readNominees, makeWinners, winnersQuestion, readWinners, chancesQuestion, readChances, wordsWanted, makeWords, wordsQuestion, readWords, WORDS_AT_ONCE, linesWanted, makeLines, linesQuestion, readLines, LINES_AT_ONCE, youtubeId, AT_MOST } = require('../src/lib/game/awards/ask.js');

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
  const q = nomineesQuestion({ ...SHOW, now: Date.parse('2027-04-01') });
  assert.match(nomineesQuestion({ ...SHOW, now: Date.parse('2027-02-01') }), /The 12th Lantern Awards, to be held March 7, 2027/);
  assert.doesNotMatch(q, /likely to win|out of 100/);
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

test("an award for work on a film goes to the film, whoever it came back under; a person's and a song's stay", () => {
  const r = readNominees(JSON.stringify(answer({ awards: [
    { award: 'Best Picture', goesTo: 'film', nominees: ['The Long Ferry', 'Hollow Hill'] },
    { award: 'Best Original Score', goesTo: 'person', nominees: [{ name: 'Ira Stone', for: 'The Long Ferry' }, { name: 'Jo Vale', for: 'Hollow Hill' }] },
    { award: 'Best Costume Design', goesTo: 'film', nominees: [{ name: 'Hollow Hill', by: 'Di Dunn' }, { name: 'Salt', by: 'Cy Dunn' }] },
    { award: 'Best Director', goesTo: 'person', nominees: [{ name: 'Ada Quill', for: 'The Long Ferry' }, { name: 'Bo Marsh', for: 'Salt' }] },
    { award: 'Best Original Song Written for a Film', goesTo: 'song', nominees: [{ name: 'Row Me Over', for: 'The Long Ferry' }, { name: 'Paper', for: 'Salt' }] },
  ] })));
  const of = (i) => [r.awards[i].kind, ...r.awards[i].nominees.map((n) => [n.name, n.for, n.who].join('/'))];
  assert.deepEqual(of(1), ['film', 'Hollow Hill//Jo Vale', 'The Long Ferry//Ira Stone']);
  assert.deepEqual(of(2), ['film', 'Hollow Hill//Di Dunn', 'Salt//Cy Dunn']);
  assert.deepEqual(of(3), ['person', 'Ada Quill/The Long Ferry/', 'Bo Marsh/Salt/']);
  assert.deepEqual(of(4), ['song', 'Paper/Salt/', 'Row Me Over/The Long Ferry/']);
});

const LIST = [{ key: 'bp', name: 'Best Picture', nominees: ['The Long Ferry', 'Hollow Hill', 'Salt', 'Paper Moons'].map((name) => ({ key: name.slice(0, 3), name })) }, { key: 'bd', name: 'Best Director', nominees: [{ key: 'ada', name: 'Ada Quill', for: 'The Long Ferry' }, { key: 'bo', name: 'Bo Marsh', for: 'Salt' }] }];
test('how likely, asked by itself: a number after each code, however the address came back', () => {
  const book = makeWinners({ awards: LIST });
  const q = chancesQuestion(book, { ...SHOW, origin: 'https://x.test/r' });
  assert.match(q, /to be held March 7, 2027/);
  const code = (k) => book.awards.flatMap((a) => a.of).find((n) => n.key === k).code;
  const url = `https://x.test/r/?r=${book.run}-${book.found}&a=`;
  assert.ok(q.includes(url.slice(0, -3)));
  const r = readChances(book, `Checked The 12th Lantern Awards.\n\nPlain text\n${url}${code('The')}65,${code('Hol')}18,${code('Sal')}12,\n${code('ada')}70,QQQ9`);
  assert.deepEqual(r.chances, { bp: { The: 65, Hol: 18, Sal: 12 }, bd: { ada: 70 } });
  assert.deepEqual([r.ok, r.missing, r.problems.length], [true, [], 1]);
  // Numbers that can't be chances: that award's left out, not guessed at.
  assert.deepEqual(readChances(book, `${url}${code('The')}90,${code('Hol')}80,${code('bo')}40`).chances, { bd: { bo: 40 } });
  for (const no of ['', null, 'I cannot help with that.', `${code('The')}65`]) assert.equal(readChances(book, no).ok, false);
});

test('the short words: a line each by its code, and one that says too much is left out', () => {
  const book = makeWords({ awards: [{ key: 'bp', name: 'Best Picture' }, { key: 'sc', name: 'Best Original Score' }, { key: 'hat', name: 'Best Hat' }], people: [{ key: 'edie', name: 'Edie Frost', for: 'The Long Ferry' }], songs: ['tide', 'row', 'hum', 'oar'].map((key) => ({ key, name: `Song ${key}`, for: 'Salt' })) });
  const q = wordsQuestion(book, SHOW);
  const c = (k) => book.of.find((x) => x.key === k).code;
  for (const x of book.of) assert.ok(q.includes(`\n${x.code} ${x.name}`), x.name);
  assert.doesNotMatch(wordsQuestion(makeWords({ people: [{ key: 'a', name: 'A B' }] }), SHOW), /THE AWARDS|THE SONGS|undefined/);
  const r = readWords(book, ['```', `${c('bp')} | Best Picture | Picture | The best film of the year. | 4`, `**${c('sc')}** | Best Score | Score | The music written for the film | 2`, `${c('hat')} | Best Hat | Hat | Nominated for nine awards | 1`, `${c('tide')} | Jo Vale and Kit Vale`, `${c('row')} | Ida Poe, Al Finn, and Jo Vale`, `${c('hum')} | —`, `${c('oar')} -`, `${c('edie')} | “Low Tide”`, 'ZZZ | nobody', '```'].join('\n'));
  assert.deepEqual(r.awards, { bp: { called: 'Best Picture', short: 'Picture', about: 'The best film of the year', known: 4 }, sc: { called: 'Best Score', short: 'Score', about: 'The music written for the film', known: 2 } });
  assert.deepEqual([r.people, r.missing, r.problems.length], [{ edie: 'Low Tide' }, 1, 2]);
  assert.deepEqual(r.songs, { tide: 'Jo Vale and Kit Vale', row: '', hum: '', oar: '' }, 'three names are its writers, and a dash is nobody: no singer, and an answer all the same');
  // Two awards by one name tell nobody which is which.
  assert.deepEqual(Object.values(readWords(book, `${c('bp')} | Best Film | Film | The film | 4\n${c('sc')} | Best Score | Film | The music | 2`).awards).map((x) => [x.called, x.short]), [['Best Film', ''], ['Best Score', '']]);
  assert.equal(readWords(book, 'Sorry, no.').ok, false);
  assert.equal(makeWords({ people: Array.from({ length: 300 }, (_, i) => ({ key: `k${i}`, name: `N ${i}` })) }).of.length, WORDS_AT_ONCE);
});

test('a line on each film: sixteen at a time, a dash or a line about nothing is none, and what has happened since is never asked for', () => {
  const works = ['The Long Ferry', 'Salt', 'Hollow Hill', 'Paper Moons', 'Low Tide', 'Kit'].map((name) => ({ key: name, name, who: name === 'Salt' ? 'with Edie Frost' : 'film' }));
  const book = makeLines({ works });
  const q = linesQuestion(book, SHOW);
  assert.match(q, /nothing that has happened in it since, nobody's death/);
  const c = (k) => book.of.find((x) => x.key === k).code;
  assert.ok(q.includes(`\n${c('Salt')} Salt (with Edie Frost)`));
  const long = `A ferry pilot ${'rows past the lighthouse and '.repeat(7)}home`;
  const r = readLines(book, [`${c('The Long Ferry')} | A widow takes a job on a river ferry and finds her brother aboard`, '', `**${c('Salt')}** | –`, `${c('Hollow Hill')} | A woman faces troubles in her life.`, `${c('Paper Moons')} | The frontrunner, about a kite maker in Lisbon.`, `${c('Low Tide')} | ${long}`].join('\n'));
  assert.deepEqual(r.lines, { 'The Long Ferry': 'A widow takes a job on a river ferry and finds her brother aboard.', Salt: '', 'Hollow Hill': '', 'Paper Moons': '', 'Low Tide': '' });
  assert.deepEqual([r.ok, r.missing, r.problems.length], [true, 1, 4]);
  // Twenty words and more, whatever it was told: still a line.
  const words22 = 'A spy who sells harbor maps to a hidden buyer hires an old friend, who is a killer, to row her across the lake.';
  assert.equal(readLines(book, `${c('Kit')} | ${words22}`).lines.Kit, words22);
  assert.equal(readLines(book, 'Sorry, no.').ok, false);
  assert.equal(makeLines({ works: Array.from({ length: 40 }, (_, i) => ({ key: `k${i}`, name: `N ${i}` })) }).of.length, LINES_AT_ONCE);
});

test('what has no words yet: a person once, a film once with what it is or somebody in it, and nothing said already', () => {
  const list = [
    { key: 'actress', name: 'Best Actress', kind: 'person', nominees: [{ name: 'Edie Frost', for: 'Salt' }, { name: 'Ana Reyes', for: 'The Long Ferry' }] },
    { key: 'picture', name: 'Best Picture', kind: 'film', nominees: [{ name: 'The Long Ferry' }] },
    { key: 'song', name: 'Best Song', kind: 'song', nominees: [{ name: 'Low Tide', for: 'Salt' }] },
    { key: 'stage', name: 'Best Stand-Up Comedy', kind: 'person', nominees: [{ name: 'Ana Reyes', for: 'Ana Reyes: Alone' }] },
    { key: 'director', name: 'Best Director', kind: 'person', nominees: [{ name: 'Edie Frost', for: 'The Long Ferry' }] },
  ];
  const w = wordsWanted(list);
  const lines = linesWanted(list);
  assert.deepEqual(lines.map((x) => [x.name, x.who]), [['Salt', 'with Edie Frost'], ['The Long Ferry', 'film']], 'somebody alone on a stage has no story to say');
  assert.deepEqual(w.people.map((x) => x.name), ['Edie Frost', 'Ana Reyes']);
  assert.deepEqual(w.songs.map((x) => [x.name, x.for]), [['Low Tide', 'Salt']], 'who sings it, asked only of a song from a film');
  const sung = makeWords({ songs: w.songs });
  assert.match(wordsQuestion(sung, { show: 'The Lantern Awards', year: 2027 }), /who sings it[\s\S]*Low Tide \(Salt\)/);
  assert.deepEqual(readWords(sung, `${sung.of[0].code} | Jo Vale and Kit Vale`).songs, { 'low tide': 'Jo Vale and Kit Vale' });
  const keys = (of) => of.map((x) => x.key);
  const left = wordsWanted(list, { awards: keys(w.awards), people: keys(w.people) });
  assert.deepEqual([left.awards.length, left.people.length, left.songs.length], [0, 0, 1]);
  assert.deepEqual(linesWanted(list, keys(lines).slice(1)).map((x) => x.name), ['Salt']);
  assert.equal(linesWanted(list, keys(lines)), null);
  assert.equal(wordsWanted(list, { awards: keys(w.awards), people: keys(w.people), songs: keys(w.songs) }), null);
});
