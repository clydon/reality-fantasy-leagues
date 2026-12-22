// An episode's checklist asked so the answer can ride home inside one link (docs/PLAN-diy.md, round 1, "Answers in codes,
// inside the link"; proven on a phone with scripts/dev-test/diy-phone-test.js, 2026-12-13 and 14).
//
// The free way to get results is someone on the couch asking ChatGPT themselves. Copying a wall of JSON back was the hard part,
// and it showed whoever carried it what happened. So the question gives every person and every answer a short code, new each
// time, and asks ChatGPT to reply with one link whose address holds the whole answer:
//
//   https://<site>/?r=<run>-<who left>&a=EP_WWy,MZy.GGK_DMn,MPy,RX1,XT-V2C.38G_DMn,MPy,RX0. …
//
//   r   the ask (`run`), then WHO LEFT as one of a list of codes ChatGPT picks BY NAME (a code for each person and each pair
//       still in, one for nobody, one for "can't find it"). Picking from a named list was right every time it was tried.
//   a   everything else: each person's code, an underscore, their answers with commas between; people joined by full stops.
//       An answer is  QQy / QQn / QQu  (yes, no, couldn't tell: one of the three for every yes-or-no question, because a
//       question that may be left out looks the same skipped as answered no),  QQ7  (a count; QQ6p5 is 6.5),  QQ  (one choice
//       of a list, each choice its own code)  or  QQ-PPP  (another person). Only letters, digits and . _ , - so nothing
//       needs encoding, and nothing after it (ChatGPT adds &utm_source=chatgpt.com) is read.
//
// A big cast is asked in PARTS (planParts; the user, 2026-12-15: "for big casts we should do partial results ... it keeps it
// grandma friendly, keeps our structure mostly untamperable"). A Traitors premiere's 22 people by 39 questions is 3,150
// characters, and ChatGPT printed that as text rather than put it in a link. So the first link says who went home (and the
// write-up), and each one after it answers the whole checklist for a group of people, every answer still written out.
//
// The cross-check: the answers say who left too (leftTheGame). When they don't agree with the code picked by name, ChatGPT has
// put an answer on the wrong person's code (seen in about 1 run in 8), and the whole answer is refused: ask again.
//
// What a code can't carry is an answer in free words (what an idol was called, anything else notable) and lists of pages read.
// Those fields come back empty; the long JSON question still asks them. The one exception is the episode's write-up (`story`,
// 2026-12-15): asked only for someone who has watched, it rides in the same address as words joined by underscores, with ~ for an
// apostrophe, so it still needs no encoding:  &h=<headline>&s=<two or three sentences>.  A story alone (nothing to answer about
// anyone, or a show with no cast) is a book with no questions: its two addresses say found and not found.
//
// Works from a checklist as data (./checklist.js: a list of fields), for any show. Plain CommonJS; `rand`
// (0 to 1) is handed in so a server can use its own source and a test a fixed one.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { listedAs, listed } = require('./cast-listed.js');

const LETTERS = 'BCDFGHJKMNPQRSTVWXZ'; // no vowels (no words), nothing that reads as a digit
const MIXED = 'BCDFGHJKMNPQRSTVWXZ23456789';

/** The fields every checklist has that are about the answer, not the episode: never asked in codes. */
const NOT_ASKED = ['name', 'sources', 'confidence'];

/**
 * How a field rides in a code: 'answer' (yes / no / unknown), 'count', 'choice', 'person', or null when it can't.
 * A person is a string field that names someone else on the list. Checklists don't mark those yet, so it's read from the
 * field's own words (every one so far says the name is "written exactly as" the list's, or is a ...VotedFor).
 */
function carriedAs(field) {
  if (!field || NOT_ASKED.includes(field.key)) return null;
  if (field.type === 'answer') return 'answer';
  if (field.type === 'integer' || field.type === 'number') return 'count';
  if (field.type === 'enum' || field.type === 'exitMethod') return 'choice';
  if (field.type === 'string' && (/votedFor$/i.test(field.key) || /written exactly as|name appears in the list/i.test(field.description || ''))) return 'person';
  return null;
}

function pick(alphabet, n, rand) {
  let out = '';
  for (let i = 0; i < n; i++) out += alphabet[Math.floor(rand() * alphabet.length) % alphabet.length];
  return out;
}

/** `count` codes of `n` characters, no two the same, none in `taken`. */
function codes(alphabet, n, count, rand, taken = new Set()) {
  const out = [];
  let tries = 0;
  while (out.length < count) {
    if (++tries > count * 200 + 1000) throw new Error(`answer-codes: no room for ${count} codes of ${n}`);
    const c = pick(alphabet, n, rand);
    if (taken.has(c)) continue;
    taken.add(c);
    out.push(c);
  }
  return out;
}

/**
 * The book for one ask: every code and what it means. Kept by the server under `run`; the question is written from it and
 * the answer read back with it.
 *
 *   checklist      the per-person fields (format.data.research.checklist)
 *   episodeFields  the episode's own fields (format.data.research.episodeFields); only yes / no ones are asked
 *   exitMethods    the format's exits, for an exitMethod field's choices
 *   people         who's asked about: the names of everyone still in, in the list's order
 *   drop           field keys not to ask this episode (a tribe's win after the merge)
 *   maxOut         how many people a who-left code can name at once (2: a double elimination)
 *   story          also ask for the episode's write-up and headline, in words (only for someone who has watched it)
 *   others         a part's: everyone else still in, who are answered about in another part and named here only as who
 *                  someone voted for
 */
function makeBook({ checklist = [], episodeFields = [], exitMethods = [], people = [], others = [], drop = [], maxOut = 2, story = false, rand = Math.random }) {
  if (!Array.isArray(people) || (!people.length && !story)) throw new Error('answer-codes: nobody to ask about');
  const fields = [
    ...checklist.filter((f) => !drop.includes(f.key)).map((f) => ({ f, of: 'person' })),
    ...episodeFields.filter((f) => !drop.includes(f.key) && f.type === 'answer').map((f) => ({ f, of: 'episode' })),
  ];
  const taken = new Set(['EP']);
  const questions = [];
  const skipped = [];
  for (const { f, of } of people.length ? fields : []) {
    const as = carriedAs(f);
    if (!as) {
      if (!NOT_ASKED.includes(f.key)) skipped.push(f.key);
      continue;
    }
    const q = { key: f.key, of, as, text: String(f.description || f.key).replace(/\s+/g, ' ').trim() };
    if (as === 'choice') {
      const options = f.type === 'exitMethod' ? exitMethods : f.values || [];
      const cs = codes(LETTERS, 2, options.length, rand, taken);
      q.options = options.map((value, i) => ({ code: cs[i], value }));
    } else q.code = codes(LETTERS, 2, 1, rand, taken)[0];
    questions.push(q);
  }
  for (const f of episodeFields) if (!drop.includes(f.key) && f.type !== 'answer') skipped.push(f.key);
  const personCodes = codes(MIXED, 3, people.length + others.length, rand);
  // Who left: nobody, each person, each pair (up to maxOut), and "can't find it" (who: null).
  const sets = [[]];
  for (let i = 0; i < people.length; i++) {
    sets.push([people[i]]);
    if (maxOut >= 2) for (let j = i + 1; j < people.length; j++) sets.push([people[i], people[j]]);
  }
  sets.sort((a, b) => a.length - b.length);
  const anchorCodes = codes(MIXED, 5, sets.length + 1, rand);
  return {
    run: pick(MIXED, 6, rand),
    people: people.map((name, i) => ({ code: personCodes[i], name })),
    questions,
    anchors: [...sets.map((who, i) => ({ code: anchorCodes[i], who })), { code: anchorCodes[sets.length], who: null }],
    skipped,
    others: others.map((name, i) => ({ code: personCodes[people.length + i], name })),
    story: !!story,
  };
}

/**
 * The book for a few statements about one episode, each true or not (a fix to its results: src/lib/server/result-fixes.ts): nobody is asked
 * about by code, so the answer is only the episode's own. `claims`: [{ id, text }]; read back, `episode[id]` is yes, no or unknown.
 */
function makeClaims({ claims = [], rand = Math.random }) {
  if (!claims.length) throw new Error('answer-codes: nothing to ask');
  const cs = codes(LETTERS, 2, claims.length, rand, new Set(['EP']));
  const [found, none] = codes(MIXED, 5, 2, rand);
  return {
    run: pick(MIXED, 6, rand),
    people: [],
    others: [],
    questions: claims.map((c, i) => ({ key: c.id, of: 'episode', as: 'answer', text: String(c.text).replace(/\s+/g, ' ').trim(), code: cs[i] })),
    anchors: [{ code: found, who: [] }, { code: none, who: null }],
    skipped: [],
    story: false,
    claims: true,
  };
}

/** How long one link's answer may be. 6 people by 27 questions (707 characters) is proven on a phone; at 1,250 ChatGPT broke one
 *  link in two with stray spaces, and 3,150 it wrote as text instead of a link (2026-12-15). */
const PART_MAX = 800;

/**
 * An episode's questions in as many links as it takes: [{ kind, people }], in the order they're asked.
 *   whole   everything at once, when it fits in one
 *   who     who went home and how, about everyone still in (a big cast's first)
 *   group   the whole checklist for these people, the rest named only for who someone voted for
 * Pure, and the same for the same cast, so whoever on the couch asks for the next part gets the same one.
 */
function planParts({ checklist = [], people = [], max = PART_MAX }) {
  const each = checklist.reduce((n, f) => n + ({ answer: 4, count: 2, person: 7, choice: 1 }[carriedAs(f)] || 0), 4);
  if (people.length * each <= max) return [{ kind: 'whole', people }];
  const size = Math.max(2, Math.floor(max / each));
  const groups = Math.ceil(people.length / size);
  // Even groups: 22 people by 5 at most is 5, 5, 4, 4, 4, never 5, 5, 5, 5, 2.
  const out = [{ kind: 'who', people }];
  for (let g = 0, at = 0; g < groups; g++) {
    const n = Math.ceil((people.length - at) / (groups - g));
    out.push({ kind: 'group', people: people.slice(at, at + n) });
    at += n;
  }
  return out;
}

const example = (book) => book.people[0].code;

/**
 * One question's line in the question's text. Every yes-or-no is answered, u when it can't be told. Tried against this and put back
 * (2026-12-16, scripts/dev-test/answer-link-trial.js): leaving out what can't be told made the address half as long and ChatGPT look less
 * (1 thing that happened where it found 6 to 11, 3 times in 7); and a line telling it to take out any space changed nothing (2 broken in
 * 12, against 1 in 9). The space is its own slip, so it's mended on our side (mendAddress).
 */
function questionLine(q, book) {
  if (q.as === 'answer') return `${q.code} = ${q.text} (write ${q.code}y for yes, ${q.code}n for no, ${q.code}u if you couldn't establish it either way${q.of === 'person' ? ': one of the three for EVERY person' : ''})`;
  if (q.as === 'count') return `${q.code} = ${q.text} (write ${q.code} then the number, like ${q.code}2; leave it out if unknown or it doesn't apply)`;
  if (q.as === 'person') return `${q.code} = ${q.text} (write ${q.code}- then that person's code, like ${q.code}-${example(book)}; once for each, if there was more than one; leave it out if unknown)`;
  // How someone left goes with every "left": on a phone ChatGPT marked two people as leaving and said how for neither
  // (2026-12-14), because the line only said it could be left out.
  if (q.key === 'exitMethod') return `${q.text} For EVERY person you marked as leaving, also write one of: ${q.options.map((o) => `${o.code} = ${o.value}`).join('; ')} (nothing for someone who stayed)`;
  return `${q.text} One of: ${q.options.map((o) => `${o.code} = ${o.value}`).join('; ')} (leave it out if it doesn't apply)`;
}

/**
 * The question's whole text, parked for ChatGPT to read. It names the app only in the link's words: the one line that
 * points ChatGPT here says nothing about it (src/lib/ai-brief.ts briefLine).
 *
 *   show, season, episode   what to search for ("Survivor", 51, 10); `episodeWords` is how the reply names it ("Episode 10")
 *   origin                  where the link comes back to (https://www.gameyourshow.com)
 *   sites                   the show's research sites (shows.research_domains), named as where to start
 *   pages                   pages about this very episode to read first: [{ url, what }] (a show's own sources:
 *                           src/lib/game/sources pagesFor)
 *   cast                    who's in the season, when only the write-up is asked: which country's version it is
 *   called                  what the show calls people, where it isn't their first name ({ "Danny Kilby": "Kilby" }: cast-listed.js)
 */
function buildQuestion(book, { show, season, episode, episodeWords = `Episode ${episode}`, origin, sites = [], pages = [], about = '', cast = [], called = {} }) {
  const address = (a) => `${origin}/?r=${book.run}-${a.code}`;
  if (book.claims) return claimsQuestion(book, { show, season, episode, episodeWords, address, sites, pages });
  if (!book.questions.length) return storyQuestion(book, { show, season, episode, episodeWords, address, sites, pages, about, cast: listed(cast, called) });
  const mine = book.questions.filter((q) => q.of === 'person');
  const theirs = book.questions.filter((q) => q.of === 'episode');
  const by = (n) => book.anchors.filter((a) => a.who && a.who.length === n);
  const nobody = book.anchors.find((a) => a.who && !a.who.length);
  const none = book.anchors.find((a) => a.who === null);
  const [p0, p1 = p0] = book.people.map((p) => p.code);
  const part = book.others.length > 0;
  const line = (p) => `${p.code} = ${listedAs(p.name, called[p.name])}`;
  return [
    `Search the web for ${show} season ${season}, episode ${episode}, and answer a fixed checklist about ${part ? `these ${book.people.length} people: ${listed(book.people.map((p) => p.name), called).join(', ')}` : 'every person still in the game'}.`,
    '',
    'RULES, in order of importance:',
    '1. SEARCH. Do not answer from memory. Every answer must come from a page you actually read in this conversation.',
    '2. Answer every yes-or-no question for every person: y, n, or the u form when you could not establish it either way. Never guess.',
    '3. EVERY PERSON GETS AN ENTRY, in the order given.',
    ...pages.map((p) => `Read this page first, if it's there: ${p.url} (${p.what}).`),
    ...(sites.length ? [`${pages.length ? 'Then these sites' : 'Start with these sites'}, which cover this show episode by episode: ${sites.join(', ')}. Then search anywhere else that covers this exact episode.`] : []),
    '',
    book.story
      ? 'Write nothing about what happened in your reply itself: no names and no words about the episode, only the two lines below. The codes are safe to write: use every one that applies, the ones for leaving the game included.'
      : 'The person asking has NOT watched the episode, so answer in codes only: no names and no words about what happened, in your reply or while you work. The codes themselves are safe to write: use every one that applies, the ones for leaving the game included.',
    '',
    `Write the whole answer as ONE piece of text with no spaces, in this form: each person's code, an underscore, their answers with commas between; people joined by full stops. Every person gets an answer to every yes-or-no question.`,
    `For example: ${theirs.length ? 'EP_CODEy,CODEn.' : ''}${p0}_CODEy,CODEn,CODE2.${p1}_CODEn,CODEn`,
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Found ${episodeWords}'s results with high confidence.`,
    '## [Tap here to send the results back to Game Your Show](THE ADDRESS)',
    '',
    `THE ADDRESS is made in ${book.story ? 'three' : 'two'} steps:`,
    '1. From the list "Who left" at the very end, take the ONE address beside the answer that matches who left the game in this episode, copied exactly.',
    '2. Straight after it write &a= and then your answer text, with nothing else added.',
    ...(book.story ? [`3. Straight after that write &h= and a headline, then &s= and a summary. ${STORY}`] : []),
    '',
    `Say "with high confidence" only when at least two pages you read agree; if just one does, the first line is: Found ${episodeWords}'s results.`,
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find ${episodeWords}'s results yet." and "## [Tap here to go back](the last address in the list)".`,
    '',
    'People:',
    ...book.people.map(line),
    ...(part ? ['', 'Others still in the game. They get NO entry of their own: use their code only to say who someone voted for.', ...book.others.map(line)] : []),
    '',
    'About each person:',
    ...mine.map((q) => questionLine(q, book)),
    ...(theirs.length ? ['', 'About the episode itself (after EP_):', ...theirs.map((q) => questionLine(q, book))] : []),
    '',
    part ? 'Who left, out of THESE people only (step 1 of THE ADDRESS). One of them left:' : 'Who left (step 1 of THE ADDRESS). One person left:',
    ...by(1).map((a) => `${a.who[0]}: ${address(a)}`),
    ...(by(2).length ? ['', part ? 'Two of them left:' : 'Two people left:', ...by(2).map((a) => `${a.who.join(' and ')}: ${address(a)}`)] : []),
    '',
    `${part ? `None of these ${book.people.length} people left in this episode (whether or not anyone else did)` : 'Nobody left in this episode'}: ${address(nobody)}`,
    `You can't find a page about this exact episode: ${address(none)}`,
  ].join('\n');
}

/** The question for a few statements: two addresses, found or not, and a yes, no or can't tell for each after the first. */
function claimsQuestion(book, { show, season, episode, episodeWords, address, sites, pages }) {
  const found = book.anchors.find((a) => a.who !== null);
  const none = book.anchors.find((a) => a.who === null);
  const [a, b = a] = book.questions;
  return [
    `Search the web for ${show} season ${season}, episode ${episode}, and say whether each statement below is true of that exact episode.`,
    '',
    'RULES, in order of importance:',
    '1. SEARCH. Do not answer from memory. Every answer must come from a page about this exact episode that you read in this conversation.',
    '2. y when a page says it happened, n when a page tells what happened and this is not it, u when you could not establish it either way. Never guess: u is a good answer.',
    '3. Some of these are on record and some are what someone watching says instead. Either may be mistaken.',
    ...pages.map((p) => `Read this page first, if it's there: ${p.url}${p.what ? ` (${p.what})` : ''}.`),
    ...(sites.length ? [`Start with these sites, which cover this show episode by episode: ${sites.join(', ')}. Then search anywhere else that covers it.`] : []),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Checked ${episodeWords}.`,
    '## [Tap here to send the answer back to Game Your Show](THE ADDRESS)',
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${address(found)}`,
    `2. Straight after it write &a=EP_ and then your answers with commas between and no spaces, each code followed by y, n or u. For example: &a=EP_${a.code}y${b === a ? '' : `,${b.code}n`}`,
    '',
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find ${episodeWords} yet." and "## [Tap here to go back](${address(none)})".`,
    '',
    'Statements:',
    ...book.questions.map((q) => `${q.code} = ${q.text}`),
  ].join('\n');
}

/** How the write-up is written into an address: what it says, and the only characters it may use. */
const STORY =
  'The headline is one line of 45 characters or fewer, in the past tense: who left and how, or the biggest moment if nobody did. The summary is two or three plain sentences in the past tense: the main things that happened in this episode, and who left or won anything, if anyone did; say how they left, but leave out vote counts. Write both in plain English letters and digits with an underscore for every space, ~ for an apostrophe, a full stop at the end of each sentence and commas where they belong, and no other characters at all. For example: &h=Sam_was_voted_out_in_a_blindside&s=Sam~s_plan_fell_apart_at_the_challenge,_and_the_others_turned_on_him._He_was_voted_out_that_night.';

/** The question when only the write-up is wanted: two addresses, found or not, and the words after the first. */
function storyQuestion(book, { show, season, episode, episodeWords, address, sites, pages, about, cast }) {
  const found = book.anchors.find((a) => a.who !== null);
  const none = book.anchors.find((a) => a.who === null);
  return [
    `Search the web for what happened in ${show} season ${season}, episode ${episode}${about ? ` (${about})` : ''}.`,
    '',
    'Do not answer from memory: everything must come from a page about this exact episode that you read in this conversation.',
    ...(cast.length ? [`Who's in this season: ${cast.join(', ')}. Other countries' versions can share its name and number: a page about different people is about another one, so don't use it.`] : []),
    ...pages.map((p) => `Read this page first, if it's there: ${p.url} (${p.what}).`),
    ...(sites.length ? [`Start with these sites, which cover this show episode by episode: ${sites.join(', ')}. Then search anywhere else that covers it.`] : []),
    '',
    'Then reply with ONLY these two lines and nothing else (no names and no words about the episode outside the address):',
    `Found ${episodeWords}'s recap.`,
    '## [Tap here to send the recap back to Game Your Show](THE ADDRESS)',
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${address(found)}`,
    `2. Straight after it write &h= and a headline, then &s= and a summary. ${STORY}`,
    '',
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find ${episodeWords} yet." and "## [Tap here to go back](${address(none)})".`,
  ].join('\n');
}

/**
 * ChatGPT's whole reply, copied, as the address it meant: a space or a line break in the middle of one cuts the link short there, and the
 * rest is still in the words. Null when there's no address of ours in it.
 */
function mendAddress(text) {
  const at = /\?r=[A-Z0-9]{4,16}\s*-/.exec(String(text || ''));
  if (!at) return null;
  return text.slice(at.index).replace(/\\(?=[&_])/g, '').replace(/\s+/g, '').replace(/[)\]`"'].*$/, '');
}

/** Words written into an address (&h=, &s=), as they read: null when there are none. */
function storyWords(text, key) {
  const m = new RegExp(`[?&]${key}=([^&#\\s)]+)`).exec(text);
  if (!m) return null;
  let t = m[1];
  try {
    t = decodeURIComponent(t);
  } catch {
    /* read as written */
  }
  t = t.replace(/[_+]+/g, ' ').replace(/~/g, '’').replace(/\s+/g, ' ').trim();
  return t || null;
}

/**
 * An address ChatGPT's link opened, read back with its book. Never throws.
 *
 *   ok        the answer can be used (found, whole, and its two halves agree on who left)
 *   found     false when ChatGPT said it couldn't find the episode
 *   refused   why it can't be used, in a word: 'not-ours' (no such ask in it), 'part' (people or the answer missing),
 *             'mixed-up' (the two halves disagree on who left)
 *   people    each person's answers by field key (a yes-or-no nobody answered reads 'unknown')
 *   episode   the episode's own answers
 *   repeats   a person question answered more than once, beyond the first: [{ name, key, value }] (two votes in an episode)
 *   story     the write-up, when it was asked: { headline, summary } (each null when it isn't there), else null. A whole
 *             answer with no write-up is still `ok`: the codes are what score
 *   problems  what couldn't be read, for whoever looks
 */
function readAnswer(book, address) {
  // A copied link can carry markdown's escapes (\&) and whatever followed it.
  const text = String(address || '').replace(/\\([&_#?=.~-])/g, '$1');
  const problems = [];
  const story = book.story ? { headline: storyWords(text, 'h'), summary: storyWords(text, 's') } : null;
  const out = { ok: false, found: true, refused: null, people: [], episode: {}, repeats: [], story, problems };
  const r = new RegExp(`[?&]r=${book.run}-([A-Z0-9]+)`).exec(text);
  if (!r) return { ...out, found: false, refused: 'not-ours', problems: ['not an address from this question'] };
  const anchor = book.anchors.find((a) => a.code === r[1]);
  if (!anchor) return { ...out, found: false, refused: 'not-ours', problems: [`no such who-left code: ${r[1]}`] };
  if (anchor.who === null) return { ...out, found: false };
  // The write-up alone: there is nothing else to read.
  if (!book.questions.length) return story && story.summary ? { ...out, ok: true } : { ...out, refused: 'part', problems: ['the address has no write-up in it'] };
  const a = /[?&#]a=([A-Za-z0-9._,\-%]+)/.exec(text);
  if (!a) return { ...out, refused: 'part', problems: ['the address has no answers after it'] };
  let body = a[1];
  try {
    body = decodeURIComponent(body);
  } catch {
    /* read as written */
  }

  const blank = (of) => Object.fromEntries(book.questions.filter((q) => q.of === of).map((q) => [q.key, q.as === 'answer' ? 'unknown' : null]));
  const byCode = new Map();
  for (const q of book.questions) {
    if (q.options) for (const o of q.options) byCode.set(o.code, { q, value: o.value });
    else byCode.set(q.code, { q });
  }
  const nameOf = new Map([...book.people, ...(book.others || [])].map((p) => [p.code, p.name]));
  const people = new Map(book.people.map((p) => [p.code, { name: p.name, ...blank('person') }]));
  const episode = blank('episode');
  const seen = new Set();
  const answered = new Map(); // person code → the yes-or-no keys answered

  for (const part of body.split('.').filter(Boolean)) {
    const cut = part.indexOf('_');
    const who = (cut < 0 ? part : part.slice(0, cut)).toUpperCase();
    const target = who === 'EP' ? episode : people.get(who);
    if (!target) {
      problems.push(`no such person: ${who}`);
      continue;
    }
    seen.add(who);
    const got = answered.get(who) || new Set();
    answered.set(who, got);
    // A list, worked through from the front: codes run together ("JSySN" for "JSy,SN") are put back as two.
    const toks = (cut < 0 ? '' : part.slice(cut + 1)).split(',').filter((t) => t && t !== '0');
    while (toks.length) {
      const tok = toks.shift();
      // A code in the wrong case ("Dxn" for "DXn", seen in long answers) is still that code.
      const hit = byCode.get(tok.slice(0, 2).toUpperCase());
      if (!hit || (who === 'EP') !== (hit.q.of === 'episode')) {
        problems.push(`${who}: no such code ${tok}`);
        continue;
      }
      const { q } = hit;
      let tail = tok.slice(2);
      // A missing comma (seen 2026-12-15: the one answer that mattered, who left, was lost and the whole reply refused): what this
      // code takes is read, and what's after it is a code of its own when it's one of ours.
      const takes = q.as === 'choice' ? /^/ : q.as === 'answer' ? /^[ynu]/ : q.as === 'count' ? /^\d+(p\d+)?/ : /^-?[A-Z0-9]{3}/;
      const own = takes.exec(tail);
      const after = own ? tail.slice(own[0].length) : '';
      const next = after.length >= 2 ? byCode.get(after.slice(0, 2)) : null;
      if (next && (who === 'EP') === (next.q.of === 'episode')) {
        toks.unshift(after);
        tail = own[0];
      }
      if (q.as === 'choice') target[q.key] = hit.value;
      else if (q.as === 'answer') {
        if (tail === 'y' || tail === 'n' || tail === 'u') {
          target[q.key] = tail === 'y' ? 'yes' : tail === 'n' ? 'no' : 'unknown';
          got.add(q.key);
        } else problems.push(`${who}: ${tok} isn't y, n or u`);
      } else if (q.as === 'count') {
        if (/^\d+(p\d+)?$/.test(tail)) target[q.key] = Number(tail.replace('p', '.'));
        else problems.push(`${who}: ${tok} has no number`);
      } else {
        const other = nameOf.get(tail.replace(/^-/, ''));
        if (!other) problems.push(`${who}: ${tok} names nobody`);
        else if (target[q.key] == null) target[q.key] = other;
        else if (target[q.key] !== other) out.repeats.push({ name: target.name, key: q.key, value: other });
      }
    }
  }

  const missing = book.people.filter((p) => !seen.has(p.code));
  for (const p of missing) problems.push(`no entry for ${p.code}`);
  const yesNo = book.questions.filter((q) => q.of === 'person' && q.as === 'answer').length;
  const unanswered = book.people.reduce((n, p) => n + (seen.has(p.code) ? yesNo - (answered.get(p.code) || new Set()).size : 0), 0);
  if (unanswered) problems.push(`${unanswered} yes-or-no answers left out (read as couldn't tell)`);
  const result = { ...out, people: [...people.values()], episode };
  if (missing.length) return { ...result, refused: 'part' };
  // Left, but not how: usable (who left is the fact that scores), and said, so whoever reads it knows to ask how.
  if (book.questions.some((q) => q.key === 'exitMethod')) for (const p of result.people) if (p.leftTheGame === 'yes' && p.exitMethod == null) problems.push(`${p.name} left, but the answer doesn't say how`);

  // The cross-check: who the address says left, picked by name, against who the answers say left.
  const leftKey = book.questions.find((q) => q.key === 'leftTheGame');
  if (leftKey) {
    const picked = [...anchor.who].sort();
    // Picked by name, and the answers don't say either way: that's no contradiction, only one half left out.
    for (const p of result.people) if (p.leftTheGame === 'unknown' && picked.includes(p.name)) p.leftTheGame = 'yes';
    const coded = result.people.filter((p) => p.leftTheGame === 'yes').map((p) => p.name).sort();
    if (JSON.stringify(coded) !== JSON.stringify(picked)) {
      problems.push(`the address says ${picked.join(' and ') || 'nobody'} left; the answers say ${coded.join(' and ') || 'nobody'}`);
      // `clash`: who it says both about. Someone comparing it with what's in can decide; nobody else's answer is in doubt.
      return { ...result, refused: 'mixed-up', clash: [...new Set([...coded, ...picked])].filter((name) => coded.includes(name) !== picked.includes(name)) };
    }
  }
  return { ...result, ok: true };
}

/**
 * A read answer as the research JSON every other check takes (db/episode-research.js researchFromPaste): each person's
 * checklist entry, with what a code can't carry left empty. `confidence` is one word for the whole answer: codes carry none
 * a person.
 */
function toPayload(read, { checklist, episodeFields = [], confidence = 'medium' }) {
  const empty = (f) => (f.type === 'stringList' ? [] : f.type === 'answer' ? 'unknown' : f.nullable ? null : f.type === 'string' ? '' : null);
  return {
    episodeTitle: null,
    airDate: null,
    nextEpisode: null,
    summary: '',
    ...Object.fromEntries(episodeFields.map((f) => [f.key, f.key in read.episode ? read.episode[f.key] : empty(f)])),
    // What was answered about the episode beyond the format's own fields (whether the game has merged).
    ...read.episode,
    rulesNote: null,
    castaways: read.people.map((p) =>
      Object.fromEntries(checklist.map((f) => [f.key, f.key === 'name' ? p.name : f.key === 'confidence' ? confidence : f.key in p ? p[f.key] : empty(f)]))
    ),
  };
}

module.exports = { carriedAs, planParts, makeBook, makeClaims, buildQuestion, mendAddress, readAnswer, toPayload };
