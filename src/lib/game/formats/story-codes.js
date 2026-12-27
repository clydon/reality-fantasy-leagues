// "What happens next?" settled by ChatGPT (docs/PLAN-story-games.md), in the app's one way: the answer is the address of the link it writes (answer-codes.js, which hands a book of these on to here).
// Two questions, each tried for real on ChatGPT's own website (scripts/dev-test/story-ask-trial.js and story-one-trial.js, 2026-12-26), whose words these are:
//
//   makeSee    an episode's open ones, all at once:  ?r=<run>-<found>&a=QQy,RR3-7,TTu&w=QQ_a_few_words_of_why.RR_...  (one with choices of its own is answered by their numbers)
//              Of 104 answers one was wrong; a third it said it couldn't tell. What did it: "n = it didn't, and you can say what happened INSTEAD". Told to comb the transcript for all of
//              them at once it got worse (4 wrong in 16), so it isn't.
//   makeOne    one of them alone, its transcript first: it picks one of three whole addresses, so there's nothing to write and nothing to break. It found all eight of the older shows'
//              leftovers that could be checked.
//
// `why` is asked for only where nothing later's out: once it explained an answer with something from three episodes on. Our own bot reads a reply's words and not where its links go, so for it
// (`plain`) the address is asked for as a line of code: the same string.
//
// Plain CommonJS, pure; `rand` (0 to 1) is handed in. tests/story-codes.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { LETTERS, MIXED, pick, codes } = require('./codes.js');

const base = (rand, kind, more) => ({ run: pick(MIXED, 6, rand), people: [], others: [], skipped: [], story: false, see: kind, ...more });
const tidy = (s) => String(s).replace(/\s+/g, ' ').trim();

/** All of an episode's that are still open. items: [{ id, text, options? }], each as it's asked ("Does somebody get hurt?"); one with choices of its own ([{ key, label }]) is answered by their numbers. */
function makeSee({ items = [], why = false, rand = Math.random }) {
  if (!items.length) throw new Error('story-codes: nothing to ask');
  const cs = codes(LETTERS, 2, items.length, rand, new Set(['EP']));
  const [found, none] = codes(MIXED, 5, 2, rand);
  return base(rand, 'all', {
    why: !!why,
    questions: items.map((x, i) => ({ key: x.id, of: 'episode', as: 'answer', text: tidy(x.text), code: cs[i], ...(x.options ? { options: x.options.map((o) => ({ key: o.key, label: tidy(o.label) })) } : {}) })),
    anchors: [{ code: found, who: [] }, { code: none, who: null }],
  });
}
/** One alone. */
function makeOne({ item, rand = Math.random }) {
  const [yes, no, unknown] = codes(MIXED, 5, 3, rand);
  return base(rand, 'one', { questions: [{ key: item.id, of: 'episode', as: 'answer', text: tidy(item.text) }], anchors: [{ code: yes, says: 'yes' }, { code: no, says: 'no' }, { code: unknown, says: 'unknown' }] });
}
const linkLine = (words, plain) => (plain ? '`THE ADDRESS` (as a line of code, not a link)' : `## [${words}](THE ADDRESS)`);
const numbered = (rules) => rules.map((r, i) => `${i + 1}. ${r}`);

/** One about the book the show's from: it's this episode set beside the book, which every other rule here keeps out. */
const OF_BOOK = /\bthe book\b|\bchapter\b/i;
const WITH_BOOK = 'The one thing you may use the book for: a question that says "the book" or "chapter" sets THIS episode beside it. Look for a page that compares the two. Say nothing about what comes later in the book.';
/**
 * The question's whole text.
 *   show, season, episode   what to search for
 *   origin                  where the link comes back to (https://www.gameyourshow.com/r)
 *   plain                   for our own bot
 */
function storyQuestion(book, o) {
  const at = (a) => `${o.origin}/?r=${book.run}-${a.code}`;
  if (book.see === 'one') return oneQuestion(book, o, at);
  const [found, none] = [book.anchors.find((a) => a.who !== null), book.anchors.find((a) => a.who === null)];
  const [a, b = a] = book.questions;
  const byNumber = book.questions.some((q) => q.options);
  const ofBook = book.questions.some((q) => OF_BOOK.test(q.text));
  const eg = (q, letter) => (q.options ? '1' : letter);
  return [
    `Search the web for ${o.show} season ${o.season}, episode ${o.episode}, and settle what some friends asked about it before they watched.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      "SEARCH. Do not answer from memory. Every answer must come from a page about this exact episode that you read in this conversation: its page on the show's own wiki, a recap, a transcript.",
      "y = it happened, and a page says so. n = it didn't, and you can say what happened INSTEAD; or it's so big that every full recap would have it, and you read two that don't. u = you can't tell. A thing no page mentions is u, not n: recaps leave things out.",
      ...(byNumber ? ['A question that starts with Who is answered by number, from its own list: 3, or 3-7 where a page says it was both. 0 = nobody, and a page shows it. u = you can\'t tell.'] : []),
      `ONLY episode ${o.episode}. Pages often cover several episodes, or the book: something from any other one is not an answer, and telling the friends about it would spoil it for them.`,
      ...(ofBook ? [WITH_BOOK] : []),
      'Never guess. u is a good answer.',
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Checked Episode ${o.episode}.`,
    linkLine('Tap here to send the answers back to Game Your Show', o.plain),
    '',
    `THE ADDRESS is made in ${book.why ? 'three' : 'two'} steps:`,
    `1. Copy this exactly: ${at(found)}`,
    `2. Straight after it write &a= and then your answers with commas between and no spaces, each code followed by its ${byNumber ? 'letter or its numbers' : 'letter'}, every code once. For example: &a=${a.code}${eg(a, 'y')}${b === a ? '' : `,${b.code}${eg(b, 'n')}`}`,
    ...(book.why
      ? [`3. Straight after that write &w= and, for each one you answered y or n, its code, an underscore, and what happened in eight words or fewer. An underscore for each space, a full stop between one and the next, and only letters and digits otherwise. For example: &w=${a.code}_he_says_it_at_breakfast${b === a ? '' : `.${b.code}_nobody_leaves_the_house`}`]
      : []),
    '',
    `If you can't find a page about this exact episode, the two lines are: "I couldn't find Episode ${o.episode} yet." and "${o.plain ? `\`${at(none)}\`` : `## [Tap here to go back](${at(none)})`}".`,
    '',
    'What to settle:',
    ...book.questions.map((q) => `${q.code} = ${q.text}${q.options ? ` ${q.options.map((x, i) => `${i + 1} ${x.label}`).join(', ')}` : ''}`),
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
      ...(OF_BOOK.test(book.questions[0].text) ? [WITH_BOOK] : []),
      "YES when a page shows it happened. NO when it is something said out loud and the transcript leaves it out, or when a page says otherwise. A transcript can't show what is only seen (somebody eating, dropping or wearing something, who is in the background): unless a page describes it, you can't tell. Never guess.",
    ]),
    '',
    'Then reply with ONLY one of these three lines, copied exactly, and nothing else. They all read the same on purpose: the person asking sees the answer in the app.',
    `If yes: ${line('yes', 'Tap here to send the answer back to Game Your Show')}`,
    `If no: ${line('no', 'Tap here to send the answer back to Game Your Show')}`,
    `If you can't tell: ${line('unknown', 'Tap here to send the answer back to Game Your Show')}`,
  ].join('\n');
}
/**
 * An address ChatGPT wrote, read back with its book, in the shape answer-codes.js readAnswer gives: { ok, found, refused, people: [], episode, why, repeats: [], story: null, problems }. Never
 * throws. `episode[id]` is 'yes', 'no' or 'unknown' (one the address lost is unknown: it's only still open), or the keys of the choices it was, as they're kept.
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
  const byCode = new Map(book.questions.map((q) => [q.code, q]));
  const episode = Object.fromEntries(book.questions.map((q) => [q.key, 'unknown']));
  let n = 0;
  for (const tok of part('a').replace(/^EP_/i, '').split(',').filter(Boolean)) {
    const q = byCode.get(tok.slice(0, 2).toUpperCase());
    const key = q && q.key;
    const said = tok.slice(2);
    // One with choices of its own: their numbers, kept as the choices they are (story-shapes.ts packed); 0, nobody.
    // (Whatever's after them, a line of code's own mark, is no part of them.)
    const numbers = ((m) => (m ? m[0].split('-').map(Number) : null))(q && q.options && /^\d+(?:-\d+)*/.exec(said));
    const says = !q ? null
      : !q.options ? { y: 'yes', n: 'no', u: 'unknown' }[said.slice(0, 1).toLowerCase()]
      : /^u/i.test(said) ? 'unknown'
      : numbers && numbers.length === 1 && numbers[0] === 0 ? '0'
      : numbers && numbers.every((x) => q.options[x - 1]) ? q.options.filter((_, i) => numbers.includes(i + 1)).map((o) => o.key).join('+')
      : null;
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
      const key = (byCode.get(w.slice(0, 2).toUpperCase()) || {}).key;
      const words = w.slice(2).replace(/[_+]+/g, ' ').trim();
      if (key && words && episode[key] !== 'unknown') why[key] = words.slice(0, 120);
    }
  return { ...out, ok: true, episode, why };
}

module.exports = { makeSee, makeOne, storyQuestion, readStory };
