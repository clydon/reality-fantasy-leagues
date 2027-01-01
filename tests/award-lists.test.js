// A ceremony's awards put together from whoever says so (src/lib/game/awards/lists.js, names.js; docs/PLAN-award-shows.md, section 3): the page, a pasted answer, our bot's, a person's hand. Everybody
// here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const { merge, problems, askable, alike } = require('../src/lib/game/awards/lists.js');
const { same, sameTitle, samePeople, shortNames } = require('../src/lib/game/awards/names.js');

const p = (name, film) => ({ name, for: film || '' });
const PAGE = () => [
  { name: 'Actress in a Leading Role', kind: 'person', nominees: [p('Edie Frost', 'The Long Ferry'), p('Flo Garnet', 'Salt: The Movie'), p('Zoë Hale', 'Hollow Hill')] },
  { name: 'Actress in a Supporting Role', kind: 'person', nominees: [p('Gia Holt', 'Hollow Hill'), p('Hope Iris', 'Salt: The Movie')] },
  { name: 'Best Picture', kind: 'film', nominees: [p('The Long Ferry'), p('Salt: The Movie'), p('Hollow Hill')] },
];
const SAID = () => [
  { name: 'Best Picture', kind: 'film', big: true, nominees: [{ ...p('Hollow Hill'), likely: 20 }, { ...p('The Long Ferry'), likely: 70 }, { ...p('Salt'), likely: 10 }] },
  { name: 'Best Actress', kind: 'person', big: true, nominees: [{ ...p('Edie Frost', 'The Long Ferry'), likely: 60, scene: 'abcdefghijk' }, p('Flo Garnet', 'Salt'), p('Zoe Hale', 'Hollow Hill')] },
  { name: 'Best Supporting Actress', kind: 'person', big: false, nominees: [p('Gia Holt', 'Hollow Hill'), p('Hope Iris', 'Salt')] },
];
const hear = (held, said, source, o = {}) => merge(held, said, { source, ...o });
const at = (r, key) => r.list.find((a) => a.key === key);
const states = (a) => Object.fromEntries(a.nominees.map((n) => [n.key, n.state]));

test('one name in two spellings is one name, and two films that start alike are two', () => {
  assert.ok(same('Zoë Hale', 'Zoe Hale') && same('Jo & Kit', 'Jo and Kit') && same('The Long Ferry', 'Long Ferry'));
  assert.ok(sameTitle('Salt', 'Salt: The Movie') && !sameTitle('Salt', 'Salt Water') && !same('', ''));
  assert.ok(alike('Actress in a Leading Role', 'Best Actress') > alike('Actress in a Supporting Role', 'Best Actress'));
});

test('a page, then our question: each award is known for what it is, and only the gaps are filled', () => {
  const first = hear([], PAGE(), 'page');
  const r = hear(first.list, SAID(), 'bot');
  assert.equal(r.list.length, 3, 'nothing said twice');
  assert.deepEqual(r.changes, []);
  assert.deepEqual(r.look, []);
  const lead = at(r, 'actress-in-a-leading-role');
  assert.equal(lead.name, 'Actress in a Leading Role', "what it's called doesn't move");
  assert.deepEqual([lead.big, lead.nominees[0].likely, lead.nominees[0].scene], [true, 60, 'abcdefghijk']);
  assert.equal(at(r, 'actress-in-a-supporting-role').big, false);
  // The order people care about is our question's: a page has its own.
  assert.deepEqual(r.list.map((a) => a.key), ['best-picture', 'actress-in-a-leading-role', 'actress-in-a-supporting-role']);
});

test("awards our question only named the biggest of: the rest come after, as the page had them, never in between", () => {
  const more = [1, 2, 3, 4].map((i) => ({ name: `Small Award ${'abcd'[i - 1]}`, kind: 'film', nominees: [p(`Film ${i} a`), p(`Film ${i} b`)] }));
  const page = hear([], [...more, ...PAGE()], 'page');
  const r = hear(page.list, SAID(), 'bot');
  assert.deepEqual(r.list.map((a) => a.key), ['best-picture', 'actress-in-a-leading-role', 'actress-in-a-supporting-role', 'small-award-a', 'small-award-b', 'small-award-c', 'small-award-d']);
  assert.deepEqual(r.list.map((a) => a.order), [1, 2, 3, 4, 5, 6, 7]);
  // A person's order stands.
  assert.deepEqual(hear(page.list, SAID(), 'bot', { ordered: true }).list.map((a) => a.key), page.list.map((a) => a.key));
});

test("somebody only the answer has, on an award the page has too, waits for a person and is on no ballot", () => {
  const said = SAID();
  said[1].nominees.push(p('Nobody Real', 'Nothing'));
  const r = hear(hear([], PAGE(), 'page').list, said, 'paste');
  assert.equal(states(at(r, 'actress-in-a-leading-role'))['nobody-real'], 'ask');
  assert.deepEqual(r.look.map((l) => l.why), ['only-one-says']);
  assert.ok(!askable(r.list).some((a) => a.nominees.some((n) => n.key === 'nobody-real')));
});

test('an answer first, then the page: the page says yes, and who it lacks waits', () => {
  const said = SAID();
  said[1].nominees.push(p('Nobody Real', 'Nothing'));
  const r = hear(hear([], said, 'paste').list, PAGE(), 'page');
  assert.deepEqual(states(at(r, 'best-actress')), { 'edie-frost': 'in', 'flo-garnet': 'in', 'zoe-hale': 'in', 'nobody-real': 'ask' });
});

test('somebody withdrawn goes out when whoever said them has dropped them; a broken read takes nobody out', () => {
  const held = hear([], PAGE(), 'page').list;
  const less = PAGE();
  less[0].nominees.pop();
  assert.equal(states(at(hear(held, less, 'page'), 'actress-in-a-leading-role'))['zoe-hale'], 'out');
  // Half the award gone, or the whole page: silence.
  const half = PAGE();
  half[0].nominees.length = 1;
  const r = hear(held, half, 'page');
  assert.ok(Object.values(states(at(r, 'actress-in-a-leading-role'))).every((s) => s === 'in'));
  assert.ok(hear(held, [], 'page').list.every((a) => a.state === 'in' && a.nominees.every((n) => n.state === 'in')));
});

test('once it has begun nobody goes on or off but by a person', () => {
  const held = hear([], PAGE(), 'page').list;
  const less = PAGE();
  less[0].nominees.pop();
  less[2].nominees.push(p('Late Film'));
  less.push({ name: 'Best New Thing', nominees: [p('One'), p('Two')] });
  const r = hear(held, less, 'page', { began: true });
  assert.deepEqual(r.changes, []);
  assert.equal(states(at(r, 'best-picture'))['late-film'], 'ask');
  assert.equal(r.list.length, 3);
});

test('a key never changes, whoever renames what, and what a person put right stands', () => {
  const held = hear([], SAID(), 'paste').list;
  const keys = held.flatMap((a) => a.nominees.map((n) => `${a.key}/${n.key}`)).sort();
  const r = hear(held, PAGE(), 'page');
  assert.deepEqual(r.list.flatMap((a) => a.nominees.map((n) => `${a.key}/${n.key}`)).sort(), keys);
  const fixed = r.list.map((a) => ({ ...a, nominees: a.nominees.map((n) => (n.key === 'zoe-hale' ? { ...n, by: [...n.by, 'hand'] } : n)) }));
  const less = PAGE();
  less[0].nominees.pop();
  assert.equal(states(at(hear(fixed, less, 'page'), 'best-actress'))['zoe-hale'], 'in');
});

test("one film up twice in one award, for two songs or two parts, is two nominees", () => {
  const r = hear([], [{ name: 'Best Song', kind: 'song', nominees: [p('Row Me Over', 'The Long Ferry'), p('Row Back', 'The Long Ferry')] }, { name: 'Best Actor', nominees: [p('Al Finn', 'Salt'), p('Al Finn', 'Hollow Hill')] }], 'page');
  assert.deepEqual(problems(r.list), []);
  assert.equal(new Set(at(r, 'best-actor').nominees.map((n) => n.key)).size, 2);
});

test('an honor with one name is nobody to pick, and an award with one left is not asked', () => {
  assert.equal(hear([], [{ name: 'Lifetime Achievement', nominees: [p('Old Hand')] }], 'page').list.length, 0);
  const held = hear([], PAGE(), 'page').list;
  held[1].nominees[0].state = 'out';
  assert.deepEqual(problems(held).map((x) => x.why), ['too-few']);
  assert.equal(askable(held).length, 2);
});

test("a name put right by a person isn't put back beside itself by whoever still says the old one", () => {
  const first = hear([], PAGE(), 'page');
  const fixed = first.list.map((a) => ({ ...a, nominees: a.nominees.map((n) => (n.key === 'flo-garnet' ? { ...n, name: 'Flora Garnet-Moss', by: [...n.by, 'hand'] } : n)) }));
  for (const source of ['page', 'paste']) {
    const r = hear(fixed, source === 'page' ? PAGE() : SAID(), source);
    const lead = at(r, 'actress-in-a-leading-role');
    assert.deepEqual(lead.nominees.map((n) => n.name), ['Edie Frost', 'Flora Garnet-Moss', 'Zoë Hale'], source);
    assert.deepEqual(r.changes, [], source);
  }
});

test("the newest word of who's likely counts till somebody's picked, and never after", () => {
  const first = hear([], SAID(), 'bot').list;
  const chances = (l) => l.find((a) => a.key === 'best-picture').nominees.map((n) => n.likely);
  assert.deepEqual(chances(first), [20, 70, 10]);
  const again = SAID();
  Object.assign(again[0], { nominees: again[0].nominees.map((n, i) => ({ ...n, likely: [50, 30, null][i] })) });
  assert.deepEqual(chances(hear(first, again, 'paste').list), [50, 30, 20]);
  for (const o of [{ picked: true }, { began: true }]) assert.deepEqual(chances(hear(first, again, 'paste', o).list), [20, 70, 10]);
  // None known when they picked: a point each, and it stays a point each.
  const bare = hear([], PAGE(), 'page').list;
  assert.deepEqual(chances(hear(bare, SAID(), 'bot', { picked: true }).list), [null, null, null]);
  // (A word with no chances in it takes nobody's away.)
  assert.deepEqual(chances(hear(first, PAGE(), 'page').list), [20, 70, 10]);
});

test('a name shortened, and two people the other way round, are who they were', () => {
  const held = hear([], [{ name: 'Best Director', kind: 'person', nominees: [p('Ada Q. Quill', 'The Long Ferry'), p('Cy Dunn and Di Dunn', 'Hollow Hill'), p('Bo Marsh', 'Salt')] }], 'page').list;
  const r = hear(held, [{ name: 'Best Director', kind: 'person', nominees: [p('Ada Quinn Quill', 'The Long Ferry'), p('Di Dunn & Cy Dunn', 'Hollow Hill'), p('Bo Marsh', 'Salt')] }], 'bot');
  assert.equal(r.list[0].nominees.length, 3);
  assert.deepEqual(r.look, []);
  assert.ok(!samePeople('Ada Quill', 'Ada Marsh') && !samePeople('Ada B. Quill', 'Ada C. Quill') && !samePeople('Ada Quill', 'Ada Quill and Bo Marsh'));
});

test('two people up for one award together are one nominee, whoever said them apart', () => {
  const both = { name: 'Best Director', kind: 'person', nominees: [p('Ada Quill', 'Salt'), p('Cy Dunn and Di Dunn', 'Hollow Hill')] };
  const apart = { name: 'Best Director', kind: 'person', nominees: [p('Ada Quill', 'Salt'), p('Cy Dunn', 'Hollow Hill'), p('Di Dunn', 'Hollow Hill')] };
  const inn = (r) => r.list[0].nominees.filter((n) => n.state === 'in').map((n) => n.name).sort();
  const page = hear(hear([], [both], 'page').list, [apart], 'bot');
  assert.deepEqual([inn(page), page.look], [['Ada Quill', 'Cy Dunn and Di Dunn'], []]);
  const bot = hear(hear([], [apart], 'bot').list, [both], 'page');
  assert.deepEqual([inn(bot), bot.look], [['Ada Quill', 'Cy Dunn and Di Dunn'], []]);
  // Said again by each of them, nothing moves, and the key's the one it had.
  const on = hear(hear(bot.list, [apart], 'bot').list, [both], 'page');
  assert.deepEqual([inn(on), on.changes, on.list[0].nominees.find((n) => n.name.startsWith('Cy')).key], [inn(bot), [], 'cy-dunn']);
  // Two people for two films are two.
  assert.equal(inn(hear(hear([], [both], 'page').list, [{ ...apart, nominees: [p('Ada Quill', 'Salt'), p('Cy Dunn', 'Hollow Hill'), p('Di Dunn', 'Low Tide')] }], 'bot')).length, 2);
});

test('an award nobody has said how to call fits a small square, and no two come down to one', () => {
  const long = [
    'Best Motion Picture – Drama', 'Best Motion Picture – Musical or Comedy', 'Best Motion Picture – Non-English Language', 'Best Female Actor in a Motion Picture – Drama', 'Best Performance by a Male Actor in a Motion Picture – Musical or Comedy',
    'Best Supporting Female Actor in a Motion Picture', 'Best Performance by a Female Actor in a Supporting Role on Television', 'Best Director – Motion Picture', 'Best Television Series – Musical or Comedy', 'Best Television Series – Drama',
    'Best Female Actor in a Television Series – Musical or Comedy', 'Best Limited Series, Anthology Series, or Motion Picture Made for Television', 'Best Male Actor in a Limited Series, Anthology Series, or Motion Picture Made for Television',
    'Best Cinematic and Box Office Achievement', 'Best Podcast',
  ];
  assert.deepEqual(shortNames(long), ['Film, Drama', 'Film, Comedy', 'Film, Non-English', 'Actress, Drama', 'Actor, Comedy', 'Supporting Actress', 'Supporting Actress, TV', 'Director', 'TV Comedy', 'TV Drama', 'Actress, TV Comedy', 'Limited Series', 'Actor, Limited Series', 'Cinematic and Box Office', 'Podcast']);
  assert.deepEqual(shortNames(['Best Actress in a Leading Role', 'Best Actress in a Supporting Role', 'Best Writing (Adapted Screenplay)', 'Album of the Year', 'Worst Picture', 'Best']), ['Actress', 'Supporting Actress', 'Adapted Screenplay', 'Album of the Year', 'Worst Picture', 'Best']);
  // Two that would be one keep their own.
  assert.deepEqual(shortNames(['Best Actor', 'Best Actor in a Leading Role', 'Best Score']), ['Actor', 'Actor in a Leading Role', 'Score']);
});
