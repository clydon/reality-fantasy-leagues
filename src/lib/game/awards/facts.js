// What a nominee knows about itself (docs/PLAN-award-shows.md, section 3): a picture, one thing to play, what you know them from, who's in it, where to watch. Worked out here from what TMDB, Apple
// and YouTube answer; src/lib/server/award-facts.ts asks them. Nothing here is about any one ceremony, and nothing in it ever says who won.
//
// Plain CommonJS, pure. tests/award-facts.test.js, whose answers are made up.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { plain, same, sameTitle, samePeople, together } = require('./names.js');

const list = (v) => (Array.isArray(v) ? v : []);
const IMG = 'https://image.tmdb.org/t/p/';
const img = (path, size) => (typeof path === 'string' && /^\/[\w.-]+$/.test(path) ? `${IMG}${size}${path}` : null);
const yearOf = (x) => Number(String((x && (x.release_date || x.first_air_date)) || '').slice(0, 4)) || null;
const titleOf = (x) => (x && (x.title || x.name)) || '';

/** The other pictures there are of it, for when somebody says not this one. */
const MOST_PICTURES = 8;
const others = (l, size) => list(l).filter((i) => i.file_path).sort((a, b) => (b.vote_average || 0) * Math.log(2 + (b.vote_count || 0)) - (a.vote_average || 0) * Math.log(2 + (a.vote_count || 0))).slice(0, MOST_PICTURES).map((i) => img(i.file_path, size)).filter(Boolean);
/** A picture by what it's called, whatever size it's asked for in. */
const fileOf = (url) => String(url || '').split('/').pop() || '';
/** A card without the pictures somebody said no to: the next of its own in their place, or none. */
function without(card, notThese = []) {
  if (!card) return card;
  const no = new Set(notThese);
  const next = (f) => [card[f], ...list(card.more && card.more[f])].find((u) => u && !no.has(fileOf(u))) || null;
  return { ...card, picture: next('picture'), ...('still' in card ? { still: next('still') } : {}) };
}

/** A video about the awards, or about the film and not of it: never shown beside a nominee, since its title alone can say who won. */
const ABOUT = /\b(?:wins?|won|winners?|winning|victory|accepts?|accepting|acceptance|speech(?:es)?|award(?:s|ed)?|oscars?|emmys?|grammys?|globes?|tonys?|baftas?|nominat\w*|nominees?|press room|red carpet|backstage|q ?and ?a|q a|interviews?|conversation|talks?|explains?|answers?|reacts?|reaction|behind the scenes|making of|featurette|premieres?|podcast|junket|closet|on sale|tickets)\b/;
/** A trailer's no scene: there's a place for it already. */
const TRAILER = /\b(?:trailer|teaser|tv spot|spot|promo|announcement|sneak peek)\b/;
const talksAbout = (title) => ABOUT.test(plain(title));
const LITTLE = new Set(['the', 'and', 'her', 'his', 'self', 'young', 'old', 'man', 'woman', 'mrs', 'miss', 'captain', 'doctor', 'king', 'queen', 'father', 'mother', 'mom', 'dad']);
const wordsOf = (s) => plain(s).split(' ').filter((w) => w.length > 2 && !LITTLE.has(w));

/** Whether a video is surely a scene of theirs, by its own title: it names them, their part or what it's from, and it isn't about anything else. */
function sceneOf(title, { name = '', part = '', from = '' }) {
  const t = ` ${plain(title)} `;
  if (!t.trim() || talksAbout(title) || TRAILER.test(t)) return false;
  const last = wordsOf(name).pop();
  const has = (w) => !!w && t.includes(` ${w} `);
  return has(last) || wordsOf(part).some(has) || (!!plain(from) && t.includes(` ${plain(from)} `));
}
/** As above, and it's about them and not only the film: what a list of a film's scenes is chosen from. */
const sceneIsTheirs = (title, who) => sceneOf(title, { ...who, from: '' });

/** What YouTube says of a video (its oEmbed), as it's kept: { youtube, title, by }, or null when it isn't one of theirs to show. A video that's gone, or can't be played in a page, has no answer. */
function checkedScene(id, said, who) {
  if (!said || typeof said.title !== 'string' || typeof said.author_name !== 'string' || !/^[\w-]{11}$/.test(id || '')) return null;
  return sceneOf(said.title, who) ? { youtube: id, title: said.title.slice(0, 200), by: said.author_name.slice(0, 100) } : null;
}

/** The one trailer worth showing: official, in English, the trailer before the teaser, the newest of equals. */
function trailerOf(videos) {
  const worth = (v) => (v.type === 'Trailer' ? 4 : 2) + (v.official ? 2 : 0) + (/official trailer/i.test(v.name || '') ? 1 : 0);
  const v = list(videos).filter((x) => x.site === 'YouTube' && ['Trailer', 'Teaser'].includes(x.type) && /^[\w-]{11}$/.test(x.key || '') && (!x.iso_639_1 || x.iso_639_1 === 'en') && !talksAbout(x.name))
    .sort((a, b) => worth(b) - worth(a) || String(b.published_at || '').localeCompare(String(a.published_at || '')))[0];
  return v ? { youtube: v.key, title: String(v.name || '').slice(0, 200) } : null;
}
/** Its scenes, the official ones first: what an actor's own is looked for in. */
const scenesOf = (videos) => list(videos).filter((x) => x.site === 'YouTube' && x.type === 'Clip' && /^[\w-]{11}$/.test(x.key || '') && !talksAbout(x.name) && !TRAILER.test(plain(x.name)))
  .sort((a, b) => Number(!!b.official) - Number(!!a.official)).slice(0, 20).map((v) => ({ youtube: v.key, title: String(v.name || '').slice(0, 200) }));

/** A line about it that says what it's won or been up for: left out, since it's read beside tonight's. */
const noAwards = (s) => (typeof s === 'string' && s && !/\b(?:academy award|oscars?|golden globes?|emmys?|grammys?|tony awards?|baftas?|palme d.or|award[- ]winning|best picture)\b/i.test(s) ? s : null);
/** A film or a show from TMDB, as it's kept. `k`: 'movie' or 'tv'. */
function workFrom(k, x) {
  if (!x || !x.id) return null;
  const votes = (l) => list(l).filter((i) => i.file_path).sort((a, b) => (b.vote_average || 0) * Math.log(2 + (b.vote_count || 0)) - (a.vote_average || 0) * Math.log(2 + (a.vote_count || 0)));
  const cast = k === 'tv' && x.aggregate_credits ? list(x.aggregate_credits.cast).map((c) => ({ ...c, character: (list(c.roles)[0] || {}).character })) : list(x.credits && x.credits.cast);
  const us = (x['watch/providers'] && x['watch/providers'].results && x['watch/providers'].results.US) || {};
  const on = (l) => list(l).slice(0, 5).map((p) => ({ name: p.provider_name, logo: img(p.logo_path, 'w92') }));
  const imdb = (x.external_ids && x.external_ids.imdb_id) || x.imdb_id || null;
  return {
    is: k === 'tv' ? 'show' : 'film',
    tmdb: x.id,
    name: titleOf(x),
    year: yearOf(x),
    minutes: x.runtime || null,
    line: noAwards(x.tagline),
    about: noAwards(x.overview),
    picture: img(x.poster_path, 'w500'),
    still: img((votes(list(x.images && x.images.backdrops).filter((b) => !b.iso_639_1))[0] || {}).file_path || x.backdrop_path, 'w1280'),
    lettering: img((votes(list(x.images && x.images.logos).filter((l) => /\.png$/.test(l.file_path || '')))[0] || {}).file_path, 'w500'),
    trailer: trailerOf(x.videos && x.videos.results),
    scenes: scenesOf(x.videos && x.videos.results),
    more: { picture: others(x.images && x.images.posters, 'w500'), still: others(list(x.images && x.images.backdrops).filter((b) => !b.iso_639_1), 'w1280') },
    cast: cast.slice(0, 12).map((c) => ({ id: c.id, name: c.name, part: c.character || null, picture: img(c.profile_path, 'w185') })),
    // JustWatch's, through TMDB: whoever shows it says so right beside it.
    watch: { from: 'JustWatch', stream: on(us.flatrate), free: on([...list(us.free), ...list(us.ads)]), rent: on(us.rent), link: typeof us.link === 'string' && /^https:\/\/www\.themoviedb\.org\//.test(us.link) ? us.link : null },
    imdb: /^tt\d+$/.test(imdb || '') ? `https://www.imdb.com/title/${imdb}/` : null,
    link: `https://www.themoviedb.org/${k}/${x.id}`,
  };
}

const THEMSELVES = /\b(?:self|himself|herself|themselves|themself|host|guest|archive footage|presenter|performer|musical guest)\b/i;
/** News, talk shows and daily soaps are nothing you'd know somebody from. */
const NOT_A_PART = new Set([10763, 10766, 10767]);
const MADE = new Set(['Director', 'Writer', 'Screenplay', 'Original Music Composer', 'Director of Photography', 'Editor', 'Costume Design', 'Creator', 'Producer']);
/**
 * What somebody who's seen nothing might know them from: their best-known parts, never what they're up for tonight (`not`: TMDB's own numbers, "movie:1"). By how many people have rated it and how
 * much of it was theirs, so it's Mamma Mia! and not one line in a bigger film.
 */
function knownFrom(person, not = []) {
  const c = (person && person.combined_credits) || {};
  const mostly = person && person.known_for_department;
  const seen = new Set(not);
  const made = [];
  const add = (x, part, share) => {
    if (!titleOf(x) || x.adult || list(x.genre_ids).some((g) => NOT_A_PART.has(g))) return;
    made.push({ id: `${x.media_type}:${x.id}`, name: titleOf(x), year: yearOf(x), part: part || null, picture: img(x.poster_path, 'w185'), n: (x.vote_count || 0) * share });
  };
  for (const x of list(c.cast)) {
    if (THEMSELVES.test(x.character || '') || (mostly !== 'Acting' && !x.character)) continue;
    add(x, x.character, (x.media_type === 'tv' ? 1.6 * Math.min(1, (x.episode_count || 1) / 8) : x.order <= 2 ? 1 : x.order <= 5 ? 0.7 : x.order <= 10 ? 0.35 : 0.1) * (mostly === 'Acting' ? 1 : 0.5));
  }
  for (const x of list(c.crew)) if (MADE.has(x.job)) add(x, x.job, mostly === 'Acting' ? 0.25 : x.job === 'Producer' ? 0.4 : 1);
  return made.sort((a, b) => b.n - a.n).filter((x) => x.n > 0 && !seen.has(x.id) && !!seen.add(x.id)).slice(0, 6).map(({ n, ...x }) => (void n, x));
}
function personFrom(x) {
  if (!x || !x.id) return null;
  const imdb = (x.external_ids && x.external_ids.imdb_id) || x.imdb_id || null;
  // Every one that's worth it, in order: which of them is tonight's is a question for the night that asks (knownTonight).
  return { is: 'person', tmdb: x.id, name: x.name, picture: img(x.profile_path, 'h632'), more: { picture: others(x.images && x.images.profiles, 'h632') }, does: x.known_for_department || null, from: x.place_of_birth || null, known: knownFrom(x), imdb: /^nm\d+$/.test(imdb || '') ? `https://www.imdb.com/name/${imdb}/` : null, link: `https://www.themoviedb.org/person/${x.id}` };
}
/** The three to show, without what they're up for tonight. */
const knownTonight = (person, upFor = []) => list(person && person.known).filter((k) => !upFor.includes(k.id)).slice(0, 3);

/**
 * TMDB's answer to a search by name: what it could be, the likeliest first, to be looked at one by one (workSure). That very title, or one that goes on after a mark ("Love Story" is "Love Story: John and Carolyn").
 * @param {any[]} results
 * @param {string} name
 * @param {{ year: number, kind?: string | null }} o
 * @returns {{ k: 'movie' | 'tv', id: number, exact: boolean }[]} */
function worksNamed(results, name, { year, kind = null }) {
  const names = (x) => [titleOf(x), x.original_title || x.original_name || ''];
  return list(results)
    .filter((x) => ['movie', 'tv'].includes(x.media_type) && (kind !== 'show' || x.media_type === 'tv') && (kind !== 'film' || x.media_type === 'movie') && names(x).some((n) => sameTitle(n, name)))
    .filter((x) => ((y) => y && y <= year && (x.media_type === 'tv' || y >= year - 2))(yearOf(x)))
    .map((x) => ({ k: x.media_type, id: x.id, exact: names(x).some((n) => same(n, name)), n: x.popularity || 0 }))
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.n - a.n).slice(0, 5).map(({ n, ...x }) => (void n, x));
}
/**
 * Which of them it is, or null where that isn't sure: a wrong picture's worse than none. It was out, or had new episodes, in the year or so before that night; and where somebody's up for an award for it, they're in it.
 * `people`: who's up for it. `made`: who's named beside it (its makers, as the page words it: "directed by …", "…, producers"), which settles it between two, and turns down one whose own credits have none of them:
 * there are five films called Butterfly. `night`: its day; a film that came out after it wasn't up for anything.
 * @param {{ k: 'movie' | 'tv', id: number, exact: boolean, raw: any }[]} could
 * @param {{ year: number, people?: string[], made?: string[], night?: string | null }} o */
function workSure(could, { year, people = [], made = [], night = null }) {
  const late = (x) => Number(String((x.raw && x.raw.last_air_date) || '').slice(0, 4)) || yearOf(x.raw);
  const recent = could.filter((x) => x.raw && late(x) >= year - 2 && !(night && String(x.raw.release_date || x.raw.first_air_date || '') > night));
  const has = (names) => recent.filter((x) => names.some((n) => (together(n) || [n]).some((p) => personIn(x.raw, p))));
  const only = (l) => (l.length === 1 ? l[0] : (l.filter((x) => x.exact).length === 1 && l.find((x) => x.exact)) || null);
  if (people.length) return only(has(people));
  const said = ` ${made.map(plain).join(' ')} `;
  const named = (x) => ['crew', 'cast'].flatMap((f) => list(x.raw.credits && x.raw.credits[f])).map((p) => plain(p.name));
  const theirs = recent.filter((x) => named(x).some((n) => n.includes(' ') && said.includes(` ${n} `)));
  if (theirs.length) return only(theirs);
  const exact = recent.filter((x) => x.exact);
  return exact.length === 1 && !(said.trim() && named(exact[0]).length) ? exact[0] : null;
}
/** A person by name: only where one of that name is far better known than the next, or there's only one. */
function personNamed(results, name) {
  const hits = list(results).filter((x) => same(x.name, name)).sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  return hits.length && (hits.length === 1 || (hits[0].popularity || 0) > 4 * (hits[1].popularity || 0)) ? hits[0].id : null;
}
/** Somebody in a film's own credits, by name: { id, part } or null. */
function personIn(x, name) {
  const cast = [...list(x && x.credits && x.credits.cast), ...list(x && x.aggregate_credits && x.aggregate_credits.cast)];
  const crew = [...list(x && x.credits && x.credits.crew), ...list(x && x.aggregate_credits && x.aggregate_credits.crew)];
  const c = cast.find((p) => samePeople(p.name, name));
  if (c) return { id: c.id, part: c.character || (list(c.roles)[0] || {}).character || null };
  const w = crew.find((p) => samePeople(p.name, name));
  return w ? { id: w.id, part: null } : null;
}

/** Somebody's altered copy of a song, or a cover of it: never the one that's nominated. */
const ALTERED = /\b(?:sped[ -]?up|slowed|reverb|nightcore|karaoke|instrumental|tribute|remix|8[ -]?bit|lullaby|ringtone|music box|cover version|in the style of|made famous|originally performed)\b/i;
/**
 * A song or an album from Apple's search. Its terms: thirty seconds played and never kept, a link to its store beside it, "provided courtesy of iTunes". Both its name and its artist have to be the
 * ones asked for: a cover band's is worse than none. `who` empty (a song from a film): its name alone, and the film's in the album's.
 */
function musicFrom(results, { name, who = '', from = '', album = false }) {
  const first = (s) => plain(s).split(/ (?:and|featuring|feat|ft|with|x) /)[0];
  const hits = list(results).filter((x) => {
    const title = album ? x.collectionName : x.trackName;
    if (ALTERED.test(`${title} ${x.collectionName || ''} ${x.artistName || ''}`) && !ALTERED.test(name)) return false;
    if (!title || !sameTitle(String(title).replace(/\s*[([](?:feat|ft|with|from|deluxe|explicit|single|original)\b.*$/i, '').replace(/ - (?:single|ep)$/i, ''), name)) return false;
    return who ? plain(who).includes(first(x.artistName)) || plain(x.artistName).includes(first(who)) : !!from && plain(x.collectionName).includes(plain(from));
  });
  // Nobody's said who sings it, and two people have: which is nominated isn't ours to guess.
  if (!who && new Set(hits.map((x) => first(x.artistName))).size > 1) return null;
  const r = hits[0];
  if (!r) return null;
  const at = (u) => (typeof u === 'string' && /^https:\/\/[\w.-]+\.(?:apple|mzstatic)\.com\//.test(u) ? u : null);
  return { is: album ? 'album' : 'song', apple: album ? r.collectionId : r.trackId, name: album ? r.collectionName : r.trackName, artist: r.artistName || null, picture: at(String(r.artworkUrl100 || '').replace('100x100', '600x600')), play: at(r.previewUrl), link: at(album ? r.collectionViewUrl : r.trackViewUrl), courtesy: 'iTunes' };
}

/** A podcast from Apple's search: that very name, and its maker where two have it. */
function podcastFrom(results, { name, who = '' }) {
  const hits = list(results).filter((x) => same(x.collectionName, name));
  const r = hits.length === 1 ? hits[0] : hits.find((x) => plain(who) && plain(x.artistName) && (plain(who).includes(plain(x.artistName)) || plain(x.artistName).includes(plain(who))));
  const at = (u) => (typeof u === 'string' && /^https:\/\/[\w.-]+\.(?:apple|mzstatic)\.com\//.test(u) ? u : null);
  return r ? { is: 'podcast', apple: r.collectionId, name: r.collectionName, artist: r.artistName || null, picture: at(r.artworkUrl600) || at(r.artworkUrl100), play: null, link: at(r.collectionViewUrl), courtesy: 'Apple Podcasts' } : null;
}

module.exports = { fileOf, without, podcastFrom, worksNamed, workSure, talksAbout, sceneOf, sceneIsTheirs, checkedScene, trailerOf, scenesOf, workFrom, personFrom, knownFrom, knownTonight, personNamed, personIn, musicFrom };
