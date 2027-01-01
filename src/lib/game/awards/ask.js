// The two things an award show is asked of ChatGPT (docs/PLAN-award-shows.md, section 3): free for anybody to paste, and the same words our own bot is asked with.
//
//   nomineesQuestion / readNominees   who's up for what, before the night. One JSON object, pasted back, as the cast's question is (formats/cast-prompt.js).
//   makeWinners / winnersQuestion / readWinners   who won, after it. The answer is the address of the link it writes (formats/story-codes.js), so nobody has to read who won to hand it in.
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
const { text, KINDS, byName } = require('./names.js');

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
 * Who's up for what.
 *   show   the ceremony as it's billed ("The 98th Academy Awards (the Oscars)")
 *   year   the year it's held in
 *   date   when we have it ('2026-03-15'), so a ceremony isn't taken for last year's
 * @param {{ show: string, year: number, date?: string | null }} o
 */
function nomineesQuestion({ show, year, date = null }) {
  const held = heldOn(date, year);
  return [
    `List every award at ${text(show)}, ${held}, and everybody and everything nominated for each. It's for a game where friends pick who they think will win.`,
    '',
    'RULES, in order of importance:',
    ...numbered([
      `SEARCH. Do not answer from memory. Use the ceremony's own nominations page, or a full list of its nominees, and make sure it's the ceremony ${held}: another year's is easy to take for it.`,
      'Every nominee of every award you list. Never leave one out, and never add one.',
      'SAY NOTHING ABOUT WHO WON, anywhere in your reply. If it has already been held, the friends haven\'t watched it yet. Give each award\'s nominees in alphabetical order.',
      'Put the awards in the order people care about them, the one everybody waits for first. "big" is true for the five to eight that everybody talks about, and false for the rest.',
      `If there are more than ${AT_MOST} awards, give only the ${IN_FULL} people care about most, every one that's handed out on TV among them, and put just the names of the others in "others".`,
      '"likely" is how likely each nominee is to win, out of 100, adding up to about 100 for an award. Work it out from what critics and awards writers predicted, in articles from BEFORE the ceremony. Don\'t use a bookmaker\'s odds or a betting market\'s prices. If you found no predictions for an award, use null for all of its nominees.',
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
        {"name": "a person", "for": "the film or show they're nominated for, its title alone", "likely": 25},
        {"name": "somebody nominated for acting", "for": "its title alone", "likely": 25, "scene": "https://www.youtube.com/watch?v=..."},
        {"name": "a title: a film, show, game, podcast or play", "likely": 25},
        {"name": "a song's title", "for": "the film it's from, if it's from one", "by": "its artist", "likely": 25},
        {"name": "an album's title", "by": "its artist", "likely": 25}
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
    const kind = said(a.goesTo).toLowerCase();
    awards.push({ name, kind: KINDS.includes(kind) ? kind : null, big: a.big === true || a.big === 'true', onTv: a.onTv === true || a.onTv === 'true' ? true : a.onTv === false || a.onTv === 'false' ? false : null, nominees: byName(nominees) });
  }
  if (!awards.length) return { ok: false, error: 'There are no awards in that reply. Ask ChatGPT again.' };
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
    ...book.awards.flatMap((x) => ['', `${x.name}`, ...x.of.map((n) => `${n.code} ${n.name}${n.for ? ` (${n.for})` : ''}`)]),
  ].join('\n');
}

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

module.exports = { youtubeId, AT_MOST, IN_FULL, nomineesQuestion, readNominees, makeWinners, winnersQuestion, readWinners };
