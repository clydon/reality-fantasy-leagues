// What a nominee knows about itself, worked out of what TMDB, Apple and YouTube answer (src/lib/game/awards/facts.js; docs/PLAN-award-shows.md, section 3). Every answer here is made up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../src/lib/game/awards/facts.js');

const EDIE = { name: 'Edie Frost', part: 'Captain Wren', from: 'The Long Ferry' };
const id = 'abcdefghijk';
const video = (name, o = {}) => ({ site: 'YouTube', type: 'Trailer', key: id, name, official: true, iso_639_1: 'en', ...o });

test("a scene is theirs by its own title, and never one that could say who won", () => {
  for (const t of ['THE LONG FERRY - "Cast off" Clip', 'Edie Frost rows alone', 'Captain Wren at the lock']) assert.ok(F.sceneOf(t, EDIE), t);
  for (const t of ['Edie Frost WINS Best Actress', "Edie Frost's acceptance speech", 'The Long Ferry | Official Trailer', 'Edie Frost interview', 'The Long Ferry cast Q&A', 'Another film altogether', '', 'Edie Frost accepts', 'The Long Ferry won Best Picture'])
    assert.ok(!F.sceneOf(t, EDIE), t);
  assert.equal(F.sceneIsTheirs('The Long Ferry clip', EDIE), false, "a scene of the film's that isn't of them isn't chosen for them");
});

test('a video is kept only when YouTube answers for it, with who put it up', () => {
  assert.deepEqual(F.checkedScene(id, { title: 'The Long Ferry: the lock', author_name: 'Ferry Films' }, EDIE), { youtube: id, title: 'The Long Ferry: the lock', by: 'Ferry Films' });
  assert.equal(F.checkedScene(id, null, EDIE), null);
  assert.equal(F.checkedScene('nope', { title: 'The Long Ferry', author_name: 'x' }, EDIE), null);
});

test('the trailer: official before not, a trailer before a teaser, never one about awards or in another language', () => {
  const v = [video('Teaser', { type: 'Teaser', key: 'aaaaaaaaaaa' }), video('Winner of 3 Oscars', { key: 'bbbbbbbbbbb' }), video('Bande-annonce', { iso_639_1: 'fr', key: 'ccccccccccc' }), video('Official Trailer', { key: 'ddddddddddd' }), video('Trailer 2', { official: false, key: 'eeeeeeeeeee' })];
  assert.equal(F.trailerOf(v).youtube, 'ddddddddddd');
  assert.equal(F.trailerOf([]), null);
});

test("a film's card leaves out what it's won, and only links where it says", () => {
  const w = F.workFrom('movie', { id: 5, title: 'The Long Ferry', release_date: '2026-09-01', tagline: 'Winner of the Palme d’Or', overview: 'A ferry, and a long way to go.', poster_path: '/p.jpg', backdrop_path: 'http://bad', external_ids: { imdb_id: 'tt0000005' }, credits: { cast: [{ id: 9, name: 'Edie Frost', character: 'Captain Wren' }] }, 'watch/providers': { results: { US: { link: 'https://elsewhere.test', flatrate: [{ provider_name: 'Reel', logo_path: '/l.jpg' }] } } } });
  assert.deepEqual([w.line, w.about, w.picture, w.still, w.year], [null, 'A ferry, and a long way to go.', 'https://image.tmdb.org/t/p/w500/p.jpg', null, 2026]);
  assert.deepEqual([w.watch.from, w.watch.stream[0].name, w.watch.link], ['JustWatch', 'Reel', null]);
  assert.equal(w.imdb, 'https://www.imdb.com/title/tt0000005/');
  assert.equal(F.workFrom('movie', null), null);
});

test("known from: their big parts, not one line in a bigger film, nor a talk show, nor what they're up for tonight", () => {
  const c = (n, title, o) => ({ id: n, media_type: 'movie', title, release_date: '2015-01-01', vote_count: 1000, order: 0, character: 'Somebody', genre_ids: [], ...o });
  const p = F.personFrom({ id: 9, name: 'Edie Frost', known_for_department: 'Acting', combined_credits: { cast: [c(1, 'Her Big One', { vote_count: 9000 }), c(2, 'Bigger, One Line', { vote_count: 20000, order: 40 }), c(3, 'A Talk Show', { vote_count: 90000, character: 'Self' }), c(5, 'The Long Ferry', { vote_count: 9999 }), c(6, 'An Early One', { vote_count: 3000 }), c(7, 'Another', { vote_count: 2500 })], crew: [] } });
  assert.deepEqual(F.knownTonight(p, ['movie:5']).map((k) => k.name), ['Her Big One', 'An Early One', 'Another']);
});

test("found by name only where it's sure: that title, that year, and one person of that name", () => {
  const r = [{ id: 1, media_type: 'movie', title: 'Salt', release_date: '1999-01-01' }, { id: 2, media_type: 'movie', title: 'Salt', release_date: '2026-05-01' }, { id: 3, media_type: 'tv', name: 'Salt', first_air_date: '2027-09-01' }];
  assert.deepEqual(F.workNamed(r, 'Salt', { year: 2027 }), { k: 'movie', id: 2 });
  assert.equal(F.workNamed(r, 'Salt Lake', { year: 2027 }), null);
  assert.equal(F.personNamed([{ id: 1, name: 'Al Finn', popularity: 5 }, { id: 2, name: 'Al Finn', popularity: 4 }], 'Al Finn'), null);
  assert.equal(F.personNamed([{ id: 1, name: 'Al Finn', popularity: 50 }, { id: 2, name: 'Al Finn', popularity: 4 }], 'Al Finn'), 1);
});

test("a song from Apple: that song by that artist, and never a cover", () => {
  const s = (trackName, artistName, o = {}) => ({ trackId: 7, trackName, artistName, collectionName: 'An Album', artworkUrl100: 'https://is1-ssl.mzstatic.com/a/100x100bb.jpg', previewUrl: 'https://audio-ssl.itunes.apple.com/x.m4a', trackViewUrl: 'https://music.apple.com/us/x', ...o });
  const hit = F.musicFrom([s('Row Me Over', 'The Karaoke Crew'), s('Row Me Over (feat. Jo Vale)', 'Ira Stone')], { name: 'Row Me Over', who: 'Ira Stone featuring Jo Vale' });
  assert.deepEqual([hit.artist, hit.courtesy, hit.picture], ['Ira Stone', 'iTunes', 'https://is1-ssl.mzstatic.com/a/600x600bb.jpg']);
  assert.equal(F.musicFrom([s('Row Me Over', 'The Karaoke Crew')], { name: 'Row Me Over', who: 'Ira Stone' }), null);
  assert.equal(F.musicFrom([s('Row Me Over', 'Anybody', { collectionName: 'The Long Ferry (Soundtrack)' })], { name: 'Row Me Over', from: 'The Long Ferry' }).is, 'song');
  assert.equal(F.musicFrom([s('Row Me Over', 'Ira Stone', { previewUrl: 'https://evil.test/x' })], { name: 'Row Me Over', who: 'Ira Stone' }).play, null);
});
