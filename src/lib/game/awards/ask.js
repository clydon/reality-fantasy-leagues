// The two things an award show is asked of ChatGPT (docs/PLAN-award-shows.md, section 3): free for anybody to paste, and the same words our own bot is asked with.
//
//   nomineesQuestion / readNominees   who's up for what, before the night. One JSON object, pasted back, as the cast's question is (formats/cast-prompt.js).
//   makeWinners / winnersQuestion / readWinners   who won, after it. The answer is the address of the link it writes (formats/story-codes.js), so nobody has to read who won to hand it in.
//   chancesQuestion / readChances   how likely each is, by itself, where the nominees came back without it: the winners' book and address, with a number after each code. Our bot's alone.
//   makeWords / wordsQuestion / readWords   the few short words a card says: an award's name as people say it and what it's for, a plain line on a film, what most people know somebody from. Our bot's alone,
//                                 after the nominees are in, a line an answer with its code in front; everything works without it.
//
// A winner is answered by the nominee's OWN code, three letters no other nominee of the night has, and not by a number in a list: a number that's one out is somebody else's award, a code that's
// one out is nobody. One it can't find is left out. Two from one award is a tie.
//
// (The example's codes have vowels in them, which no real one has: copied back, they're nobody.)
//
// Nothing here ever says who's ahead or who won: the nominees go out in the order of the alphabet.
//
// Plain CommonJS, pure; `rand` (0 to 1) is handed in. tests/award-ask.test.js; scripts/dev-test/award-questions.js writes both out for a real ceremony and marks an answer.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { LETTERS, MIXED, pick, codes } = require('../formats/codes.js');
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose */
const { jsonObjectsIn } = require('../formats/rulebook-research.js');
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose */
const { withoutTrailingCommas } = require('../formats/json-mend.js');
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose */
const { text, plain, KINDS, byName } = require('./names.js');

/** An award for work on a film or a show, where the film's what's up for it; and the ones with such a word in them that somebody, or a song, is up for. */
const CRAFT = /\b(?:screenplay|writing|writers?|script|teleplay|score|editing|costumes?|cinematography|photography|casting|make-?up|hair(?:styling)?|production design|art direction|sound|visual effects|special effects|choreography|lighting)\b/i;
const STAYS = /\b(?:songs?|songwriter|album|recording|composer of the year)\b/i;

/** More awards than this and the answer's too long for one reply (the Grammys' 95): it's asked for this many in full, and the rest by name. The Globes' 28 come whole. */
const AT_MOST = 30;
const IN_FULL = 20;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "held March 15, 2026", or "held in 2026" where there's no day. */
const heldOn = (date, year) => ((d) => (d ? `held ${MONTHS[d[2] - 1]} ${Number(d[3])}, ${d[1]}` : `held in ${year}`))(/^(\d{4})-(0[1-9]|1[0-2])-(\d{2})$/.exec(date || ''));
const numbered = (rules) => rules.map((r, i) => `${i + 1}. ${r}`);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);
const none = (s) => /^(?:not stated|not announced|unknown|n\/a|none|tb[acd]|null)$/i.test(s);
const said = (v, max = 160) => ((s) => (none(s) ? '' : s.slice(0, max)))(text(v));

/**
 * Who's up for what. (How likely each is isn't asked here: it came back empty every time, and once took the whole list with it. chancesQuestion.)
 *   show   the ceremony as it's billed ("The 98th Academy Awards (the Oscars)")
 *   year   the year it's held in
 *   date   when we have it ('2026-03-15'), so a ceremony isn't taken for last year's
 *   now    ms: one still to come is to be held, one that's been was
 * @param {{ show: string, year: number, date?: string | null, now?: number }} o
 */
function nomineesQuestion({ show, year, date = null, now = Date.now() }) {
  const held = (date && Date.parse(date) > now ? 'to be ' : '') + heldOn(date, year);
  return [
    `List every award at ${text(show)}, ${held}, and everybody and everything nominated for each. It's for a game where friends pick who they think will win.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      `SEARCH. Do not answer from memory. Use the ceremony's own nominations page, or a full list of its nominees, and make sure it's the ceremony ${held}: another year's is easy to take for it.`,
      'Every nominee of every award you list. Never leave one out, and never add one. Somebody is the nominee only for acting, directing, hosting or performing. For every other award (writing, music, editing, costumes, pictures), "name" is the film, the show or the song, and the people who made it go in "by". People nominated together are ONE nominee, with both names in it.',
      'SAY NOTHING ABOUT WHO WON, anywhere in your reply. If it has already been held, the friends haven\'t watched it yet. Give each award\'s nominees in alphabetical order.',
      'Put the awards in the order people care about them, the one everybody waits for first. "big" is true for the five to eight that everybody talks about, and false for the rest.',
      `If there are more than ${AT_MOST} awards, give only the ${IN_FULL} people care about most, every one that's handed out on TV among them, and put just the names of the others in "others".`,
      '"scene" is only for a person nominated for acting: the address on YouTube of one official scene of that performance, put up by its studio or network. Open it to check it\'s there. Not a trailer, an interview, a speech, or anything about awards. Leave it out if you can\'t find one.',
      'Don\'t guess. When no page says something, leave that field out (or null where it says so).',
      'Write each nominee on ONE line, as below, and leave out "for" and "by" where they don\'t apply: it keeps the whole list inside one reply.',
      'If the nominees haven\'t been announced yet, answer only {"announced": false, "when": "YYYY-MM-DD"}, with the day they will be ("" if no page says).',
    ]),
    '',
    'Answer with ONE JSON object and nothing else, in this shape (the values describe what goes there):',
    '',
    `{
  "announced": true,
  "ceremony": "its full name",
  "date": "YYYY-MM-DD",
  "starts": "when the show starts, as 20:00",
  "zone": "ET",
  "channel": "where it's shown in the United States",
  "awards": [
    {
      "award": "the award's name in the words people use: Best Actress",
      "goesTo": "what its nominees are: ${KINDS.join(' | ')}",
      "big": true,
      "onTv": "true if it's handed out during the show on TV, false if before it, null if no page says",
      "nominees": [
        {"name": "a person", "for": "the film or show they're nominated for, its title alone"},
        {"name": "somebody nominated for acting", "for": "its title alone", "scene": "https://www.youtube.com/watch?v=..."},
        {"name": "a title: a film, show, game, podcast or play", "by": "who it's for, where the award is for their work on it: its writers, its composer"},
        {"name": "a song's title", "for": "the film it's from, if it's from one", "by": "its artist"},
        {"name": "an album's title", "by": "its artist"}
      ]
    }
  ],
  "others": [],
  "sources": ["the pages you used"]
}`,
    '',
    "Paste the JSON back into Game Your Show, on the show's page.",
  ].join('\n');
}

/**
 * A reply to nomineesQuestion, read. Never throws.
 *   { ok: true, announced: true, ceremony, date, starts, zone, channel, awards: [{ name, kind, big, onTv, nominees: [{ name, for, who, scene, likely }] }], others, sources, notes }
 *   { ok: true, announced: false, when }
 *   { ok: false, error }   in words for the person who pasted it
 * A row that can't be read is dropped and said in `notes`; the rest stands.
 */
function readNominees(reply) {
  const s = String(reply || '');
  const at = s.indexOf('{');
  if (at < 0) return { ok: false, error: "That doesn't look like the answer. Copy ChatGPT's whole reply and paste it here." };
  let raw = null;
  for (const c of jsonObjectsIn(s).sort((a, b) => b.length - a.length)) {
    for (const t of [c, withoutTrailingCommas(c)]) {
      try {
        raw = raw || JSON.parse(t);
      } catch {
        /* the next */
      }
    }
    if (raw) break;
  }
  if (!raw) return { ok: false, error: jsonObjectsIn(s).length ? "Part of that reply couldn't be read. Ask ChatGPT to send the whole JSON again." : 'That reply stops partway. Ask ChatGPT to send the whole JSON again, and copy all of it.' };
  const when = /^\d{4}-\d{2}-\d{2}$/.test(said(raw.when)) ? said(raw.when) : null;
  if (raw.announced === false || (!list(raw.awards).length && when)) return { ok: true, announced: false, when };
  const notes = [];
  const awards = [];
  for (const a of list(raw.awards)) {
    const name = isObj(a) ? said(a.award || a.name, 140) : '';
    if (!name) {
      notes.push('Left out an award with no name.');
      continue;
    }
    const nominees = [];
    for (const n of list(a.nominees)) {
      const x = typeof n === 'string' ? { name: n } : isObj(n) ? n : {};
      const who = said(x.name);
      if (!who) {
        notes.push(`${name}: left out a nominee with no name.`);
        continue;
      }
      const likely = typeof x.likely === 'number' ? x.likely : /^\d+(?:\.\d+)?%?$/.test(text(x.likely)) ? parseFloat(x.likely) : null;
      nominees.push({ name: who, for: said(x.for), who: said(x.by, 300), scene: youtubeId(x.scene), likely: likely !== null && likely >= 0 && likely <= 100 ? likely : null });
    }
    const goes = said(a.goesTo).toLowerCase();
    const kind = KINDS.includes(goes) ? goes : null;
    // (Asked for the film and answered with its composer, as it was the first time: "Ludwig Göransson", for "Sinners".)
    const turned = CRAFT.test(name) && !STAYS.test(name) && nominees.length > 0 && nominees.every((n) => n.for && !n.who);
    if (turned) for (const n of nominees) Object.assign(n, { name: n.for, for: '', who: n.name });
    awards.push({ name, kind: turned && kind === 'person' ? null : kind, big: a.big === true || a.big === 'true', onTv: a.onTv === true || a.onTv === 'true' ? true : a.onTv === false || a.onTv === 'false' ? false : null, nominees: byName(nominees) });
  }
  if (!awards.length) return { ok: false, error: 'There are no awards in that reply. Ask ChatGPT again.' };
  // (What one turned round goes to: what its titles are up for elsewhere.)
  const kinds = new Map(awards.filter((a) => a.kind && a.kind !== 'person').flatMap((a) => a.nominees.map((n) => [plain(n.name), a.kind])));
  for (const a of awards) if (!a.kind) a.kind = a.nominees.map((n) => kinds.get(plain(n.name))).find(Boolean) || null;
  const starts = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(said(raw.starts));
  return {
    ok: true,
    announced: true,
    ceremony: said(raw.ceremony),
    date: /^\d{4}-\d{2}-\d{2}$/.test(said(raw.date)) ? said(raw.date) : null,
    starts: starts ? `${starts[1].padStart(2, '0')}:${starts[2]}` : null,
    zone: said(raw.zone, 40) || null,
    channel: said(raw.channel, 80) || null,
    awards,
    others: list(raw.others).map((x) => said(x, 140)).filter(Boolean),
    sources: list(raw.sources).map((x) => text(x)).filter((u) => /^https?:\/\//i.test(u)).slice(0, 12),
    notes,
  };
}

/** The video an address on YouTube is of, or null. */
function youtubeId(v) {
  const m = /(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(text(v));
  return m ? m[1] : null;
}

/** The book of a winners' question: each award's nominees with a code of their own. awards: [{ key, name, nominees: [{ key, name, for }] }], the ones still to be settled.
 * @param {{ awards?: { key: string, name: string, nominees: { key: string, name: string, for?: string }[] }[], rand?: () => number }} o */
function makeWinners({ awards = [], rand = Math.random }) {
  const asked = awards.filter((a) => list(a.nominees).length > 1);
  if (!asked.length) throw new Error('awards/ask: nothing to ask');
  const cs = codes(LETTERS, 3, asked.reduce((n, a) => n + a.nominees.length, 0), rand);
  const [found, not] = codes(MIXED, 5, 2, rand);
  let i = 0;
  return {
    run: pick(MIXED, 6, rand),
    see: 'awards',
    found,
    none: not,
    awards: asked.map((a) => ({ key: a.key, name: text(a.name), of: byName(a.nominees).map((n) => ({ key: n.key, code: cs[i++], name: text(n.name), ...(text(n.for) ? { for: text(n.for) } : {}) })) })),
  };
}

/** The winners' question's whole text. `origin` is where the link comes back to; `plain` is for our own bot, which reads a reply's words and not where its links go.
 * @param {ReturnType<typeof makeWinners>} book
 * @param {{ show: string, year: number, date?: string | null, origin: string, plain?: boolean }} o */
function winnersQuestion(book, { show, year, date = null, origin, plain = false }) {
  const at = (code) => `${origin}/?r=${book.run}-${code}`;
  const link = (words, to) => (plain ? `\`${to}\`` : `## [${words}](${to})`);
  const tv = text(show);
  return [
    `Search the web for who won at ${tv}, ${heldOn(date, year)}, and give the code of each award's winner from the lists below.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      `SEARCH. Do not answer from memory. Use a full list of the winners of this exact ceremony, and check it against a second page. Another year's, or what people predicted, is not an answer.`,
      "Find the winner's name first, then copy the code written beside that name in that award's own list. The same film can be up for several awards, and has a different code in each.",
      'If an award was a tie, give the codes of both winners.',
      "If you can't find who won an award, leave it out. Never guess.",
      'SAY NOTHING ABOUT WHO WON in your reply. The person asking sees it in the app.',
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Checked ${tv}.`,
    link('Tap here to send the winners back to Game Your Show', 'THE ADDRESS') + (plain ? ' (as a line of code, not a link)' : ''),
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${at(book.found)}`,
    `2. Straight after it write &a= and then the winners' codes, with commas between and no spaces. For example, if the codes were ABA, ECI and ODU: &a=ABA,ECI,ODU`,
    '',
    `If it hasn't been held yet, or you can't find a list of its winners, the two lines are: "I couldn't find the winners yet." and "${link('Tap here to go back', at(book.none))}".`,
    '',
    'The awards:',
    ...listed(book),
  ].join('\n');
}
/** Each award with its nominees and their codes. */
const listed = (book) => book.awards.flatMap((x) => ['', `${x.name}`, ...x.of.map((n) => `${n.code} ${n.name}${n.for ? ` (${n.for})` : ''}`)]);

/**
 * An address ChatGPT wrote, read back with its book: { ok, found, refused, winners: { <award key>: [<nominee key>] }, ties: [<award key>], missing: [<award key>], problems }. Never throws.
 * `missing` is every award it left out: still open, never "nobody".
 */
function readWinners(book, address) {
  const s = String(address || '').replace(/\\([&_#?=.~-])/g, '$1').replace(/[\s​⁠﻿ ]+/g, '');
  const all = book.awards.map((a) => a.key);
  const out = { ok: false, found: true, refused: null, winners: {}, ties: [], missing: all, problems: [] };
  const r = new RegExp(`[?&]r=${book.run}-([A-Z0-9]{5})`, 'i').exec(s);
  const code = r && r[1].toUpperCase();
  if (code !== book.found && code !== book.none) return { ...out, found: false, refused: 'not-ours', problems: ['not an address from this question'] };
  if (code === book.none) return { ...out, found: false };
  let a = (/[?&#]a=([^&#)`]*)/.exec(s) || [])[1] || '';
  try {
    a = decodeURIComponent(a);
  } catch {
    /* as it came */
  }
  const byCode = new Map(book.awards.flatMap((x) => x.of.map((n) => [n.code, { award: x.key, key: n.key }])));
  const winners = {};
  for (const t of a.split(/[^A-Za-z]+/).filter(Boolean)) {
    const w = byCode.get(t.toUpperCase());
    if (!w) out.problems.push(`no such code: ${t.slice(0, 12)}`);
    else if (!(winners[w.award] ||= []).includes(w.key)) winners[w.award].push(w.key);
  }
  // Three or more from one award is no tie: it copied a list. That award's still open.
  for (const k of Object.keys(winners))
    if (winners[k].length > 2) {
      out.problems.push(`${winners[k].length} winners for ${k}`);
      delete winners[k];
    }
  if (!Object.keys(winners).length) return { ...out, refused: 'part', problems: [...out.problems, 'the address has no winners after it'] };
  return { ...out, ok: true, winners, ties: all.filter((k) => winners[k] && winners[k].length === 2), missing: all.filter((k) => !winners[k]) };
}

/**
 * How likely each is to win, asked by itself. It's an estimate and only ever turned into points: asked twice, it named the same favorite in 16 awards of 28.
 * (Asked for two sources, or only what somebody had written, it came back with nothing at all: the bar's low on purpose.)
 * @param {ReturnType<typeof makeWinners>} book
 * @param {{ show: string, year: number, date?: string | null, origin: string }} o */
function chancesQuestion(book, { show, year, date = null, origin }) {
  const tv = text(show);
  return [
    `Friends are guessing who will win at ${tv}, ${heldOn(date, year).replace(/^held/, 'to be held')}. A long shot is worth more points than a favorite, so the game needs to know who's likely. Give your own best estimate of how likely each nominee is to win, out of 100.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      "Search first, and use whatever you find: who awards writers and critics pick, what has already won this season, how many nominations a film or show has. One good page is enough. It's for points between friends: a fair estimate is all that's needed, and it doesn't have to be proved.",
      'Answer every award. Where nobody has written about one, go by what you know of the nominees, and keep them closer together.',
      "Don't use a bookmaker's odds or a betting market's prices.",
      "For each award give the three likeliest, most likely first, and leave out the rest. Be as sure as you really are: a clear favorite can be 70 or more, and where it's open nobody is over 30.",
      "Write a nominee as its code from the lists below with the number straight after it. Find the name first, then copy the code beside that name in that award's own list.",
      'If the ceremony has already been held, say nothing about who won, and estimate as if it were the day before.',
    ]),
    '',
    'Then reply with ONLY these two lines and nothing else:',
    `Checked ${tv}.`,
    'THE ADDRESS, written out as plain text inside a code block, and not as a link',
    '',
    'THE ADDRESS is made in two steps:',
    `1. Copy this exactly: ${origin}/?r=${book.run}-${book.found}`,
    '2. Straight after it write &a= and then the codes with their numbers, with commas between and no spaces. For example, if ABA were 60 likely, ECI 25 and ODU 10: &a=ABA60,ECI25,ODU10',
    '',
    'The awards:',
    ...listed(book),
  ].join('\n');
}
/** Its answer: { ok, chances: { <award key>: { <nominee key>: number } }, missing: [<award key>], problems }. An award whose numbers come to more than a mistake in adding up is left out. Never throws.
 * @returns {{ ok: boolean, chances: Record<string, Record<string, number>>, missing: string[], problems: string[] }} */
function readChances(book, reply) {
  const s = String(reply || '').replace(/\\([&_#?=.~-])/g, '$1');
  const chances = {};
  const problems = [];
  const all = book.awards.map((a) => a.key);
  // (Words round it are nothing to it, and nor is a line broken partway: a code is only ever one from this book.)
  const at = new RegExp(`[?&]r=${book.run}-${book.found}`, 'i').exec(s);
  if (!at) return { ok: false, chances, missing: all, problems: ['not an address from this question'] };
  const byCode = new Map(book.awards.flatMap((x) => x.of.map((n) => [n.code, { award: x.key, key: n.key }])));
  for (const [, code, n] of s.slice(at.index + at[0].length).matchAll(/(?<![A-Za-z])([A-Za-z]{3})\s*[:=]?\s*(\d{1,3})(?:\.\d+)?(?!\d)/g)) {
    const w = byCode.get(code.toUpperCase());
    if (!w || Number(n) > 100) problems.push(`no such code, or no such number: ${code}${n}`);
    else (chances[w.award] ||= {})[w.key] = Number(n);
  }
  for (const k of Object.keys(chances)) {
    const sum = Object.values(chances[k]).reduce((t, n) => t + n, 0);
    if (sum > 0 && sum <= 130) continue;
    problems.push(`${k} comes to ${sum}`);
    delete chances[k];
  }
  return { ok: Object.keys(chances).length > 0, chances, missing: all.filter((k) => !chances[k]), problems };
}

/** What time the show starts, asked again in the last days and on the day: it's what a ballot locks by, and it gets moved (the 2027 Globes went from 8 to 7:30 that autumn, with 8 still on many pages).
 * Read by formats/air-hour.js readAirHour, which wants the page and its words.
 * @param {{ show: string, date: string, channel?: string | null }} o */
function startsQuestion({ show, date, channel = null }) {
  return [
    `Search the web: at what time does the live broadcast of ${text(show)} start on ${heldOn(date, 0).replace(/^held /, '')}${channel ? `, on ${text(channel)}` : ''}, in US Eastern time?`,
    '',
    "It's for a game that closes when the show begins, so a time that's too late spoils it. Look for the ceremony's own page or the network's first, then a news story from the last few weeks: the time may have been moved since older pages were written.",
    'Give the start of the awards show itself, not of the red carpet or a pre-show. Where a page gives the time in another zone, turn it into US Eastern.',
    'If no page says, time is null. Never answer from when it usually starts.',
    '',
    'Answer with ONE JSON object and nothing else. "time" is on the 24-hour clock ("20:00"); "page" is the address of the page that says it; "says" is its own words that give the time, copied.',
    '{"date": "YYYY-MM-DD", "time": "HH:MM", "page": "https://…", "says": "…"}',
  ].join('\n');
}

/** What a line's worth writing about: a podcast or a song says enough in its name, a film or a show doesn't. */
const LINED = new Set(['film', 'show', 'game', 'play']);
/** What has no words yet, in the order of the ballot: every award, the people, the films, and who sings a song from a film (a song of its own says so itself). People, films and songs go by `plain` of their name. Null when it's all there.
 * @param {{ key: string, name: string, kind?: string | null, nominees: { name: string, for?: string }[] }[]} list
 * @param {{ awards?: string[], works?: string[], people?: string[], songs?: string[] }} have */
function wordsWanted(list, have = {}) {
  const works = new Map();
  const people = new Map();
  const songs = new Map();
  for (const a of list)
    for (const n of a.nominees) {
      const k = plain(n.name);
      if (a.kind === 'song' && n.for && !songs.has(k)) songs.set(k, { key: k, name: n.name, for: n.for });
      if (a.kind === 'person' && !people.has(k)) people.set(k, { key: k, name: n.name, for: n.for });
      const film = a.kind === 'person' ? n.for : LINED.has(a.kind || '') ? n.name : '';
      if (!film) continue;
      // (A name alone isn't enough: there's a film and a show of half of them. What it is, or somebody in it.)
      const w = works.get(plain(film)) || { key: plain(film), name: film, who: '' };
      if (a.kind !== 'person') w.who = a.kind;
      else if (!w.who) w.who = `with ${n.name}`;
      works.set(w.key, w);
    }
  const left = (all, had = []) => all.filter((x) => !had.includes(x.key));
  const out = { awards: left(list.map((a) => ({ key: a.key, name: a.name })), have.awards), people: left([...people.values()], have.people), works: left([...works.values()], have.works), songs: left([...songs.values()], have.songs) };
  return out.awards.length + out.people.length + out.works.length + out.songs.length ? out : null;
}
/** As many lines as one reply holds without hurrying the last of them: what's over waits for the next time it's asked. */
const WORDS_AT_ONCE = 110;
/** How widely an award's known, in the words it's asked in. */
const KNOWN = ['hardly anybody', 'people who follow awards', 'a lot of people', 'nearly everybody'];
/**
 * The book of the short words: a code a thing that hasn't got its words yet.
 *   awards   [{ key, name }]    its name as people say it and in two or three words, what it's for, how widely it's known
 *   works    [{ key, name, who? }]   a film, a show, a game: one plain line on it
 *   people   [{ key, name, for? }]   what most people would know them from
 *   songs    [{ key, name, for? }]   who sings it, a song from a film
 * @param {{ awards?: { key: string, name: string }[], works?: { key: string, name: string, who?: string }[], people?: { key: string, name: string, for?: string }[], songs?: { key: string, name: string, for?: string }[], rand?: () => number }} o */
function makeWords({ awards = [], works = [], people = [], songs = [], rand = Math.random }) {
  const all = [...awards.map((x) => ({ ...x, what: 'award' })), ...songs.map((x) => ({ ...x, what: 'song' })), ...works.map((x) => ({ ...x, what: 'work' })), ...people.map((x) => ({ ...x, what: 'person' }))].slice(0, WORDS_AT_ONCE);
  if (!all.length) throw new Error('awards/ask: no words to ask for');
  const cs = codes(LETTERS, 3, all.length, rand);
  return { of: all.map((x, i) => ({ code: cs[i], what: x.what, key: x.key, name: text(x.name), more: text(x.what === 'work' ? x.who : x.for) })) };
}
/** @param {ReturnType<typeof makeWords>} book
 * @param {{ show: string, year: number, date?: string | null }} o */
function wordsQuestion(book, { show, year, date = null }) {
  const some = (what) => book.of.filter((x) => x.what === what);
  const [awards, songs, works, people] = [some('award'), some('song'), some('work'), some('person')];
  const rows = (of) => of.map((x) => `${x.code} ${x.name}${x.more ? ` (${x.more})` : ''}`);
  const part = (of, head, tell) => (of.length ? ['', head, ...tell, ...rows(of)] : []);
  return [
    `Friends are picking who will win at ${text(show)}, ${heldOn(date, year).replace(/^held/, 'to be held')}. Most of them have not seen the films or heard of the smaller awards. Write the few short words that go on each card.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      'Answer with one line for each line below: its code, then the words, with | between them as shown. Copy the code from the line you are answering. Nothing else in your reply, and no line twice.',
      'Plain words a person of seventy-five would use. No praise, no opinion, no awards talk, no "critically acclaimed".',
      'Search for anything you are not sure of. If you still do not know, leave that line out. Never guess.',
      'Never say or hint who is likely to win, who has won, or how many nominations anything has.',
      'Never give away how a film or a show ends, or anything that is a surprise in it.',
    ]),
    ...part(awards, 'THE AWARDS. Answer: CODE | its name as somebody would say it out loud, six words at most | the same in two or three words | what it is for, eight words at most | how many people have heard of it: a number', [
      `Each of the two names has to tell it from every other award here: "Best Actress, TV Comedy" and "Actress, TV Comedy" where there is one for films too. The number: ${KNOWN.map((w, i) => `${i + 1} ${w}`).join(', ')}.`,
      'For example: ABA | Best Score | Score | The music written for the film | 2',
    ]),
    ...part(songs, 'THE SONGS. In brackets is the film each is from. Answer: CODE | who sings it in the film or on its record, the name alone', [
      'The singer, not who wrote it. Two singers: both, with "and" between them. Where nobody sings, leave the line out. For example: UDA | Jo Vale and Kit Vale',
    ]),
    ...part(works, 'THE FILMS, SHOWS AND THE REST. Answer: CODE | what it is about, one sentence, fourteen words at most', [
      'In brackets is what it is, or somebody it is up for an award for. Every one of them came out, or came back with new episodes, in the year or so before this show: take care not to write about an older one with the same name.',
      'Say who it is about and what they are up to. Of a comedian on a stage or a concert, say that and what it is about. For example: ECI | A widow takes a job on a river ferry and finds her brother aboard.',
    ]),
    ...part(people, 'THE PEOPLE. In brackets is what they are nominated for. Answer: CODE | the one thing most people would know them from, its title alone', [
      'Something they were a main part of, in front of the camera or behind it, that the most people have seen or heard. Not a guest spot, a voice or a small part, unless that is truly what they are known for. If they are best known for what is in brackets, give that.',
      'For example: ODU | The Long Ferry',
    ]),
  ].join('\n');
}
/** Its answer: { ok, awards: { <key>: { called, short, about, known } }, works: { <key>: line }, people: { <key>: title }, songs: { <key>: singer }, missing: how many, problems }. A line that runs on, or says more than it was asked, is left out. Never throws.
 * @returns {{ ok: boolean, awards: Record<string, { called: string, short: string, about: string, known: number | null }>, works: Record<string, string>, people: Record<string, string>, songs: Record<string, string>, missing: number, problems: string[] }} */
function readWords(book, reply) {
  const out = { ok: false, awards: {}, works: {}, people: {}, songs: {}, missing: 0, problems: [] };
  const byCode = new Map(book.of.map((x) => [x.code, x]));
  const seen = new Set();
  for (const row of String(reply || '').split(/\r?\n/)) {
    const m = /^[\s>*`|-]*([A-Za-z]{3})[*`]*\s*\|\s*(.+?)[\s|`]*$/.exec(row);
    const x = m && byCode.get(m[1].toUpperCase());
    if (!x || seen.has(x.code)) continue;
    const [a, b, c, d] = m[2].split('|').map((t) => text(t).replace(/^["“”']+|["“”']+$/g, ''));
    const bad = (why) => void out.problems.push(`${x.name}: ${why}`);
    // (Anything of the night's in a line is a hint, whatever it was asked not to say.)
    if (/\b(?:frontrunner|favou?rite to win|likely to win|nominat(?:ed|ions?)|oscar|emmy|grammy|golden globe|tony award)\b/i.test(x.what === 'award' ? c || '' : x.what === 'work' ? a : '')) bad('says more than it was asked');
    else if (!a || none(a)) bad('no words');
    else if (x.what === 'award') {
      if (a.length > 48 || (b || '').length > 28 || (c || '').length > 90) bad('too long');
      else out.awards[x.key] = { called: a, short: none(b || '') ? '' : b, about: none(c || '') ? '' : (c || '').replace(/\.$/, ''), known: /^[1-4]$/.test(d || '') ? Number(d) : null };
    } else if (a.length > (x.what === 'work' ? 140 : 60)) bad('too long');
    else out[{ work: 'works', person: 'people', song: 'songs' }[x.what]][x.key] = x.what === 'work' ? a.replace(/([^.!?…])$/, '$1.') : a;
    seen.add(x.code);
  }
  // Two awards by one short name tell nobody which is which: neither's used.
  for (const f of ['called', 'short']) {
    const all = Object.values(out.awards).map((x) => plain(x[f]));
    for (const [k, x] of Object.entries(out.awards)) {
      if (!x[f] || all.filter((s) => s === plain(x[f])).length < 2) continue;
      x[f] = '';
      out.problems.push(`${k}: a name another award has too`);
    }
  }
  out.missing = book.of.length - Object.keys(out.awards).length - Object.keys(out.works).length - Object.keys(out.people).length - Object.keys(out.songs).length;
  out.ok = out.missing < book.of.length;
  return out;
}

module.exports = { youtubeId, AT_MOST, IN_FULL, WORDS_AT_ONCE, nomineesQuestion, readNominees, makeWinners, winnersQuestion, readWinners, chancesQuestion, readChances, startsQuestion, wordsWanted, makeWords, wordsQuestion, readWords };
