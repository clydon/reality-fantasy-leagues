// "Will we see it?" asked of ChatGPT (docs/PLAN-story-games.md), in the app's one way: the answer is the address of the link it writes (answer-codes.js, which hands a book of these on to here).
// Three questions, each tried for real on ChatGPT's own website (scripts/dev-test/story-ask-trial.js, story-one-trial.js and story-write-trial.js, 2026-12-26), whose words these are:
//
//   makeSee    an episode's yes or no's, all at once:  ?r=<run>-<found>&a=QQy,RRn,TTu&w=QQ_a_few_words_of_why.RR_...
//              Of 104 answers one was wrong; a third it said it couldn't tell. What did it: "n = it didn't, and you can say what happened INSTEAD". Told to comb the transcript for all of
//              them at once it got worse (4 wrong in 16), so it isn't.
//   makeOne    one of them alone, its transcript first: it picks one of three whole addresses, so there's nothing to write and nothing to break. It found all eight of the older shows'
//              leftovers that could be checked.
//   makeRecord an episode's again, from our own write-up and results of it alone, nothing looked up: the same address, and for `w` the number of the line each is in (game: PLAN-story-games.md)
//   makeFive   write an episode's five:  ?r=<run>-<found>&q=Does_Turk_mention_food.Does_...
//
// `why` is asked for only where nothing later's out: once it explained an answer with something from three episodes on. Our own bot reads a reply's words and not where its links go, so for it
// (`plain`) the address is asked for as a line of code: the same string.
//
// Plain CommonJS, pure; `rand` (0 to 1) is handed in. tests/story-codes.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { LETTERS, MIXED, pick, codes } = require('./codes.js');

const base = (rand, kind, more) => ({ run: pick(MIXED, 6, rand), people: [], others: [], skipped: [], story: false, see: kind, ...more });
const tidy = (s) => String(s).replace(/\s+/g, ' ').trim();

/** All of an episode's that are still open. items: [{ id, text }], each as it's asked ("Does Snape turn up?"). */
function makeSee({ items = [], why = false, rand = Math.random }) {
  if (!items.length) throw new Error('story-codes: nothing to ask');
  const cs = codes(LETTERS, 2, items.length, rand, new Set(['EP']));
  const [found, none] = codes(MIXED, 5, 2, rand);
  return base(rand, 'all', {
    why: !!why,
    questions: items.map((x, i) => ({ key: x.id, of: 'episode', as: 'answer', text: tidy(x.text), code: cs[i] })),
    anchors: [{ code: found, who: [] }, { code: none, who: null }],
  });
}
/** All of them again, of what we have on the episode ourselves and nothing else: `lines`, numbered, and the one each answer's in. */
function makeRecord({ items = [], rand = Math.random }) {
  return { ...makeSee({ items, why: true, rand }), see: 'record' };
}
/** One alone. */
function makeOne({ item, rand = Math.random }) {
  const [yes, no, unknown] = codes(MIXED, 5, 3, rand);
  return base(rand, 'one', { questions: [{ key: item.id, of: 'episode', as: 'answer', text: tidy(item.text) }], anchors: [{ code: yes, says: 'yes' }, { code: no, says: 'no' }, { code: unknown, says: 'unknown' }] });
}
/** An episode's five, to be written; `many`: how many are asked for, where more are than are kept. */
function makeFive({ rand = Math.random, many } = {}) {
  const [found, none] = codes(MIXED, 5, 2, rand);
  return base(rand, 'five', { ...(many ? { many } : {}), questions: [{ key: 'five', of: 'episode', as: 'words' }], anchors: [{ code: found, who: [] }, { code: none, who: null }] });
}

const linkLine = (words, plain) => (plain ? '`THE ADDRESS` (as a line of code, not a link)' : `## [${words}](THE ADDRESS)`);
const numbered = (rules) => rules.map((r, i) => `${i + 1}. ${r}`);

/**
 * The question's whole text.
 *   show, season, episode   what to search for
 *   origin                  where the link comes back to (https://www.gameyourshow.com/r)
 *   plain                   for our own bot
 *   five: who (the cast's names, the main ones), aired (it's been out: it may know what happens and mustn't let on), book (null: there's none; false: there's one they haven't read; true: ask
 *         about it), had (questions this show's been asked lately, so they aren't asked again)
 */
function storyQuestion(book, o) {
  const at = (a) => `${o.origin}/?r=${book.run}-${a.code}`;
  if (book.see === 'one') return oneQuestion(book, o, at);
  if (book.see === 'five') return fiveQuestion(book, o, at);
  if (book.see === 'record') return recordQuestion(book, o, at);
  const [found, none] = [book.anchors.find((a) => a.who !== null), book.anchors.find((a) => a.who === null)];
  const [a, b = a] = book.questions;
  return [
    `Search the web for ${o.show} season ${o.season}, episode ${o.episode}, and settle what some friends asked about it before they watched.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      "SEARCH. Do not answer from memory. Every answer must come from a page about this exact episode that you read in this conversation: its page on the show's own wiki, a recap, a transcript.",
      "y = it happened, and a page says so. n = it didn't, and you can say what happened INSTEAD; or it's so big that every full recap would have it, and you read two that don't. u = you can't tell. A thing no page mentions is u, not n: recaps leave things out.",
      `ONLY episode ${o.episode}. Pages often cover several episodes, or the book: something from any other one is not an answer, and telling the friends about it would spoil it for them.`,
      'Never guess. u is a good answer.',
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Checked Episode ${o.episode}.`,
    linkLine('Tap here to send the answers back to Game Your Show', o.plain),
    '',
    `THE ADDRESS is made in ${book.why ? 'three' : 'two'} steps:`,
    `1. Copy this exactly: ${at(found)}`,
    `2. Straight after it write &a= and then your answers with commas between and no spaces, each code followed by its letter, every code once. For example: &a=${a.code}y${b === a ? '' : `,${b.code}n`}`,
    ...(book.why
      ? [`3. Straight after that write &w= and, for each one you answered y or n, its code, an underscore, and what happened in eight words or fewer. An underscore for each space, a full stop between one and the next, and only letters and digits otherwise. For example: &w=${a.code}_he_says_it_at_breakfast${b === a ? '' : `.${b.code}_nobody_leaves_the_house`}`]
      : []),
    '',
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find Episode ${o.episode} yet." and "${o.plain ? `\`${at(none)}\`` : `## [Tap here to go back](${at(none)})`}".`,
    '',
    'What to settle:',
    ...book.questions.map((q) => `${q.code} = ${q.text}`),
  ].join('\n');
}
/** From our own write-up and results of it, `lines`: nothing's looked up, so nothing from any other episode can come into it. */
function recordQuestion(book, o, at) {
  const [found] = book.anchors;
  const [a, b = a] = book.questions;
  return [
    'Below is what is written down about one episode of a programme, a line each. Settle some yes-or-no questions about it from those lines and NOTHING else.',
    '',
    'RULES, in order of importance:',
    ...numbered([
      'Use only the lines. Do not search the web, and do not use anything you know about this programme or these people.',
      "y = a line says it happened. n = a line shows it didn't: it says what happened INSTEAD, or it lists everybody who did it and they aren't there. u = the lines don't say.",
      'What the lines leave out is u, not n. Never guess. u is a good answer.',
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    'Settled.',
    linkLine('Tap here to send the answers back', o.plain),
    '',
    'THE ADDRESS is made in three steps:',
    `1. Copy this exactly: ${at(found)}`,
    `2. Straight after it write &a= and then your answers with commas between and no spaces, each code followed by its letter, every code once. For example: &a=${a.code}y${b === a ? '' : `,${b.code}n`}`,
    `3. Straight after that write &w= and, for each one you answered y or n, its code, an underscore, and the number of the line it's in, with a full stop between one and the next. For example: &w=${a.code}_1${b === a ? '' : `.${b.code}_2`}`,
    '',
    'THE LINES',
    ...o.lines.map((l, i) => `${i + 1}. ${tidy(l)}`),
    '',
    'WHAT TO SETTLE',
    ...book.questions.map((q) => `${q.code} = ${q.text}`),
  ].join('\n');
}
function oneQuestion(book, o, at) {
  const says = (k) => at(book.anchors.find((a) => a.says === k));
  const line = (k, words) => (o.plain ? `\`${says(k)}\`` : `## [${words}](${says(k)})`);
  return [
    `Search the web for ${o.show} season ${o.season}, episode ${o.episode}, and find out ONE thing about it: ${book.questions[0].text}`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      "SEARCH, and read whole pages. Look for this episode's transcript first, then its page on the show's own wiki, then full recaps. Do not answer from memory.",
      `ONLY episode ${o.episode}. A page can cover several episodes, or the book: something from any other one is not an answer.`,
      "YES when a page shows it happened. NO when it is something said out loud and the transcript leaves it out, or when a page says otherwise. A transcript can't show what is only seen (somebody eating, dropping or wearing something, who is in the background): unless a page describes it, you can't tell. Never guess.",
    ]),
    '',
    'Then reply with ONLY one of these three lines, copied exactly, and nothing else. They all read the same on purpose: the person asking sees the answer in the app.',
    `If yes: ${line('yes', 'Tap here to send the answer back to Game Your Show')}`,
    `If no: ${line('no', 'Tap here to send the answer back to Game Your Show')}`,
    `If you can't tell: ${line('unknown', 'Tap here to send the answer back to Game Your Show')}`,
  ].join('\n');
}
function fiveQuestion(book, o, at) {
  const [found, none] = [book.anchors.find((a) => a.who !== null), book.anchors.find((a) => a.who === null)];
  const before = o.episode > 1 ? `what has happened up to episode ${o.episode - 1}, and for what this show does again and again` : 'what this show is about and who is in it';
  return [
    `Some friends are about to watch ${o.show}, season ${o.season}, episode ${o.episode}. Write five yes-or-no questions for them to answer before they watch.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      `Search for ${before}. ${o.aired ? `Do NOT read about episode ${o.episode} or anything after it. You may already know what happens: do not use it, and do not ask anything somebody would only think to ask if they knew.` : 'Nobody has seen this one, so nobody knows.'}`,
      ...(o.book === null || o.book === undefined ? [] : [o.book ? 'There is a book: you may use what is in it, and the friends know that.' : 'If there is a book, these friends have not read it: ask nothing you only know from the book, and name nobody who has not been on screen yet.']),
      'Each asks ONE thing that somebody watching could point at when it happens. Never an opinion (kind, funny, jealous, closer), never two things in one question, never a thing that is certain or that could not happen.',
      'The first three are big enough that a recap would mention them. The last two are small things they would only catch by watching: something said, eaten, dropped, worn, a habit of somebody\'s.',
      `Eleven words or fewer, in plain words, each starting with Does or Do.${o.who && o.who.length ? ` Name somebody in most of them: ${o.who.slice(0, 12).join(', ')}.` : ''}`,
      ...(o.had && o.had.length ? [`They have been asked these lately, so ask something else: ${o.had.slice(0, 15).join(' ')}`] : []),
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Five questions for Episode ${o.episode}.`,
    linkLine('Tap here to send them to Game Your Show', o.plain),
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${at(found)}`,
    '2. Straight after it write &q= and the five questions in order: an underscore for each space, one full stop between a question and the next, no question marks, and only letters, digits and underscores otherwise (write J.D. as JD and Dr. Cox as Dr_Cox).',
    '',
    `If you can't find this show, the two lines are: "I couldn't find it." and "${o.plain ? `\`${at(none)}\`` : `## [Tap here to go back](${at(none)})`}".`,
  ].join('\n');
}

/**
 * The same, from our own notes and nothing else (docs/PLAN-story-games.md, "A writer that can't know"): what's been so far, every name in it changed (game/story-notes.ts notesOf), and no word of
 * which show it is, which season, or how far on. It's asked for more than are kept, each with the line it grew from and what happens in it by its code, so code can hold it to them.
 *   notes: { lines: [{ text }], still, gone, how, happens: [{ code, words }], story }, had: what's been asked lately, in the notes' own names
 */
function notesQuestion(book, notes, o) {
  const at = (a) => `${o.origin}/?r=${book.run}-${a.code}`;
  // (No way to say it couldn't: offered one, it took it. 2026-12-26.)
  const found = book.anchors.find((a) => a.who !== null);
  // (Shown with what's on the short list for any show, so the example leans on nothing in the notes.)
  const some = notes.happens.filter((h) => !h.id).slice(0, 2);
  const eg = (h, i) => `${i + 1}_${h.code}_Does_${notes.still[i] || 'somebody'}_${h.words.replace(/ /g, '_')}`;
  return [
    `Some friends follow a ${notes.story ? 'drama' : 'programme'} together, and are about to watch the next episode. Write ${book.many || 10} yes-or-no questions for them to answer first, using ONLY the notes below.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      "Use NOTHING but the notes. Do not search the web. Every name in them has been changed on purpose: do not work out what it is, and do not use anything you know. Nobody knows what happens next, and nor do you.",
      'Each grows out of ONE numbered line: something left open, a run that could end, two people at odds, somebody in trouble.',
      "Each asks ONE thing that might or might not happen in the NEXT episode, big enough that any write-up of it would say so. Never what's certain, never an opinion, never a thing said, worn, eaten or felt, and nothing about later on.",
      `${notes.story ? '' : 'Most of them are about what these people are there for: who wins, who goes, who is in danger, what somebody gets or uses. No more than two are about anything else. '}Half should be likelier to happen than not (somebody doing again what they have done most times), and half likelier not to.`,
      'Name only people and things in the notes, and only people who are still in it. What happens must be something in the notes, or on the SHORT LIST. Different people, and different things.',
      'Eleven words or fewer, in plain words with none left out (the, a), each starting with Does or Do.',
      ...(o.had && o.had.length ? [`They've been asked these lately, so ask something else: ${o.had.slice(0, 15).join(' ')}`] : []),
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    'Questions for the next one.',
    linkLine('Tap here to send them back', o.plain),
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${at(found)}`,
    `2. Straight after it write &q= and the questions. Each one is its line's number, an underscore, the code of what happens from the SHORT LIST (XX if it isn't on it), an underscore, then its words with an underscore for each space. One full stop between a question and the next, no question marks, and only letters, digits and underscores otherwise. For example: &q=${some.map(eg).join('.')}`,
    '',
    'Everything you need is here, so always write them: these are only for fun, and a guess at what might happen is all they are.',
    '',
    'THE NOTES',
    `Still in it: ${notes.still.join(', ') || 'nobody named yet'}.`,
    ...(notes.gone.length ? [`Gone: ${notes.gone.join(', ')}.`] : []),
    ...(notes.how.length ? [`How it goes: ${notes.how.join('. ')}.`] : []),
    ...notes.lines.map((l, i) => `${i + 1}. ${l.text}`),
    '',
    'THE SHORT LIST',
    ...notes.happens.map((h) => `${h.code} = ${h.words}`),
  ].join('\n');
}

/**
 * An address ChatGPT wrote, read back with its book, in the shape answer-codes.js readAnswer gives: { ok, found, refused, people: [], episode, why, repeats: [], story: null, problems }. Never
 * throws. `episode[id]` is 'yes', 'no' or 'unknown' (one the address lost is unknown: it's only still open); for the five, `episode.five` is their words.
 * What real replies got wrong, forgiven: a space or a line break inside it, "EP_" before the answers (or not), a letter in the wrong case.
 */
function readStory(book, address) {
  const text = String(address || '').replace(/\\([&_#?=.~-])/g, '$1').replace(/[\s​⁠﻿ ]+/g, '');
  const out = { ok: false, found: true, refused: null, people: [], episode: {}, why: {}, repeats: [], story: null, problems: [] };
  const r = new RegExp(`[?&]r=${book.run}-([A-Z0-9]+)`).exec(text);
  const anchor = r && book.anchors.find((a) => a.code === r[1]);
  if (!anchor) return { ...out, found: false, refused: 'not-ours', problems: ['not an address from this question'] };
  if (book.see === 'one') return { ...out, ok: true, episode: { [book.questions[0].key]: anchor.says } };
  if (anchor.who === null) return { ...out, found: false };
  const part = (k) => {
    const m = new RegExp(`[?&#]${k}=([^&#)]*)`).exec(text);
    if (!m) return '';
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  };
  if (book.see === 'five') {
    const five = part('q').split('.').map((q) => q.replace(/[_+]+/g, ' ').trim()).filter(Boolean);
    return five.length ? { ...out, ok: true, episode: { five: five.slice(0, book.many || 8) } } : { ...out, refused: 'part', problems: ['the address has no questions in it'] };
  }
  const byCode = new Map(book.questions.map((q) => [q.code, q.key]));
  const episode = Object.fromEntries(book.questions.map((q) => [q.key, 'unknown']));
  let n = 0;
  for (const tok of part('a').replace(/^EP_/i, '').split(',').filter(Boolean)) {
    const key = byCode.get(tok.slice(0, 2).toUpperCase());
    const says = { y: 'yes', n: 'no', u: 'unknown' }[tok.slice(2, 3).toLowerCase()];
    if (!key || !says) {
      out.problems.push(`no such answer: ${tok}`);
      continue;
    }
    episode[key] = says;
    n++;
  }
  if (!n) return { ...out, episode, refused: 'part', problems: ['the address has no answers after it'] };
  const why = {};
  if (book.why)
    for (const w of part('w').split('.')) {
      const key = byCode.get(w.slice(0, 2).toUpperCase());
      const words = w.slice(2).replace(/[_+]+/g, ' ').trim();
      if (key && words && episode[key] !== 'unknown') why[key] = words.slice(0, 120);
    }
  return { ...out, ok: true, episode, why };
}

module.exports = { makeSee, makeRecord, makeOne, makeFive, storyQuestion, notesQuestion, readStory };
