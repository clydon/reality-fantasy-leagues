// The Challenge's season pages on two wikis, read by a program (docs/SURVEY-challenge.md): Wikipedia's and the fan wiki's (thechallenge.fandom.com),
// both under CC BY-SA, both through their own APIs. Kept by different people, and each with the same chart since the fifth season: a row for
// everybody (or every pair), a column an episode, and a colour in each cell for what happened to them there.
//
// What a cell says is never guessed from its word: WIN is the daily on one season and the elimination on another. Under every chart is its legend, a
// swatch of each colour and a sentence ("The contestant won in the Gulag"), so a cell is read by its colour's own sentence, on its own page.
//
//   urlOf(source, key)   a season's page on 'wikipedia' or the 'fan-wiki', key being its number (or AS1, USA2, WC)
//   chartOf(page)    { unit, columns: [{ label, from, to, finale }], rows: [{ who, at: [{ word, says, is }] }] }
//                    `is`: { daily, power, named, elim: 'won'|'lost'|'draw', left: 'out'|'daily'|'quit'|'medical'|'removed', end: 'won'|'lost', safe, away },
//                    and of a pair: `partner` (it was the other one's doing), `one` (one of them left and the other stayed)
//   guideOf(page)    a row a daily: { from, to, challenge, winners, sentIn, game, won, out }, as the cells' words
//   castOf(page)     [{ name, side, from, finish, gender }]
//   episodesOf(page) its own list of them: { n, title, date }
//   facesOf(page)    the fan wiki's face of each of them, by the name of their own page and of the picture
//   wayBackOf(page)  where whoever's sent home can win their way back: who did, who's gone for good, and in which episode
//   sidesOf(page)    who was on which team each week, where the page charts it
//   teamsOf(page)    who's on each team, where it has them in columns
//   pairsOf(page)    who began with whom, where it has them in a row; partnersOf(page, n): in one week, where it charts that; teamWeeksOf(page): the weeks
//                    that chart has them in teams
//   agree(a, b)      two charts of one season side by side: how much they both say, and where they differ
//
// It says nothing yet of the show's own questions: those are its rulebook's (docs/SHOW-GAPS.md, row 2). Pure: `page` is the API's answer.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { gridsIn, words } = require('./html-table.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const htmlOf = (page) => {
  const t = page && page.parse ? page.parse.text : '';
  return typeof t === 'string' ? t : (t && t['*']) || '';
};
const text = (c) => (c ? c.text.replace(/\s+/g, ' ').trim() : '');
const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const uniq = (xs) => [...new Set(xs)];

/** Each season's page: Wikipedia's title, and the fan wiki's where it's another. By the show's own number; AS1 to 5, USA1 and 2 and WC are its other shows. */
const TITLES = {
  1: ['Road Rules: All Stars'],
  2: ['Real World/Road Rules Challenge (season)', 'Real World/Road Rules Challenge'],
  3: ['Real World/Road Rules Challenge 2000'],
  4: ['Real World/Road Rules Extreme Challenge'],
  5: ['Real World/Road Rules Challenge: Battle of the Seasons'],
  6: ['Real World/Road Rules Challenge: Battle of the Sexes'],
  7: ['Real World/Road Rules Challenge: The Gauntlet'],
  8: ['Real World/Road Rules Challenge: The Inferno'],
  9: ['Real World/Road Rules Challenge: Battle of the Sexes 2'],
  10: ['Real World/Road Rules Challenge: The Inferno II'],
  11: ['Real World/Road Rules Challenge: The Gauntlet 2'],
  12: ['Real World/Road Rules Challenge: Fresh Meat'],
  13: ['Real World/Road Rules Challenge: The Duel'],
  14: ['Real World/Road Rules Challenge: The Inferno 3'],
  15: ['Real World/Road Rules Challenge: The Gauntlet III'],
  16: ['Real World/Road Rules Challenge: The Island'],
  17: ['Real World/Road Rules Challenge: The Duel II'],
  18: ['Real World/Road Rules Challenge: The Ruins'],
  19: ['The Challenge: Fresh Meat II'],
  20: ['The Challenge: Cutthroat (2010 season)', 'The Challenge: Cutthroat (2010)'],
  21: ['The Challenge: Rivals'],
  22: ['The Challenge: Battle of the Exes'],
  23: ['The Challenge: Battle of the Seasons'],
  24: ['The Challenge: Rivals II'],
  25: ['The Challenge: Free Agents'],
  26: ['The Challenge: Battle of the Exes II'],
  27: ['The Challenge: Battle of the Bloodlines'],
  28: ['The Challenge: Rivals III'],
  29: ['The Challenge: Invasion of the Champions'],
  30: ['The Challenge XXX: Dirty 30'],
  31: ['The Challenge: Vendettas'],
  32: ['The Challenge: Final Reckoning'],
  33: ['The Challenge: War of the Worlds'],
  34: ['The Challenge: War of the Worlds 2'],
  35: ['The Challenge: Total Madness'],
  36: ['The Challenge: Double Agents'],
  37: ['The Challenge: Spies, Lies & Allies'],
  38: ['The Challenge: Ride or Dies'],
  39: ['The Challenge: Battle for a New Champion'],
  40: ['The Challenge 40: Battle of the Eras'],
  41: ['The Challenge: Vets & New Threats'],
  42: ['The Challenge: Cutthroat (2026 season)', 'The Challenge: Cutthroat (2026)'],
  AS1: ['The Challenge: All Stars season 1', 'The Challenge: All Stars 1'],
  AS2: ['The Challenge: All Stars season 2', 'The Challenge: All Stars 2'],
  AS3: ['The Challenge: All Stars season 3', 'The Challenge: All Stars 3'],
  AS4: ['The Challenge: All Stars season 4', 'The Challenge: All Stars 4'],
  AS5: ['The Challenge: All Stars season 5', 'The Challenge All Stars: Rivals'],
  USA1: ['The Challenge: USA season 1', 'The Challenge: USA 1'],
  USA2: ['The Challenge: USA season 2', 'The Challenge: USA 2'],
  WC: ['The Challenge: World Championship'],
};
const API = { wikipedia: 'https://en.wikipedia.org/w/api.php', 'fan-wiki': 'https://thechallenge.fandom.com/api.php' };
/** The address to ask one of the two for a season's page. */
const urlOf = (source, key) => {
  const t = TITLES[key];
  if (!t || !API[source]) return null;
  return `${API[source]}?action=parse&page=${encodeURIComponent(source === 'wikipedia' ? t[0] : t[1] || t[0])}&prop=text&format=json&formatversion=2&redirects=1&disableeditsection=1&disablelimitreport=1`;
};

/** The few colours the pages write by name, as the others write them. */
const NAMED = { gold: '#ffd700', yellow: '#ffff00', orange: '#ffa500', lightgreen: '#90ee90', lightblue: '#add8e6', white: '#ffffff', black: '#000000', red: '#ff0000', gray: '#808080', grey: '#808080', silver: '#c0c0c0', pink: '#ffc0cb', salmon: '#fa8072', tomato: '#ff6347', cyan: '#00ffff', aqua: '#00ffff', lime: '#00ff00', violet: '#ee82ee', plum: '#dda0dd', khaki: '#f0e68c', tan: '#d2b48c', lightgrey: '#d3d3d3', lightgray: '#d3d3d3', limegreen: '#32cd32', cornflowerblue: '#6495ed', skyblue: '#87ceeb', lightpink: '#ffb6c1' };
const colour = (c) => {
  const s = String(c || '').toLowerCase().trim();
  if (NAMED[s]) return NAMED[s];
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  return !m ? s : `#${m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]}`;
};

/** Each colour's own sentences, from the swatches beside the charts, in the page's order: some pages use one colour for two things. */
function legendOf(html) {
  const out = new Map();
  const swatch = /<(span|div|td|dt|p)[^>]*background(?:-color)?:\s*([#a-z0-9]+)[^>]*>(?:\s|&#160;|&nbsp;|<\/?span[^>]*>)*<\/\1>([\s\S]{0,600}?)(?=<(?:span|div|td|dt)[^>]*background|<\/(?:p|dd|dl|li|div|table)>|<h[2-6])/gi;
  for (let m = swatch.exec(html); m; m = swatch.exec(html)) {
    const says = words(m[3]).replace(/^[\s/:–-]+/, '');
    // A coloured cell of a table is no swatch: a legend speaks of somebody.
    if (!/^(the|this|an?) (contestants?|teams?|players?|mercenar)/i.test(says) || /\bis on the\b/.test(says)) continue;
    out.set(colour(m[2]), [...(out.get(colour(m[2])) || []), says]);
  }
  return out;
}

/** Where two of them are sent against each other and one goes home, by the name each season gives it. */
const PLACE = '(?:gauntlet|inferno|duel|exile|ruins|gulag|jungle|dome|arena|pit|presidio|ring|armageddon|killing floor|proving ground|purgatory|crater|lair|zone|elimination(?: round)?)';
const re = (s) => new RegExp(s.replace(/PLACE/g, PLACE));
const SAYS = {
  // The final: its own words, never the daily's ("won the challenge and an advantage in the Final Challenge").
  daily: /won (the |a )?(daily |individual |second-to-last |week's )?(challenge|mission|competition, making)|(came in|finished) first in the (challenge|mission)|won the "[^"]+" mission|was the (power couple|winning captain)|on the winning team/,
  final: /final (challenge|mission)|the competition\b|in the final\b|by default after the other team forfeited|team forfeited/,
  finalWon: /\b(won|finished first in) (the |their )?(final|competition)|and won\b|won by default/,
  finalLost: /lost|did not win|second|third|eliminated|runner-up|quit|withdrew|disqualified|forfeited|removed/,
  quit: /withdrew|\bquit\b|left the (game|competition)|forced to leave/,
  medical: /medical|injur|illness/,
  removed: /disqualif|removed from/,
  atDaily: /eliminated (at|in) the (daily )?challenge\b|(came in|placed|finishing) last in the (daily )?challenge/,
  won: re("won (in |the elimination (round )?in )?(the |an )?PLACE|won in the elimination|(into|for|placed in) (the )?PLACE[^.]*\\bwon\\b|thr[eo]w themselves into PLACE and won"),
  lost: re("(lost|eliminated|disqualified) (in |at )?(the |an )?PLACE|(into|for|in) (the )?PLACE[^.]*(\\blost\\b|was eliminated)"),
  notIn: /not have to compete|did not compete|safe from|not selected|not chosen|not (been )?(picked|voted)|exempt|immune from|protected|did not have to|not eligible|subject to|after winning in/,
  named: /\b(nominated|selected|chosen|voted|put|placed|sent|volunteered|targeted|eligible to be picked)\b[^.]*\b(for|into|to)\b/,
  notNamed: /not (selected|chosen|picked|eligible|nominated) (during|to be nominated|for)|not part of the troika|selected for the (tribunal|authority|troika)|placed in the top|selected (a team|the|an)|picked teams|nominated a teammate|exempt from|choose the teams|chose the teams|granted|saved from being nominated|\bput (another|a) (team|pair) into|a penalty for/,
};

/** What a legend's sentence says happened to somebody. Nothing it doesn't say: one it can't tell answers null. */
function meaning(says) {
  const s = ` ${String(says || '').toLowerCase().replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/ (after|because|when) their opponents? .*/, ' ')} `;
  const is = {};
  // Whose doing it was: a pair's row says it of one of them, and whether the other went too or stayed with somebody new.
  const saved = /but was saved|but (they were |was )?not eliminated|result was not revealed/.test(s);
  if (/not revealed/.test(s)) return null;
  if (SAYS.daily.test(s)) is.daily = true;
  if (/mercenaries won/.test(s)) return { elim: 'won', joined: true };
  if (!is.daily && SAYS.final.test(s)) {
    const away = SAYS.medical.test(s) ? 'medical' : SAYS.quit.test(s) ? 'quit' : SAYS.removed.test(s) ? 'removed' : null;
    // Leaving "the competition" is leaving the show, in any week; losing "the final challenge" is the end of it.
    if (away && !/final|forfeited/.test(s)) is.left = away;
    else if (away) Object.assign(is, { left: away, end: 'lost' });
    else if (SAYS.finalWon.test(s) && !/did not win|not going to win|weren't going/.test(s)) is.end = 'won';
    else if (SAYS.finalLost.test(s)) is.end = 'lost';
  } else if (!saved) {
    if (SAYS.medical.test(s)) is.left = 'medical';
    else if (SAYS.quit.test(s)) is.left = 'quit';
    else if (SAYS.removed.test(s)) is.left = 'removed';
    else if (SAYS.atDaily.test(s) && /eliminated/.test(s)) is.left = 'daily';
  }
  if (/partner|teammate|bloodline/.test(s) && is.left) is[/later received a replacement/.test(s) ? 'one' : 'partner'] = true;
  if (!is.end) {
    const beside = s.replace(/safe from (the |an )?[a-z ]+/g, ' ');
    if (/draw, but they were not eliminated/.test(s)) is.elim = 'draw';
    else if (SAYS.won.test(beside) && !SAYS.notIn.test(beside)) is.elim = 'won';
    else if (SAYS.lost.test(beside) && !/not have to compete/.test(s)) {
      is.elim = 'lost';
      if (!is.left && !/compete in the next elimination/.test(s)) is.left = 'out';
    }
    // Two of a family, sent in for each other: the other one stood there, and this one stays or goes by it.
    if (is.elim && /(their|contestant's) bloodline was placed/.test(s)) {
      delete is.elim;
      is.partner = is.named = true;
    }
    // Voted out, or out by a rule of the season's: gone, with nobody faced for it.
    if (!is.left && !is.elim && !saved && /was (automatically |permanently )?eliminated|was voted out|got sent home/.test(s)) is.left = 'out';
  }
  if (is.elim || (SAYS.named.test(s) && !SAYS.notNamed.test(s)) || /nominated by the (troika|tribunal)/.test(s)) is.named = true;
  if (/won (the|a) (freshlook|aztec|life ?-?s|captain's|face-off|"stake|stake|"royal|purge)|life ?saver but did not|part of the (tribunal|troika|authority|agency|power team|double agents)|in the tribunal|power couple|team captain|captain of|winning captain/i.test(s)) is.power = true;
  if (/sat out|rogue agent|did not compete in the (daily )?challenge|did not have to participate in the challenge/.test(s)) is.away = true;
  if (!is.elim && !is.left && !is.end) is.safe = true;
  return is;
}

const WORDS = /^(safe|win|won|out|elim|lost?|risk|save|nom|n\/a|—n\/a)$/i;
const isCount = (t) => /^\d+(\s*\/\s*\d+)*$/.test(t);
/** The columns of a chart: which aired episode each is ("9/10": both), and the last, the finale's. */
function columnsOf(grid) {
  const depth = grid.findIndex((r) => r.filter((c) => isCount(text(c))).length >= 4);
  if (depth < 0) return null;
  const head = grid[depth];
  const start = head.findIndex((c) => isCount(text(c)));
  const cols = [];
  for (let c = start; c < head.length; c++) {
    const label = text(head[c]);
    const finale = /final/i.test(label);
    const nums = (label.match(/\d+/g) || []).map(Number);
    if (!nums.length && !finale) continue;
    cols.push({ c, label, from: nums[0] ?? null, to: nums[nums.length - 1] ?? null, finale });
  }
  return { depth, start, cols };
}
/** Of a colour's sentences, the first the cell's own word can mean: nobody SAFE went home, and nobody OUT stayed. */
function sentenceFor(word, all) {
  const can = (is) => {
    if (!is) return false;
    if (/^(safe|win|won|save|risk|nom|high)$/i.test(word)) return !is.left && !is.end;
    if (/^out$/i.test(word)) return !!is.left || is.end === 'lost' || is.elim === 'lost';
    return true;
  };
  return all.find((t) => can(meaning(t))) || null;
}
const isGuide = (g) => g.slice(0, 3).some((r) => r.some((c) => /^(challenge|mission)$/i.test(text(c)))) && g.slice(0, 3).some((r) => r.some((c) => /winner|won/i.test(text(c))));

/** Every table with a column an episode, and what its colours say on this page. */
function charts(page) {
  const html = htmlOf(page);
  const legend = legendOf(html);
  return gridsIn(html)
    .filter((g) => g.length > 7 && !isGuide(g) && !g.slice(0, 2).some((r) => r.some((c) => /^title$/i.test(text(c)))))
    .map((grid) => ({ grid, legend, at: columnsOf(grid) }))
    .filter((x) => x.at && x.at.cols.length >= 5);
}

/**
 * The season's own chart of what happened to everybody; null where the page has none. `means`: a season's own sentences, where one says something no other
 * season's does ([[of the sentence, what it is]]; The Island's face-off is won for a key, and the vote after it sends somebody home).
 */
function chartOf(page, means = []) {
  const tell = (says) => (means.find(([re]) => re.test(says)) || [])[1] || meaning(says);
  const all = charts(page).map((x) => {
    const rows = [];
    // One page's heads stand a column to the right of what's under them.
    const under = x.grid.slice(x.at.depth + 1);
    const off = x.at.start > 1 && under.filter((r) => WORDS.test(text(r[x.at.start - 1]))).length > under.length / 2 ? 1 : 0;
    for (const r of under) {
      const who = uniq(r.slice(0, x.at.start).map(text)).filter((t) => t && !WORDS.test(t)).pop();
      if (!who || isCount(who) || /^(contestants?|teams?|players?|episodes?)$/i.test(who) || who.length > 60) continue;
      const one = {
        who,
        at: x.at.cols.map(({ c }) => {
          const cell = r[c - off];
          const word = text(cell);
          // (An empty one with a colour is the gap after somebody's gone.)
          const says = word && cell.bg ? sentenceFor(word, x.legend.get(colour(cell.bg)) || []) : null;
          // SAFE is the one word they leave plain, and it's never anything else.
          return { word, says, is: says ? { ...tell(says) } : /^safe$/i.test(word) ? { safe: true } : null };
        }),
      };
      // One page gives everybody a second row, for who they voted for: the one that says what happened is kept.
      const other = rows.findIndex((o) => o.who === who);
      const told = (o) => o.at.filter((a) => WORDS.test(a.word)).length;
      if (other < 0) rows.push(one);
      else if (told(one) > told(rows[other])) rows[other] = one;
    }
    const told = rows.flatMap((r) => r.at).filter((a) => a.is && (a.is.elim || a.is.left || a.is.daily || a.is.end)).length;
    // The chart is the one that speaks its own few words; who voted for whom is coloured too, and by the same legend.
    const words = rows.flatMap((r) => r.at).filter((a) => WORDS.test(a.word)).length;
    // The last week before the final can stand under the finale's own head (The Island): it's the episode after the one before it.
    const columns = x.at.cols.map(({ label, from, to, finale }) => ({ label, from, to, finale }));
    const lastOf = columns.length - 1;
    columns.forEach((col, i) => {
      const before = columns.slice(0, i).filter((c) => !c.finale).pop();
      if (col.finale && i < lastOf && before && rows.some((r) => WORDS.test(r.at[i].word)) && !rows.some((r) => r.at[i].is && r.at[i].is.end)) Object.assign(col, { label: String(before.to + 1), from: before.to + 1, to: before.to + 1, finale: false });
    });
    // A cell of its own before the word, coloured for the team they were on that day: it says nothing, and most rows leave it empty.
    const chip = columns.map((col, i) => {
      const next = columns[i + 1];
      const with_ = next && next.label === col.label ? rows.filter((r) => r.at[i + 1].word) : [];
      return with_.length > 0 && with_.filter((r) => !r.at[i].word).length * 2 > with_.length;
    });
    const kept = (xs) => xs.filter((_, i) => !chip[i]);
    return { rows: rows.map((r) => ({ ...r, at: kept(r.at) })), columns: kept(columns), told, words };
  });
  const best = all.filter((x) => x.told).sort((a, b) => b.words - a.words || b.told - a.told)[0];
  if (!best) return null;
  const pairs = best.rows.filter((r) => / (&|and) /.test(r.who)).length > best.rows.length / 2;
  return { unit: pairs ? 'pair' : 'person', columns: best.columns, rows: best.rows };
}

/**
 * Where whoever's sent home can win a way back in (the Redemption House, the Ex-ile), that part of the page's own chart: [{ who, at: [{ n, back, gone }] }], a
 * row a person or a pair and only the episodes that settled something. `back`: in the game again; `gone`: out of that place for good. [] where a page has none.
 */
function wayBackOf(page) {
  const html = htmlOf(page);
  const heads = [...html.matchAll(/<h[2-4][^>]*>[\s\S]*?<\/h[2-4]>/g)].map((m) => ({ i: m.index, id: (/id="([^"]+)"/.exec(m[0]) || [])[1] || '' }));
  const out = [];
  heads.forEach((h, k) => {
    if (!/^(redemption|ex-?ile)_progress$|^battle_of_the_ex-?iled$/i.test(h.id)) return;
    const part = html.slice(h.i, (heads[k + 1] || { i: html.length }).i);
    const legend = legendOf(part);
    for (const g of gridsIn(part)) {
      const top = g.findIndex((r) => r.filter((c) => isCount(text(c))).length >= 2);
      if (top < 0) continue;
      const start = g[top].findIndex((c) => isCount(text(c)));
      for (const r of g.slice(top + 1)) {
        const who = uniq(r.slice(0, start).map(text)).filter(Boolean).pop();
        if (!who || !r.slice(start).some((c) => /^[A-Z]{2,5}$/.test(text(c)))) continue;
        const at = [];
        g[top].forEach((c, i) => {
          const word = i < start || !isCount(text(c)) || !r[i] ? '' : text(r[i]);
          const says = word && r[i].bg ? (legend.get(colour(r[i].bg)) || [])[0] || '' : '';
          const n = Number((text(c).match(/\d+/g) || []).pop());
          const is = /returned to the/.test(says) ? 'back' : /remained in/.test(says) ? null : /eliminated|withdrew|disqualified|removed/.test(says) ? 'gone' : null;
          if (is && !at.some((x) => x.n === n && x[is])) at.push({ n, [is]: true });
        });
        out.push({ who, at });
      }
    }
  });
  return out;
}

/** Who was on which side each week: a chart whose cells are a few names said over and over, and none of them what happened. */
function sidesOf(page) {
  for (const x of charts(page)) {
    const rows = x.grid.slice(x.at.depth + 1).filter((r) => text(r[x.at.start - 1]));
    const said = rows.flatMap((r) => x.at.cols.map(({ c }) => text(r[c]))).filter(Boolean);
    const kinds = uniq(said);
    if (said.length < 30 || kinds.length > 14 || kinds.some((k) => /^(safe|win|won|out|elim)$/i.test(k))) continue;
    return { columns: x.at.cols.map(({ label, from, to, finale }) => ({ label, from, to, finale })), rows: rows.map((r) => ({ who: uniq(r.slice(0, x.at.start).map(text)).filter(Boolean).pop(), at: x.at.cols.map(({ c }) => text(r[c])) })) };
  }
  return null;
}

/** Who's on each team, where the page has a column a team and their short names under it: Map(short name → "Red Team"). */
function teamsOf(page) {
  for (const g of gridsIn(htmlOf(page))) {
    const isTeam = (t) => /^team \S|\S team$|^era [ivx]+$/i.test(t);
    const h = g.slice(0, 2).findIndex((r) => uniq(r.map(text)).filter(isTeam).length > 1);
    if (h < 0) continue;
    const at = g[h].map((c, i) => (isTeam(text(c)) ? i : -1)).filter((i) => i >= 0);
    // (Pairs listed under their team take two columns each: the other tables say it plainly.)
    if (uniq(at.map((i) => text(g[h][i]))).length !== at.length) continue;
    const out = new Map();
    for (const r of g.slice(h + 1)) for (const i of at) if (text(r[i])) out.set(text(r[i]), text(g[h][i]));
    if (out.size >= at.length * 3) return out;
  }
  return null;
}

/** Who began the season with whom, a pair a row: [[name, name]]. A column for each of the two, the order they were picked in ("Pick #"), or a family's two ("Bloodline"). */
function pairsOf(page) {
  for (const g of gridsIn(htmlOf(page))) {
    const [him, her] = [/^male partner$/i, /^female partner$/i].map((re) => g[0].findIndex((c) => re.test(text(c))));
    if (him >= 0 && her >= 0 && g.length > 4) return g.slice(1).map((r) => [text(r[him]), text(r[her])]).filter(([a, b]) => a && b);
    const h = g.slice(0, 3).findIndex((r) => /^pick #$/i.test(text(r[0])) || r.some((c) => /^bloodline$/i.test(text(c))));
    if (h < 0) continue;
    const heads = g[h].map(text);
    const at = /^pick #$/i.test(heads[0]) ? [1, 2] : [0, heads.findIndex((t) => /^bloodline$/i.test(t))];
    const out = g.slice(h + 1).map((r) => at.map((i) => text(r[i]))).filter(([a, b]) => a && b && a !== b);
    if (out.length > 3) return out;
  }
  return [];
}
/** Which of a chart of partners' columns says a team for everybody still in, and not a person: [{ from, to, sides: Map(short name → team) }] (Spies, Lies & Allies). */
function teamWeeksOf(page) {
  for (const x of charts(page)) {
    const rows = x.grid.slice(x.at.depth + 1).map((r) => ({ who: uniq(r.slice(0, x.at.start).map(text)).filter(Boolean).pop(), r })).filter((y) => y.who);
    const people = new Set(rows.map((y) => y.who));
    const cols = x.at.cols.filter((c) => !c.finale);
    // The chart of partners: its first week is nobody but each other.
    if (!cols.length || rows.filter((y) => people.has(text(y.r[cols[0].c]))).length < rows.length / 2) continue;
    return cols.flatMap(({ c, from, to }) => {
      const said = rows.map((y) => [y.who, text(y.r[c])]).filter(([, t]) => t && !/n\/a/i.test(t));
      const teams = uniq(said.map(([, t]) => t));
      return said.length > 5 && teams.length < 6 && !teams.some((t) => people.has(t)) ? [{ from, to, sides: new Map(said) }] : [];
    });
  }
  return [];
}
/** Who was with whom in one week, where the page charts it a partner a cell: [[name, name]], by the chart's short names. */
function partnersOf(page, n) {
  for (const x of charts(page)) {
    const rows = x.grid.slice(x.at.depth + 1).map((r) => ({ who: uniq(r.slice(0, x.at.start).map(text)).filter(Boolean).pop(), r })).filter((y) => y.who);
    const col = x.at.cols.find((c) => !c.finale && c.from <= n && n <= c.to);
    if (!col) continue;
    const of = new Map(rows.map(({ who, r }) => [who, text(r[col.c])]));
    const out = [...of].filter(([who, w]) => of.get(w) === who && who < w);
    if (out.length > 3) return out;
  }
  return [];
}

/** A row a daily, by its heads: `head` is every heading over a column, joined. */
function guideOf(page) {
  const out = [];
  for (const g of gridsIn(htmlOf(page)).filter(isGuide)) {
    const depth = g.findIndex((r) => /^\d+(\s*[/–-]\s*\d+)*$/.test(text(r[0])));
    if (depth < 1) continue;
    const heads = g[depth].map((_, c) => uniq(g.slice(0, depth).map((r) => text(r[c]))).join(' ').toLowerCase());
    const of = (r, re, not) => uniq(heads.map((h, c) => (re.test(h) && !(not && not.test(h)) ? text(r[c]) : '')).filter((t) => t && !/^(—|–|-|n\/a|—n\/a|none)$/i.test(t)));
    for (const r of g.slice(depth)) {
      const nums = (text(r[0]).match(/\d+/g) || []).map(Number);
      if (!nums.length) continue;
      out.push({
        from: nums[0],
        to: nums[nums.length - 1],
        challenge: of(r, /\b(challenge|mission)$/, /winner|type/)[0] || null,
        gender: of(r, /gender/)[0] || null,
        // (A mission's outcome is whose day it was; an elimination's is another thing.)
        winners: of(r, /mission outcome winner|winner/, /(?<!mission )outcome|pick|selection|vote/),
        sentIn: of(r, /contestants|selections|nominees|voted in|called out|pick/, /outcome/),
        game: of(r, /game$/)[0] || null,
        won: of(r, /outcome.*winner|winner.*outcome/),
        out: of(r, /eliminated|loser/),
        heads: Object.fromEntries(heads.map((h, c) => [h, text(r[c])])),
      });
    }
  }
  return out;
}

/** Everybody on it, by the name the page gives in full, with their side and whether they're listed among the men or the women. */
function castOf(page) {
  const out = [];
  // Two teams' tables stand side by side, each under its own caption: a caption as a row of its own says whose names come next.
  const html = htmlOf(page).replace(/<caption\b[^>]*>([\s\S]*?)<\/caption>/gi, '<tr><th>$1</th></tr>');
  for (const g of gridsIn(html)) {
    const h = g.slice(0, 3).findIndex((r) => r.some((c) => /^finish$/i.test(text(c))));
    // (A table of points by leg ends in a Finish too.)
    if (h < 0 || g[h].some((c) => isCount(text(c)))) continue;
    let gender = null;
    let side = null;
    let at = null;
    for (const r of g) {
      const cells = r.map(text);
      const kinds = uniq(cells.filter(Boolean));
      if (cells.some((t) => /^finish$/i.test(t))) {
        at = { finish: cells.findIndex((t) => /^finish$/i.test(t)), from: cells.findIndex((t) => /original season|known for/i.test(t)) };
        const head = cells[0] || '';
        gender = /\bfemale|\bwomen/i.test(head) ? 'Woman' : /\bmale|\bmen\b/i.test(head) ? 'Man' : null;
        if (!/contestant|partner|player|team|alumni|male/i.test(head)) side = head;
        // Two partners in a row of their own: a column each.
        at.names = cells.map((t, i) => (/^(male partner|female partner|alumni|fresh meat|bloodline)$/i.test(t) ? i : -1)).filter((i) => i >= 0);
        at.men = /^male partner$/i.test(cells[at.names[0]] || '');
        continue;
      }
      if (kinds.length === 1 && / team$/i.test(kinds[0])) {
        side = kinds[0].replace(/ team$/i, '');
        at = null;
        continue;
      }
      if (!at || kinds.length < 2) continue;
      const names = at.names.length ? at.names.map((i) => ({ name: cells[i], gender: !at.men ? null : i === at.names[0] ? 'Man' : 'Woman' })) : [{ name: cells.slice(0, at.from > 0 ? at.from : at.finish).filter(Boolean).pop(), gender }];
      for (const n of names) if (n.name && n.name.length < 60 && !out.some((x) => x.name === n.name)) out.push({ name: n.name, side, from: at.from >= 0 ? cells[at.from] : null, finish: cells[at.finish], gender: n.gender });
    }
  }
  return out;
}

/** The first seasons' teams, before anybody was sent home: a table a team under its own caption, "Player" and where they came from, with no Finish. */
function rosterOf(page) {
  const out = [];
  for (const m of htmlOf(page).matchAll(/<caption\b[^>]*>([\s\S]*?)<\/caption>([\s\S]*?)<\/table>/gi)) {
    const side = words(m[1]);
    if (!/ team$/i.test(side)) continue;
    const [grid] = gridsIn(`<table>${m[2]}</table>`);
    if (!grid || !/^player$/i.test(text(grid[0][0]))) continue;
    for (const r of grid.slice(1)) if (text(r[0]) && !out.some((x) => x.name === text(r[0]))) out.push({ name: text(r[0]), side: side.replace(/ team$/i, ''), from: text(r[1]) || null });
  }
  return out;
}
/** How the fan wiki says each of them finished, men and women apart: [{ name, finish, gender, note }] ("Runners-up / in Handsome Reward"; "Replacement"). */
function finishesOf(page) {
  const out = [];
  for (const m of htmlOf(page).matchAll(/<caption\b[^>]*>\s*((?:Fe)?male) contestants?\s*<\/caption>([\s\S]*?)<\/table>/gi)) {
    const [grid] = gridsIn(`<table>${m[2]}</table>`);
    const at = grid ? grid[0].findIndex((c) => /^finish$/i.test(text(c))) : -1;
    if (at < 0) continue;
    for (const r of grid.slice(1)) {
      const [name, ...note] = text(r[at - 1]).split(' / ');
      if (name) out.push({ name, finish: text(r[at]), gender: /^fe/i.test(m[1]) ? 'Woman' : 'Man', note: note.join(' / ') });
    }
  }
  return out;
}

/** The episode each of them finished in, by its title, where the page's cast tables say: [{ name, title }] ("Runner-up / in Handsome Reward"). */
function finishedIn(page) {
  const out = [];
  for (const g of gridsIn(htmlOf(page))) {
    const h = g.slice(0, 3).findIndex((r) => r.some((c) => /^finish$/i.test(text(c))));
    if (h < 0) continue;
    const at = g[h].findIndex((c) => /^finish$/i.test(text(c)));
    for (const r of g.slice(h + 1)) {
      const title = text(r[at]).split('/').map((x) => x.trim()).find((x) => /^in /i.test(x));
      if (title) for (const name of uniq(r.slice(0, at).map((c) => text(c).split('/')[0].trim()).filter(Boolean))) out.push({ name, title: title.replace(/^in /i, '') });
    }
  }
  return out;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** The page's own list of episodes: [{ n, title, date }], by its own numbers. */
function episodesOf(page) {
  for (const g of gridsIn(htmlOf(page))) {
    const h = g.slice(0, 3).findIndex((r) => r.some((c) => /original (air|release)|air ?date/i.test(text(c))));
    if (h < 0) continue;
    const heads = g[h].map(text);
    const at = { n: heads.findIndex((t) => /in season/i.test(t.replace(/\W+/g, ' '))), date: heads.findIndex((t) => /original (air|release)|air ?date/i.test(t)) };
    if (at.n < 0) at.n = 0;
    const out = g.slice(h + 1).flatMap((r) => {
      const cells = r.map(text);
      const d = /([A-Za-z]+) (\d{1,2}), (\d{4})/.exec(cells[at.date] || '');
      const month = d ? MONTHS.indexOf(d[1].toLowerCase()) : -1;
      const title = cells.slice(at.n + 1, at.date).filter(Boolean).pop() || '';
      return /^\d+$/.test(cells[at.n] || '') && month >= 0 ? [{ n: Number(cells[at.n]), title: title.replace(/^["“]|["”]$/g, ''), date: `${d[3]}-${String(month + 1).padStart(2, '0')}-${d[2].padStart(2, '0')}` }] : [];
    });
    if (out.length > 3) return out;
  }
  return [];
}

const unescaped = (s) => s.replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/**
 * Everybody the fan wiki's cast table has a face for: [{ who: their own page's title, file: the season's portrait of them, icon }]. The table's own are cut to
 * 90 pixels; the picture each was cut from is there under the same name without "Icon", for most seasons.
 */
function facesOf(page) {
  const out = [];
  for (const m of htmlOf(page).matchAll(/<a href="\/wiki\/[^"]+" title="([^"]+)"[^>]*><img [^>]*data-image-name="(([^"]*?)[ _]?Icon[^".]*\.\w+)"/gi)) {
    const who = unescaped(m[1]);
    if (!out.some((x) => x.who === who)) out.push({ who, file: unescaped(m[3]).replace(/ /g, '_'), icon: unescaped(m[2]) });
  }
  return out;
}

/** Which of the cast a page's short name is: the whole name, the nickname in quotes, or the one person whose name has every word of it. */
function personFor(short, cast) {
  const s = plain(short);
  const nick = (n) => plain((/["“”]([^"“”]+)["“”]/.exec(n) || [])[1]);
  const only = (xs) => (xs.length === 1 ? xs[0] : null);
  const full = (n) => plain(n.replace(/["“”][^"“”]*["“”]/g, ' '));
  return (
    only(cast.filter((c) => plain(c.name) === s || full(c.name) === s)) ||
    only(cast.filter((c) => nick(c.name) === s)) ||
    only(cast.filter((c) => s && s.split(' ').every((w, i, all) => plain(c.name).split(' ').some((x) => x === w || (i === all.length - 1 && w.length === 1 && x.startsWith(w)))))) ||
    null
  );
}

const KINDS = ['daily', 'elim', 'gone', 'end'];
const said = (is, k) => (k === 'gone' ? (is.left ? true : null) : is[k] || null);
/** Columns that share a label, where the other chart has one for them: what happened in any of them. */
function folded(chart, other) {
  const count = (c, label) => c.columns.filter((x) => x.label === label).length;
  const keep = chart.columns.map((x, i) => i).filter((i) => chart.columns.findIndex((x) => x.label === chart.columns[i].label) === i || count(other, chart.columns[i].label) !== 1);
  if (keep.length === chart.columns.length) return chart;
  const at = (r) =>
    keep.map((i) => {
      const { label } = chart.columns[i];
      if (count(other, label) !== 1) return r.at[i];
      const mine = r.at.filter((x, k) => chart.columns[k].label === label && x.is);
      return mine.length ? { ...mine[0], is: Object.assign({}, ...mine.map((x) => x.is)), says: mine.map((x) => x.says).filter(Boolean).join(' + ') } : r.at[i];
    });
  return { ...chart, columns: keep.map((i) => chart.columns[i]), rows: chart.rows.map((r) => ({ ...r, at: at(r) })) };
}
/** Two charts' columns side by side, where they aren't cut alike ("9/10" and "9"): by their label, the same one of those that share it. */
function columnBeside(a, i, b) {
  const nth = (cols, k) => cols.slice(0, k).filter((x) => x.label === cols[k].label).length;
  const j = b.findIndex((x, k) => x.label === a[i].label && nth(b, k) === nth(a, i));
  return j >= 0 ? j : a[i].finale ? b.findIndex((x) => x.finale) : -1;
}
/** Two charts of one season side by side: { same, cells, differ: [{ who, label, key, a, b }], onlyA, onlyB }, of what happened and never of the words they use. */
function agree(one, two) {
  const [a, b] = [folded(one, two), folded(two, one)];
  const out = { same: 0, cells: 0, differ: [], onlyA: [], onlyB: [] };
  const key = (w) => plain(w).split(' and ').map((x) => x.trim()).sort().join('+');
  const theirs = new Map(b.rows.map((r) => [key(r.who), r]));
  for (const r of a.rows) {
    const o = theirs.get(key(r.who));
    if (!o) {
      out.onlyA.push(r.who);
      continue;
    }
    theirs.delete(key(o.who));
    a.columns.forEach((col, i) => {
      const j = columnBeside(a.columns, i, b.columns);
      const [x, y] = [r.at[i], j < 0 ? null : o.at[j]];
      if (!x || !y || !x.is || !y.is) return;
      for (const k of KINDS) {
        out.cells++;
        const [p, q] = [said(x.is, k), said(y.is, k)];
        if (p === q) out.same++;
        else out.differ.push({ who: r.who, label: col.label, key: k, a: p, b: q, says: [x.says, y.says] });
      }
    });
  }
  out.onlyB = [...theirs.values()].map((r) => r.who);
  return out;
}

module.exports = { TITLES, urlOf, legendOf, meaning, chartOf, wayBackOf, sidesOf, teamsOf, teamWeeksOf, pairsOf, partnersOf, rosterOf, finishesOf, finishedIn, guideOf, castOf, episodesOf, facesOf, personFor, folded, agree };
