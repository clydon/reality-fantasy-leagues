// The page a ceremony has of its own, read by a program (docs/PLAN-award-shows.md, section 3): who's up for what, and who's won so far. It's a voice beside our question, and during the show it's
// the one that's read each minute. No show is named here: any ceremony's page is written in one of two ways.
//
//   1. {{Award category|color|[[Best Picture]]}} and a list under it        (the Globes, the Oscars, the Grammys, the Emmys, the VMAs, the Actor Awards)
//   2. a table whose heads are the awards, a list in the cell under each    (the Tonys)
//
// Before the night every nominee's a plain line. After it the winner's in bold, and the rest move a step in under it:
//      * '''''[[Winner]]'''''
//      ** ''[[Somebody else]]''
// but a step in can also be a nominee's small print (the Grammys: a record's producers), so a line counts as a nominee by whether the lines above it are all in bold, never by its stars alone.
//
// People edit it while the show's on: an award empties for a few minutes, or has the wrong name for ten. This only says what the page says now. lists.js and the winner's rule decide what it's worth.
//
// Plain CommonJS, pure. tests/award-page.test.js, whose pages are made up. scripts/dev-test/award-replay.js plays a real one's edits back.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { text, same } = require('./names.js');

/** From `i`, which is at an opening `open`, to after the one that closes it; -1 when nothing does. */
function past(s, i, open, close) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    if (s.startsWith(open, k)) {
      depth++;
      k += open.length - 1;
    } else if (s.startsWith(close, k)) {
      depth--;
      k += close.length - 1;
      if (!depth) return k + 1;
    }
  }
  return -1;
}
/** A template's or a link's parts, split on | but not inside another one. */
function parts(s) {
  const out = [''];
  let depth = 0;
  for (let k = 0; k < s.length; k++) {
    const two = s.slice(k, k + 2);
    if (two === '{{' || two === '[[') depth++;
    if (two === '}}' || two === ']]') depth--;
    if (two === '{{' || two === '[[' || two === '}}' || two === ']]') {
      out[out.length - 1] += two;
      k++;
    } else if (s[k] === '|' && !depth) out.push('');
    else out[out.length - 1] += s[k];
  }
  return out.map((p) => p.trim());
}
const MARKS = /^(?:double[- ]?dagger|dagger|ddagger|double-dagger|won|winner|ref|refn|efn|sfn|cn|citation needed|r|note|color box|audio|increase|decrease|anchor|visible anchor|tooltip|abbr)$/i;
/** Templates gone: a space for a space, its words for one that only dresses them, nothing for a mark or a note. */
function untemplate(s) {
  let out = s;
  for (let n = 0; n < 2000; n++) {
    const i = out.lastIndexOf('{{');
    if (i < 0) break;
    const end = out.indexOf('}}', i);
    if (end < 0) {
      out = out.slice(0, i) + out.slice(i + 2);
      continue;
    }
    const p = parts(out.slice(i + 2, end));
    const name = p[0].replace(/_/g, ' ').trim();
    const args = p.slice(1).filter((a) => !/^[\w-]+\s*=/.test(a));
    const words = /^(?:nbsp|spaces?|thinsp|snd|spnd)$/i.test(name) ? (/^sn|^spn/i.test(name) ? ' – ' : ' ')
      : /^(?:ndash|spaced ndash|en dash)$/i.test(name) ? ' – '
      : /^'s?$/.test(name) ? name
      : /^(?:abbr|tooltip)$/i.test(name) ? args[0] || ''
      : MARKS.test(name) ? ''
      : /^sort ?name$/i.test(name) ? args.slice(0, 2).join(' ')
      : /^(?:sort|nts|lang|transl|color|colour|font color)$/i.test(name) ? args[args.length - 1] || ''
      : /^start date/i.test(name) ? args.slice(0, 3).join('-')
      : args[0] || '';
    out = out.slice(0, i) + words.replace(/\|/g, ' ') + out.slice(end + 2);
  }
  return out;
}
/** What nobody reading the page sees. */
const clean = (s) => String(s || '').replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/<ref\b[^>]*\/>/gi, '').replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/?(?:small|big|span|nowiki|div|center|u|s|sup|sub)\b[^>]*>/gi, '')
  .replace(/&nbsp;|&#160;/gi, ' ').replace(/&ndash;/gi, '–').replace(/&mdash;/gi, '—').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"');

/** A line in pieces: [{ t, link?, bold, italic }], its links opened and its '' and ''' read. */
function pieces(line) {
  const out = [];
  let bold = false;
  let italic = false;
  const say = (t, link) => t && out.push({ t, bold, italic, ...(link ? { link } : {}) });
  const s = untemplate(line);
  let buf = '';
  const flush = () => {
    say(buf);
    buf = '';
  };
  for (let i = 0; i < s.length; ) {
    const q = /^'{2,}/.exec(s.slice(i, i + 8));
    if (q) {
      // An apostrophe of the words' own in front of the marks ("Hamlet'''''").
      const n = q[0].length === 4 ? 3 : Math.min(q[0].length, 5);
      buf += "'".repeat(q[0].length - n);
      flush();
      if (n !== 2) bold = !bold;
      if (n !== 3) italic = !italic;
      i += q[0].length;
    } else if (s.startsWith('[[', i)) {
      const end = past(s, i, '[[', ']]');
      if (end < 0) {
        i += 2;
        continue;
      }
      const p = parts(s.slice(i + 2, end - 2));
      flush();
      if (!/^(?:file|image|category):/i.test(p[0])) {
        const shown = p.length > 1 ? p[p.length - 1] : p[0];
        // Its words can be marked inside the link ([[Her album|'''Her album''']]).
        const was = [bold, italic];
        const inner = (/^'{2,5}/.exec(shown) || [''])[0].length;
        if (inner === 3 || inner === 5) bold = true;
        if (inner === 2 || inner === 5) italic = true;
        say(shown.replace(/'{2,}/g, ''), p[0].split('#')[0].replace(/_/g, ' ').trim());
        [bold, italic] = was;
      }
      i = end;
    } else buf += s[i++];
  }
  flush();
  return out;
}

const DASH = /\s[–—-]+\s|\s[–—]|[–—]\s/;
/** A title at the front of these pieces: in italics, or in quotes. { name, link, form: 'italic' | 'quoted', rest } or null. */
function titleAt(ps) {
  const p = ps.map((x) => ({ ...x }));
  while (p.length && !p[0].t.trim()) p.shift();
  if (!p.length) return null;
  if (p[0].italic) {
    let n = 0;
    while (n < p.length && (p[n].italic || !p[n].t.trim())) n++;
    const mine = p.slice(0, n);
    return { name: text(mine.map((x) => x.t).join('')), link: (mine.find((x) => x.link) || {}).link || null, form: 'italic', rest: p.slice(n) };
  }
  const all = p.map((x) => x.t).join('');
  const q = /^\s*[“"](.+?)[”"](?=$|[\s,;.)(–—-])/.exec(all);
  if (!q) return null;
  let left = q[0].length;
  let link = null;
  while (p.length && left > 0) {
    if (p[0].link && !link) link = p[0].link;
    if (p[0].t.length <= left) left -= p.shift().t.length;
    else {
      p[0].t = p[0].t.slice(left);
      left = 0;
    }
  }
  return { name: text(q[1]), link, form: 'quoted', rest: p };
}
/** These pieces split at their first dash that's in no link. */
function atDash(ps) {
  for (const [i, p] of ps.entries()) {
    if (p.link) continue;
    // (A dash right after a link stands at the front of its piece.)
    const t = i ? p.t.replace(/^[–—-]/, ' $&') : p.t;
    const m = DASH.exec(t);
    if (m) return [[...ps.slice(0, i), { ...p, t: t.slice(0, m.index) }], [{ ...p, t: t.slice(m.index + m[0].length) }, ...ps.slice(i + 1)]];
  }
  return [ps, []];
}
const wordsOf = (ps) => text(ps.map((p) => p.t).join('')).replace(/\s+([,;.)])/g, '$1').replace(/[‡†*]+$/, '').replace(/^[,;:–—-]\s*/, '').replace(/[,;:–—-]$/, '').trim();
const unwrap = (s) => s.replace(/^\((.*)\)$/, '$1').trim();

/** One line's nominee: { name, link, for, forLink, who, form, won } or null when there's nobody on it. */
function nomineeOf(line) {
  const ps = pieces(line);
  const first = ps.find((p) => p.t.replace(/[“"(\s]/g, ''));
  if (!first) return null;
  const won = first.bold;
  const title = titleAt(ps);
  if (title) {
    // A song's writers stand in brackets before its film or its singer; a show's channel does too, and says nothing we keep.
    const [near, far] = atDash(title.rest);
    const from = titleAt(far) || (/^\s*\(?from\s*$/i.test((title.rest[0] || { t: '' }).t) ? titleAt(title.rest.slice(1)) : null);
    const inBrackets = unwrap(wordsOf(near).replace(/^\(?from\b.*$/i, ''));
    return { name: title.name, link: title.link, for: from && from.form === 'italic' && title.form === 'quoted' ? from.name : '', forLink: from && from.form === 'italic' && title.form === 'quoted' ? from.link : null, who: (from ? inBrackets : wordsOf(far).replace(/\s*\([^()]*\)$/, '') || (title.form === 'quoted' ? inBrackets : '')).slice(0, 300), form: title.form, won };
  }
  const [near, far] = atDash(ps);
  // Not their part ("as Hamlet", "(music)"): only them.
  const name = wordsOf(near).replace(/\s*\([^)]*\)(?=$|,| and | & )/g, '').replace(/\s+as\s+(?:himself|herself|themselves|themself|the\b|\p{Lu}).*$/u, '').replace(/\s*\([^)]*$/, '').replace(/^["“]/, '').trim();
  if (!name) return null;
  const work = titleAt(far);
  // "Somebody – as herself in ''Her Show''": the title's further along.
  const later = !work && far.findIndex((p) => p.italic && p.t.trim());
  const w = work || (later > 0 ? titleAt(far.slice(later)) : null);
  const links = near.filter((p) => p.link);
  return { name, link: links.length === 1 ? links[0].link : null, for: w ? w.name : '', forLink: w ? w.link : null, who: '', form: 'name', won };
}

/** The sort of thing an award goes to, from how its nominees are written and the words of its name. */
function kindOf(name, nominees) {
  const most = (f) => nominees.filter((n) => n.form === f).length * 2 > nominees.length;
  const says = (r) => r.test(name);
  if (most('quoted')) return says(/episode|series|tv|television|directing|writing/i) ? 'show' : 'song';
  if (most('italic')) return says(/album/i) ? 'album' : says(/podcast/i) ? 'podcast' : says(/series|television|\btv\b|show|program|episode|special|talk/i) ? 'show' : says(/\bgame\b/i) ? 'game' : says(/\bplay\b|musical\b(?!.*(?:film|picture|comedy))/i) ? 'play' : 'film';
  return most('name') ? 'person' : 'other';
}

/** An award's list: every nominee on it, and which are in bold. */
function readList(body, name) {
  const rows = [];
  for (const line of body.split('\n')) {
    const m = /^\s*(\*+)([#:]*)\s*([\s\S]*)$/.exec(line);
    if (!m || m[2].includes('#')) continue;
    const n = nomineeOf(m[3]);
    if (n && n.name) rows.push({ deep: m[1].length, ...n });
  }
  const top = Math.min(...rows.map((r) => r.deep));
  const tops = rows.filter((r) => r.deep === top);
  // Every one on top is in bold: they're the winners, and what's under them lost. One that isn't: what's under is small print.
  const nominees = (tops.length && tops.every((r) => r.won) ? rows.filter((r) => r.deep === top || (r.deep === top + 1 && !r.won)) : tops)
    .filter((r, i, l) => l.findIndex((x) => same(x.name, r.name) && (same(x.for, r.for) || (!x.for && !r.for)) && (same(x.who, r.who) || (!x.who && !r.who))) === i);
  return { name, kind: kindOf(name, nominees), nominees: nominees.map(({ deep, form, won, ...n }) => (void deep, void form, { ...n, won })) };
}
const titled = (s) => {
  const ps = pieces(s.replace(/^\s*(?:[^|[\]{}]*\|)(?!\|)/, (m) => (/=/.test(m) ? '' : m)));
  return { name: wordsOf(ps).replace(/\s*\((?:presented|sponsored) by.*$/i, ''), link: (ps.find((p) => p.link) || {}).link || null };
};

/** Way 1. */
function boxes(s) {
  const at = [...s.matchAll(/\{\{\s*award category\b/gi)].map((m) => m.index);
  return at.flatMap((i, k) => {
    const end = past(s, i, '{{', '}}');
    if (end < 0) return [];
    const p = parts(s.slice(i + 2, end - 2)).slice(1).filter((x) => !/^(?:color|colour|style|width)\s*=/i.test(x));
    const t = titled(untemplate(p[p.length - 1] || '').replace(/^\s*(?:\d|title)\s*=\s*/i, ''));
    const to = k + 1 < at.length ? at[k + 1] : s.length;
    const body = s.slice(end, to).split(/\n\s*(?:\|[-}]|={2,}|\{\|)/)[0];
    return t.name ? [{ ...readList(body, t.name), link: t.link }] : [];
  });
}
/** Way 2. A row of heads, then the row of cells under it, left to right. */
function tables(s) {
  const out = [];
  for (const m of s.matchAll(/\{\|[\s\S]*?\n\s*\|\}/g)) {
    let heads = [];
    for (const row of m[0].split(/\n\s*\|-[^\n]*/)) {
      const cells = [];
      for (const line of row.split('\n')) {
        const c = /^\s*([!|])(?![-}+])(.*)$/.exec(line);
        if (c && !/^\s*\{\|/.test(line)) cells.push(...c[2].split(c[1] === '!' ? /!!|\|\|/ : '||').map((t) => ({ head: c[1] === '!', t })));
        else if (cells.length) cells[cells.length - 1].t += `\n${line}`;
      }
      const hs = cells.filter((c) => c.head).map((c) => titled(c.t.split('\n')[0]));
      const ls = cells.filter((c) => !c.head);
      if (hs.length) heads = hs;
      if (ls.length && heads.length) {
        ls.forEach((c, i) => heads[i] && heads[i].name && /^\s*\*/m.test(c.t) && out.push({ ...readList(c.t, heads[i].name), link: heads[i].link }));
        heads = [];
      }
    }
  }
  return out;
}

const DAY = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})/i;
const MONTH = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** What the box at the top says of the night: its day, its channel. */
function night(s) {
  const i = s.search(/\{\{\s*infobox/i);
  const end = i < 0 ? -1 : past(s, i, '{{', '}}');
  if (end < 0) return { date: null, channel: null };
  const f = Object.fromEntries(parts(s.slice(i + 2, end - 2)).slice(1).map((p) => p.split(/=([\s\S]*)/).slice(0, 2).map((x) => x.trim())));
  const d = untemplate(f.date || f.award_date || '');
  const day = DAY.exec(d);
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(d);
  const two = (n) => String(n).padStart(2, '0');
  return { date: day ? `${day[3]}-${two(MONTH.indexOf(day[1].toLowerCase()) + 1)}-${two(day[2])}` : iso ? `${iso[1]}-${two(iso[2])}-${two(iso[3])}` : null, channel: wordsOf(pieces(f.network || '').slice(0, 1)) || null };
}

/** The whole page: { date, channel, awards: [{ name, link, kind, nominees: [{ name, link, for, forLink, who, won }] }] }. Never throws; a page that says nothing has no awards. */
function readPage(wikitext) {
  // (Lines end one way: a copy saved on a PC ends them in two characters, and a table's cells were missed.)
  const s = clean(typeof wikitext === 'string' ? wikitext.replace(/\r\n?/g, '\n') : wikitext);
  const b = boxes(s);
  const awards = (b.length ? b : tables(s)).filter((a) => a.nominees.length);
  // A night of games has awards that don't say so ("Best Narrative"): a title there is a game's, not a film's.
  if (awards.filter((a) => a.kind === 'game').length > 4) for (const a of awards) if (a.kind === 'film') a.kind = 'game';
  return { ...night(s), awards };
}

module.exports = { readPage, clean, untemplate, nomineeOf };
