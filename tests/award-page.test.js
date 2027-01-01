// A ceremony's own page read by a program (src/lib/game/awards/page.js; docs/PLAN-award-shows.md, section 3): who's up for what, and who's in bold. The pages are made up (tests/fixtures/award-pages),
// written the two ways real ones are. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { readPage } = require('../src/lib/game/awards/page.js');

const page = (name) => fs.readFileSync(path.join(__dirname, 'fixtures', 'award-pages', `${name}.txt`), 'utf8');
const names = (a) => a.nominees.map((n) => n.name);
const won = (a) => a.nominees.filter((n) => n.won).map((n) => n.name);

test('before the night: every award, every nominee, nobody won', () => {
  const p = readPage(page('before'));
  assert.equal(p.date, '2027-03-07');
  assert.equal(p.channel, 'Channel Nine');
  assert.deepEqual(p.awards.map((a) => a.name), ['Best Picture', 'Best Director', 'Best Actress', 'Best Original Song']);
  assert.deepEqual(p.awards.map((a) => a.kind), ['film', 'person', 'person', 'song']);
  assert.deepEqual(names(p.awards[0]), ['The Long Ferry', 'Paper Moons', 'Salt: The Movie', 'Hollow Hill']);
  assert.deepEqual(p.awards.flatMap(won), []);
  // (What's after the list, with stars of its own, isn't a nominee.)
  assert.equal(p.awards[3].nominees.length, 2);
});

test('a person is their name, what they are up for, and nothing of their part', () => {
  const p = readPage(page('before'));
  assert.deepEqual({ ...p.awards[2].nominees[1] }, { name: 'Flo Garnet', link: 'Flo Garnet', for: 'Salt: The Movie', forLink: 'Salt: The Movie', who: '', won: false });
  assert.equal(names(p.awards[1])[2], 'Cy Dunn and Di Dunn');
  assert.deepEqual([p.awards[3].nominees[0].name, p.awards[3].nominees[0].for, p.awards[3].nominees[0].who], ['Row Me Over', 'The Long Ferry', 'Ira Stone']);
});

test('after it: the winners in bold, a tie, those a step in lost, and an award not given yet has nobody', () => {
  const p = readPage(page('after'));
  assert.deepEqual(p.awards.map(won), [['Paper Moons'], ['Ada Quill'], ['Edie Frost', 'Zoë Hale'], []]);
  assert.deepEqual(p.awards.map((a) => a.nominees.length), [4, 3, 3, 2], 'nobody is lost for having lost');
});

test('the other way one is written: a table whose heads are the awards', () => {
  const p = readPage(page('table'));
  assert.deepEqual(p.awards.map((a) => [a.name, a.kind, won(a)]), [
    ['Best Play', 'play', ['The Glass Stair']],
    ['Best Actor in a Play', 'person', ['Oz Tarn']],
    ['Best Cast Album', 'album', ['Stair Songs']],
  ]);
  assert.equal(p.awards[0].nominees[0].who, 'Mo Pike');
  // However its lines end.
  const lines = (e) => readPage(page('table').replace(/\r\n?/g, '\n').replace(/\n/g, e)).awards.map((a) => a.name);
  assert.deepEqual(lines('\r\n'), lines('\n'));
  assert.equal(lines('\r\n').length, 3);
});

test('a page caught half written, or that is nothing of the sort, never throws and never makes anybody up', () => {
  const whole = page('after');
  const all = new Set(readPage(whole).awards.flatMap((a) => a.nominees.map((n) => n.name)));
  for (let i = 0; i < whole.length; i += 7) {
    const p = readPage(whole.slice(0, i));
    for (const a of p.awards.slice(0, -1)) for (const n of a.nominees) assert.ok(all.has(n.name), `${i}: ${n.name}`);
  }
  for (const s of ['', '{{{{[[|', null, undefined, '#REDIRECT [[Somewhere]]']) assert.deepEqual(readPage(s).awards, []);
});
