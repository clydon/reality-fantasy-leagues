// An award show is a kind of show of its own (docs/PLAN-award-shows.md, section 3): what makes one, its rules, when its nominees are asked about, and that no other show is anything it wasn't.
// The shows are made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const jiti = require('jiti')(__filename, { alias: { '@': path.join(__dirname, '..', 'src') } });
const { kindOf, kindByName, hitOf, oneNight, bookKind } = jiti('../src/lib/game/listing.ts');
const { stepAction, stepsShown, fillLine, FILL_STEPS } = jiti('../src/lib/season-fill.ts');
const { nextAsk, waitsLine } = require('../src/lib/game/awards/due.js');
const { awardsBlocks } = require('../src/lib/game/awards/rulebook.js');
const { blocksProblems } = require('../src/lib/game/formats/rulebook-schema.js');
const { compileRulebook } = require('../src/lib/game/formats/rulebook-compile.js');
const { shapesOf } = require('../src/lib/game/formats/rulebook-shapes.js');

test("an award show is one by its listing's word, or its own name where that says variety", () => {
  assert.equal(kindOf('Award Show', [], 'The Lanterns'), 'awards');
  assert.equal(kindOf('Variety', [], 'The Lantern Awards'), 'awards');
  assert.equal(hitOf({ id: 1, name: 'The Lanterns', type: 'Award Show' }).kind, 'awards');
  assert.equal(kindByName('The Lantern Awards'), 'awards');
});

test('a night that honors people picked already has nobody to guess at, and isn’t one', () => {
  for (const name of ['The Lantern Honors', 'A Lantern Tribute', 'Lantern Gala']) assert.equal(kindOf('Award Show', [], name), 'talk', name);
});

test('every other listing is the kind it was', () => {
  const was = { 'Talk Show': 'talk', Variety: 'talk', 'Panel Show': 'talk', Scripted: 'series', Animation: 'series', Documentary: 'series', News: 'series', Sports: 'sport', Reality: 'competition', 'Game Show': 'competition', '': 'competition' };
  for (const [type, kind] of Object.entries(was)) for (const name of ['', 'Rowing for Gold', 'Late with Lee']) assert.equal(kindOf(type, [], name), kind, `${type} ${name}`);
  // Only a variety show's name is read: a contest or a story called one isn't.
  assert.equal(kindOf('Reality', [], 'The Awards House'), 'competition');
  assert.equal(kindOf('Scripted', [], 'Awards Season'), 'series');
  assert.equal(kindOf('Award Show', ['Sports'], 'The Lantern Sports Awards'), 'sport', 'as it was');
  assert.equal(kindByName('Rowing for Gold'), 'competition');
  for (const k of ['competition', 'series', 'talk', 'sport']) assert.equal(bookKind(k), k);
  assert.deepEqual(['competition', 'series', 'talk', 'sport', 'awards'].filter(oneNight), ['talk', 'awards']);
});

test('its rules are whole without anybody being asked, and are the awards-night shape', () => {
  const b = awardsBlocks({ show: 'The Lanterns' });
  assert.deepEqual(blocksProblems(b), []);
  const c = compileRulebook(b, { id: 'x', reader: 'research' });
  assert.deepEqual([c.problems, c.warnings], [[], []]);
  assert.deepEqual(shapesOf(b), ['awards']);
  assert.equal(c.data.terms.castaway, 'Nominee');
});

const facts = (o = {}) => ({ kind: 'awards', setUp: true, hasRulebook: true, scored: false, cast: 0, games: 0, startsIn: 9, episodes: true, recapsMissing: 0, resultsMissing: 0, nominees: 'none', ...o });
const all = (f) => Object.fromEntries(FILL_STEPS.map((s) => [s, stepAction(s, f)]));

test("getting one ready: its rules asked of nobody, then who's nominated, and never a cast or what scores", () => {
  assert.deepEqual(all(facts({ setUp: false, hasRulebook: false })), { rules: 'now', scores: 'skip', cast: 'skip', nominees: 'bot', episodes: 'skip' });
  assert.equal(stepAction('nominees', facts({ nominees: 'listed' })), 'bot', 'asked even where the page had the list');
  assert.equal(stepAction('nominees', facts({ nominees: 'asked' })), 'skip');
  assert.equal(stepAction('nominees', facts({ startsIn: 200 })), 'now', 'nobody’s asked this long before');
  assert.deepEqual(stepsShown(facts(), 0), ['nominees']);
  assert.deepEqual(stepsShown(facts(), 1), ['nominees'], 'one that has been: who won is its own question');
  assert.equal(stepAction('episodes', facts({ recapsMissing: 1, resultsMissing: 1 })), 'skip');
  assert.match(fillLine({ step: 'nominees', status: 'going', tiles: [], full: 0, away: false }, { people: 'Nominees', episode: 'Episode', episodes: 'Episodes' }), /nominated/);
});

test('no other show has the step', () => {
  for (const kind of ['competition', 'series', 'talk', 'sport']) {
    assert.equal(stepAction('nominees', facts({ kind, nominees: undefined })), 'skip');
    assert.ok(!stepsShown(facts({ kind }), 3).includes('nominees'));
  }
});

const DAY = 86_400_000;
const now = Date.parse('2027-01-02T12:00:00Z');
const when = (o) => nextAsk({ now, airs: now + 60 * DAY, asked: now - DAY, listed: null, due: null, ...o });

test("when they're asked about: now if nobody has, on the day they're out, when the page has them, else every three days", () => {
  assert.equal(when({ asked: null }), now);
  assert.equal(when({}), now + 2 * DAY);
  assert.equal(when({ due: '2027-01-21' }), Date.parse('2027-01-21T17:00:00Z'));
  assert.equal(when({ due: '2027-01-21', asked: Date.parse('2027-01-21T18:00:00Z'), now: Date.parse('2027-01-21T19:00:00Z') }), Date.parse('2027-01-24T18:00:00Z'), 'late: looked for again, not at once');
  assert.equal(when({ due: '2027-01-21', listed: now }), now, 'the page has them early');
  assert.equal(when({ airs: now + 150 * DAY }), now + 50 * DAY, 'too long before');
  assert.equal(when({ airs: now - 1 }), null);
  assert.equal(when({ airs: null }), null);
});

test('what it says meanwhile: the day while it’s to come, and never one that’s gone', () => {
  assert.match(waitsLine('2027-01-21', '2027-01-02'), /January 21/);
  assert.match(waitsLine('2027-01-02', '2027-01-02'), /today/);
  for (const d of ['2027-01-01', null, 'soon']) assert.equal(waitsLine(d, '2027-01-02'), 'We’ll add the nominees when they’re announced.');
});

test('Start a game offers an award show only what plays with nobody in a cast, and every other show what it did', () => {
  const { galleryFor } = require('../src/lib/game/start-gallery/index.js');
  const ctx = { moments: [], results: false, winner: false, roles: [], grouped: false, couch: 4 };
  const offered = (more) => galleryFor({ ctx: { ...ctx, ...more }, pack: { kind: 'show', cast: [], episodes: { aired: 0, next: { number: 1 }, total: 1 } } }).filter((v) => v.state === 'plays').map((v) => v.id);
  assert.deepEqual(offered({ awards: true }), ['winners', 'films-hat', 'bingo']);
  assert.deepEqual(offered({ awards: true, works: 'films', chances: true }), ['winners', 'films-hat', 'bingo']);
  assert.deepEqual(offered({ awards: true, works: false }), ['winners', 'bingo'], 'no films to deal at a music night');
  assert.deepEqual(offered({ awards: true, chances: false }), ['winners', 'bingo'], 'nor evenly, till somebody’s said who’s likely');
  assert.deepEqual(offered({ awards: true, nominees: false }), ['bingo'], 'no ballot till who’s nominated is out');
  assert.ok(!offered({}).some((id) => ['winners', 'films-hat'].includes(id)), 'and nowhere else');
  assert.ok(offered({}).length > 3);
});

// How it works on an award show: one night, so no season strip, nobody who's in it week to week, and nothing in force from an episode.
test("an award show's rules say nothing of a season, a premiere or its regulars", () => {
  const { howItWorks } = require("../src/lib/game/formats/rulebook-describe.js");
  const blocks = awardsBlocks({ show: 'The Lanterns' });
  const updates = [{ episode: 1, kind: "start", title: null }, { episode: 1, kind: "end", title: null }];
  const said = (o) => JSON.stringify(howItWorks(blocks, { seen: 1, episodeCount: 1, updates, ...o }));
  const mine = said({ awards: true });
  assert.doesNotMatch(mine, /premiere|Episode 1|Ends with|finale/i);
  assert.match(mine, /Award show/);
  assert.match(mine, /"season":null/);
  assert.match(said({}), /In force from the premiere/, "any other show's as it was");
});
