// Survivor's two wikis, read by a program: Wikipedia's season page and the Survivor Wiki's (survivor.fandom.com). Both are
// edited by fans within about a quarter of an hour of an episode ending (their own edit histories, looked at 2026-12-14),
// both give their text under CC BY-SA, and both answer a program through the wiki's API even where the page itself turns a
// plain fetch (or ChatGPT) away. Two sites kept by different people: the redundancy the user asked for (docs/PLAN-diy.md,
// decision 14).
//
// Each season page has the same two tables, laid out a little differently:
//   the episode guide   a row an episode: who won the reward (and who they took along), who won immunity, who went on a
//                       journey or was sent to Exile (where a column is for one of them alone), who went home
//   the voting history  a column a vote, a row a voter: who each person voted for
//
// `read` answers what those two tables settle for one episode: who left and how, who was at Tribal, votes for and against
// (a second vote kept beside the first; "Immune" and "None" in the vote table say no vote was cast and never whether they were there: BACKLOG 891), individual immunity and reward, and who was chosen to come along. Everything else on the checklist is named in `unanswered` and stays another source's. Names on a wiki are first
// names: a person is matched only when one person on the list has that name, and anyone left over is said in `unmatched`.
//
// Pure: `tables.page` is the API's answer for the whole page ({ parse: { text } }). html-table.js turns its tables into grids.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const { gridsIn } = require('./html-table.js');
const { quotedName } = require('../cast-name.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const uniq = (cells) => [...new Set(cells.filter(Boolean))];
/** A cell that says nothing: empty, a dash, "None", "TBD", or only those between its slashes and brackets ("TBD / (TBD)"). */
const blank = (t) => !String(t || '').split(/[\/()\[\],]/).some((part) => part.trim() && !/^(—|–|-|none|tbd|tba|n\/a|·|no vote)$/i.test(part.trim()));

/** Whether two words differ by one letter: changed, dropped or put in. */
function oneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y;
}

/** The people a cell names: the app's own names, by full name or what the show calls them (`called`: cast-listed.js), else by a first
 *  (or only) name one person has. */
function namesIn(text, people, called = {}) {
  const found = [];
  const parts = String(text || '')
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s*(?:\/|,|&|\band\b|\[|\])\s*/)
    .map(plain)
    .filter(Boolean);
  for (const part of parts) {
    // A wiki calls people by the name the show does: a first name, a nickname, sometimes a surname (Kilby). So: the whole
    // name, or any one word of it, when only one person on the list has it.
    const own = people.filter((p) => plain(called[p] || quotedName(p)) === part);
    let hits = own.length === 1 ? own : people.filter((p) => plain(p) === part || plain(p).split(' ').includes(part) || plain(p).startsWith(`${part} `));
    // The whole of a name the show cuts short ("Saiounia", called Sai), or one a letter out ("Kamila").
    if (!hits.length && part.length >= 5) {
      const words = (p) => [plain(called[p] || quotedName(p)), plain(p).split(' ')[0]].filter((w) => w && w.length >= 3);
      hits = people.filter((p) => words(p).some((w) => part.startsWith(w) || oneOff(w, part)));
    }
    if (hits.length === 1 && !found.includes(hits[0])) found.push(hits[0]);
  }
  return found;
}

/** The grid whose head has every one of `marks` somewhere in its first rows. */
const gridWith = (grids, marks) => grids.find((g) => marks.every((m) => g.slice(0, 8).some((row) => row.some((c) => c && m.test(c.text)))));

/** The guide of a season with a way back, where its heads aren't the usual three: who was voted out stands under those words, or a challenge has one column. */
const wayBackGuide = (grids) => (grids.some((g) => g.slice(0, 3).some((r) => r.some((c) => c && /redemption island|edge of extinction/i.test(c.text)))) ? gridWith(grids, [/immunity/i, /voted out/i, /^episode/i]) || gridWith(grids, [/challenge.*winner/i, /eliminated/i, /^episode/i]) : undefined);

/** The episode guide's rows for one episode: { reward, immunity, journey, exile, out } as the cells' words. A column of journeys or of exile is read only
 *  where it's that alone (null: there's none, or one for both). */
function guideFor(grid, episode) {
  if (!grid) return null;
  // The head can be two rows deep: a column's name is every head cell above it.
  const depth = grid.findIndex((row) => row[0] && !row[0].head && /^\d+$/.test(row[0].text));
  const head = depth < 0 ? 2 : depth;
  const width = Math.max(...grid.map((r) => r.length));
  const name = (c) => uniq(grid.slice(0, head).map((r) => r[c] && r[c].text)).join(' ').toLowerCase();
  const col = (re, not) => {
    for (let c = 0; c < width; c++) if (re.test(name(c)) && !(not && not.test(name(c)))) return c;
    return -1;
  };
  const cols = { reward: col(/reward/), immunity: col(/immunity/), journey: col(/journey/, /exil/), exile: col(/exil/, /journey/), out: col(/eliminated.*player|eliminated/, /tribe$/), finish: col(/finish/) };
  // A season with a way back has a second Eliminated and a second Finish, for where they wait: who the vote sent home is its own column there.
  const voted = col(/^voted out/);
  if (voted >= 0 && !/voted out/.test(cols.out < 0 ? '' : name(cols.out)) && (cols.out < 0 || /redemption|extinction/.test(name(cols.out)))) Object.assign(cols, { out: voted, finish: col(/^status/) });
  // One column for a challenge that was for both: the immunity's, and who won a reward isn't said.
  if (cols.immunity < 0) cols.immunity = col(/challenge winner/);
  // Wikipedia splits Eliminated into Tribe and Player: the player's is the last column under it.
  for (let c = 0; c < width; c++) if (/eliminated/.test(name(c)) && /player/.test(name(c))) cols.out = c;
  const rows = grid.slice(head).filter((r) => r[0] && r[0].text === String(episode));
  if (!rows.length) return null;
  const take = (c) => (c < 0 ? [] : uniq(rows.map((r) => r[c])).map((cell) => cell.text));
  // Each person who went, with the words of their own row's Finish ("Quit / Day 6" is one person's, not the episode's).
  const went = [];
  for (const r of rows) {
    const cell = cols.out < 0 ? null : r[cols.out];
    if (cell && !went.some((w) => w.cell === cell)) went.push({ cell, text: cell.text, finish: cols.finish < 0 || !r[cols.finish] ? '' : r[cols.finish].text });
  }
  return { reward: cols.reward < 0 ? null : take(cols.reward), immunity: take(cols.immunity), journey: cols.journey < 0 ? null : take(cols.journey), exile: cols.exile < 0 ? null : take(cols.exile), out: went.map((w) => w.text), went };
}

/** The voting history for one episode: its votes in order, each { out, count, cast: Map(voter name → [words]) }. */
function votesFor(grid, episode, people, called) {
  if (!grid) return [];
  // A row's label is its first cell (Wikipedia: "Eliminated", then data; the Survivor Wiki spans its label over two).
  const label = (row) => plain(row[0] ? row[0].text : '');
  const rowOf = (re) => grid.find((row) => re.test(label(row)));
  const eps = rowOf(/^episode/);
  const outs = rowOf(/^(eliminated|voted out)/);
  const counts = rowOf(/^votes?$/);
  if (!eps || !outs) return [];
  // A vote is one cell of the "who went" row, under this episode's number. A split column counts once.
  let votes = [];
  for (let c = 1; c < eps.length; c++) {
    if (!eps[c] || eps[c].text !== String(episode) || !outs[c] || outs[c] === outs[0]) continue;
    const seen = votes.find((v) => v.cell === outs[c]);
    if (seen) seen.cols.push(c);
    else votes.push({ cell: outs[c], cols: [c], out: outs[c].text, count: counts && counts[c] && counts[c] !== counts[0] ? counts[c].text : '', cast: new Map(), seen: new Set() });
  }
  // Everything left of the first episode's column is a row's label: the voter, after a marker or two of who's still in.
  const from = Math.max(1, eps.findIndex((c) => c && /^\d+$/.test(c.text)));
  for (const row of grid.slice(grid.indexOf(outs) + 1)) {
    // The jury's own vote, drawn under the rest: a juror's row there says nothing of the first councils.
    if (/^final vote/.test(label(row))) break;
    const labels = uniq(row.slice(0, from));
    const who = labels.map((c) => namesIn(c.text, people, called)).find((x) => x.length === 1);
    if (!who) continue;
    for (const v of votes) {
      // A cell that isn't theirs alone (a note across the row) or that names themselves isn't a vote. Someone who casts two
      // votes in one episode has two rows all season, with every other cell spanning both: a cell counts once.
      const said = uniq(v.cols.map((c) => row[c]))
        .filter((cell) => !labels.includes(cell) && !v.seen.has(cell) && v.seen.add(cell))
        .map((cell) => ((v.jury ||= /^jury vote/i.test(cell.text)), cell.text))
        .filter((t) => t && !/^(—|–|-|·)$/.test(t) && !(namesIn(t, people, called).includes(who[0]) && (v.self = { name: who[0], text: t })));
      if (said.length) v.cast.set(who[0], [...(v.cast.get(who[0]) || []), ...said]);
    }
  }
  // Somebody did vote for themselves, once or twice in all these years: only where the count has one more against them than everybody else cast.
  for (const v of votes) {
    const against = [...v.cast.values()].flat().filter((t) => v.self && namesIn(t, people, called).includes(v.self.name)).length;
    if (v.self && !v.cast.has(v.self.name) && namesIn(v.out, people, called).includes(v.self.name) && Number((/^\d+/.exec(v.count) || [])[0]) === against + 1) v.cast.set(v.self.name, [v.self.text]);
  }
  // One vote that sent two people home is drawn as two columns with the same votes: it's one vote.
  const same = (a, b2) => a.count === b2.count && a.cast.size === b2.cast.size && [...a.cast].every(([k, v]) => JSON.stringify(v) === JSON.stringify(b2.cast.get(k)));
  votes = votes.reduce((kept, v) => {
    const twin = kept.find((k) => k.cast.size > 0 && same(k, v));
    if (twin) twin.out = `${twin.out} / ${v.out}`;
    else kept.push(v);
    return kept;
  }, []);
  return votes;
}

/** How someone left, from the guide's and the vote's own words. Only what the words settle. */
function exitOf(words, exitMethods) {
  const w = String(words || '').toLowerCase();
  const want = /quit/.test(w) ? 'Quit' : /medic|evacuat/.test(w) ? 'Medically Evacuated' : /fire/.test(w) ? 'Lost Fire-Making' : /sole survivor|winner/.test(w) ? 'Sole Survivor' : /runner.?up/.test(w) ? 'Lost Final Tribal (Jury Vote)' : /voted out|\d\s*[-–]\s*\d/.test(w) ? 'Voted Out' : null;
  return want && exitMethods.includes(want) ? want : null;
}

function read(tables, { episode, people, called = {}, checklist, episodeFields = [], exitMethods = [] }) {
  const html = tables.page && tables.page.parse ? tables.page.parse.text : '';
  const grids = gridsIn(typeof html === 'string' ? html : (html && html['*']) || '');
  const guide = gridWith(grids, [/immunity/i, /reward/i, /eliminated/i]) || wayBackGuide(grids);
  const history = grids.find((g) => g.some((row) => /^(eliminated|voted out)/.test(plain(uniq(row.slice(0, 2)).map((c) => c.text).join(' ')))) && g.some((row) => /^episode/.test(plain(uniq(row.slice(0, 2)).map((c) => c.text).join(' ')))));
  // The last episode the page has a result for: the guide's last row that names who went (the finale's row is there all
  // season, filled with TBD).
  let through = 0;
  if (guide)
    for (const row of guide) {
      const n = row[0] && /^\d+$/.test(row[0].text) ? Number(row[0].text) : 0;
      if (n > through && guideFor(guide, n).out.some((t) => !blank(t))) through = n;
    }
  const g = guide ? guideFor(guide, episode) : null;
  if (!g || !g.out.some((t) => !blank(t))) return { found: false, through };

  const votes = votesFor(history, episode, people, called);
  const has = new Set(checklist.map((f) => f.key));
  const yes = (b) => (b ? 'yes' : 'no');
  // A win is one person's when the cell names one person outside its brackets: two or more is a pair or a team, which the
  // table can't tell apart from the checklist's "on the tribe that won". Who they took along is inside the brackets.
  // Named among several, it isn't said either way (undefined): that's for a source that knows what kind of challenge it was.
  const wonAlone = (cells, name) => {
    const lists = cells.map((t) => namesIn(t.replace(/\[[^\]]*\]/g, ''), people, called));
    if (lists.some((n) => n.length === 1 && n[0] === name)) return 'yes';
    // A cell that names somebody else is a no; one that names a side ("Yellow Team") says nothing of who was on it.
    const side = cells.some((t, i) => !blank(t.replace(/\[[^\]]*\]|\([^)]*\)/g, '')) && !lists[i].length);
    return side || lists.some((n) => n.length > 1 && n.includes(name)) ? undefined : 'no';
  };
  // ("[Everyone]" is everybody but whoever won it.)
  const cameAlong = (cells, name) =>
    cells.some((t) => {
      const along = (/\[([^\]]*)\]/.exec(t) || [])[1] || '';
      return /^everyone$/i.test(along.trim()) ? !namesIn(t.replace(/\[[^\]]*\]/g, ''), people, called).includes(name) : namesIn(along, people, called).includes(name);
    });
  const named = (cells) => cells.flatMap((t) => namesIn(t, people, called));
  const outNames = uniq(g.out.flatMap((t) => namesIn(t, people, called)));
  const repeats = [];
  const unmatched = [];
  for (const t of g.out) if (!blank(t) && !namesIn(t, people, called).length) unmatched.push(t);
  // Only a cell that names someone is a vote. An episode whose council had none ("None" all the way down) says nothing
  // about who was there.
  const anyVote = votes.some((v) => [...v.cast.values()].some((said) => said.some((t) => namesIn(t, people, called).length)));
  const absent = /^(on (extinction|redemption)|quit|evacuated|medevac|eliminated|removed|ejected|exiled|sick day)/i;

  // Somebody the page never names by any word we know them by: it isn't saying they did nothing, it's saying nothing we can read. (Two pages that
  // had "Saiounia" where the app has Sai said no to the night she went, and outvoted the one that was right.)
  const words = [...(history || []).flatMap((row) => row.slice(0, 2)), ...(guide || []).flat()].filter(Boolean).map((c) => c.text);
  const onPage = new Set(uniq(words).flatMap((t) => namesIn(t, people, called)));

  const peopleOut = people.map((name) => {
    if (!onPage.has(name)) return { name };
    // (The jury's vote for a winner is drawn as one more column: it's nobody's vote to send home.)
    const cast = votes.flatMap((v) => (v.jury ? [] : v.cast.get(name) || []).filter((said) => !absent.test(said)).map((said) => ({ said, v })));
    const targets = cast.flatMap((x) => namesIn(x.said, people, called));
    for (const other of targets.slice(1)) if (other !== targets[0]) repeats.push({ name, key: 'votedFor', value: other });
    const against = votes.filter((v) => !v.jury).reduce((n, v) => n + [...v.cast.values()].reduce((m, said) => m + said.filter((t) => namesIn(t, people, called).includes(name)).length, 0), 0);
    // There by a vote cast or received, or a word that's only said of somebody at it (the fire, the rocks). No cell of theirs: they weren't.
    // "Immune", "None" and the like: not known.
    const there = targets.length || against || votes.some((v) => v.jury && v.cast.has(name)) || cast.some((x) => /^(won|lost|saved)\b/i.test(x.said)) ? true : cast.length ? undefined : false;
    const left = outNames.includes(name);
    const mine = g.went.find((w) => namesIn(w.text, people, called).includes(name));
    const myVote = votes.find((v) => namesIn(v.out, people, called).includes(name));
    const all = {
      leftTheGame: yes(left),
      exitMethod: left ? exitOf(`${mine ? `${mine.finish} ${mine.text}` : ''} ${myVote ? myVote.count : ''}`, exitMethods) || undefined : null,
      attendedTribal: anyVote && there !== undefined ? yes(there) : undefined,
      votesReceived: anyVote && there !== undefined ? (there ? against : null) : undefined,
      votedFor: anyVote ? targets[0] || null : undefined,
      wonIndividualImmunity: wonAlone(g.immunity, name),
      wonIndividualReward: g.reward ? wonAlone(g.reward, name) : undefined,
      chosenForReward: g.reward ? yes(cameAlong(g.reward, name)) : undefined,
      wentOnJourney: g.journey ? yes(named(g.journey).includes(name)) : undefined,
      exiled: g.exile ? yes(named(g.exile).includes(name)) : undefined,
    };
    return { name, ...Object.fromEntries(Object.entries(all).filter(([k, v]) => has.has(k) && v !== undefined)) };
  });
  const answered = uniq(peopleOut.flatMap((p) => Object.keys(p).filter((k) => k !== 'name')));
  const skip = ['name', 'sources', 'confidence'];
  const episodeOut = episodeFields.some((f) => f.key === 'tribalCouncilHeld') ? { tribalCouncilHeld: yes(votes.length > 0) } : {};
  return {
    found: true,
    through: Math.max(through, episode),
    people: peopleOut,
    episode: episodeOut,
    repeats,
    answered,
    unanswered: checklist.map((f) => f.key).filter((k) => !answered.includes(k) && !skip.includes(k)),
    unmatched,
    sources: [],
  };
}

const api = (host, path, title) => `https://${host}${path}?action=parse&page=${encodeURIComponent(title)}&prop=text&format=json&formatversion=2&redirects=1&disableeditsection=1&disablelimitreport=1`;

// Seasons 1 to 40 go by a name, and so do their pages on both wikis; from 41 on, by the number.
const NAMED = [
  'Borneo', 'The Australian Outback', 'Africa', 'Marquesas', 'Thailand', 'The Amazon', 'Pearl Islands', 'All-Stars', 'Vanuatu', 'Palau',
  'Guatemala', 'Panama', 'Cook Islands', 'Fiji', 'China', 'Micronesia', 'Gabon', 'Tocantins', 'Samoa', 'Heroes vs. Villains',
  'Nicaragua', 'Redemption Island', 'South Pacific', 'One World', 'Philippines', 'Caramoan', 'Blood vs. Water', 'Cagayan', 'San Juan del Sur', 'Worlds Apart',
  'Cambodia', 'Kaoh Rong', 'Millennials vs. Gen X', 'Game Changers', 'Heroes vs. Healers vs. Hustlers', 'Ghost Island', 'David vs. Goliath', 'Edge of Extinction', 'Island of the Idols', 'Winners at War',
];
const titleOf = (season) => (season >= 41 ? `Survivor ${season}` : NAMED[season - 1] ? `Survivor: ${NAMED[season - 1]}` : null);

// Australian Survivor by the listings' numbers, which count the two from before 2016: each wiki's own title for it.
const AUSTRALIAN = {
  wikipedia: ['season 1', 'season 2', 'season 3', 'season 4', ': Champions vs. Contenders', ': Champions vs. Contenders II', ': All Stars', ': Brains vs. Brawn', ': Blood vs. Water', ': Heroes vs. Villains', ': Titans vs. Rebels', ': Brains vs. Brawn II', ': Australia vs. The World', ': Redemption', ': Rivals'],
  fandom: ['(2002)', 'Celebrity Survivor Australia', '(2016)', '(2017)', ': Champions v Contenders (2018)', ': Champions v Contenders (2019)', ': All Stars', ': Brains v Brawn (2021)', ': Blood v Water', ': Heroes v Villains', ': Titans v Rebels', ': Brains v Brawn II', ': Australia v The World', ': Redemption', ': Rivals'],
};
const australian = (list) => (season) => (/^Celebrity/.test(list[season - 1]) ? list[season - 1] : list[season - 1] ? `Australian Survivor${list[season - 1].startsWith(':') ? '' : ' '}${list[season - 1]}` : null);

const wikipedia = {
  id: 'wikipedia',
  name: 'Wikipedia',
  credit: "Wikipedia (en.wikipedia.org), its text under CC BY-SA 4.0: read through its API",
  shows: [{ name: /^survivor$/i, title: titleOf }, { name: /^australian survivor$/i, title: australian(AUSTRALIAN.wikipedia) }],
  pages: ({ show, season }) => (show.title(season) ? [{ url: `https://en.wikipedia.org/wiki/${show.title(season).replace(/ /g, '_')}`, what: "the season's page: each episode's challenge winners, who went home, and the voting history" }] : []),
  feed: {
    tables: ({ show, season }) => (show.title(season) ? [{ name: 'page', url: api('en.wikipedia.org', '/w/api.php', show.title(season)) }] : []),
    read,
  },
};

const fandom = {
  id: 'survivor-wiki',
  name: 'Survivor Wiki',
  credit: 'Survivor Wiki (survivor.fandom.com), its text under CC BY-SA: read through its API',
  shows: [{ name: /^survivor$/i, title: titleOf }, { name: /^australian survivor$/i, title: australian(AUSTRALIAN.fandom) }],
  // No page for ChatGPT: the wiki turns its reader away (tried 2026-12-14).
  feed: {
    tables: ({ show, season }) => (show.title(season) ? [{ name: 'page', url: api('survivor.fandom.com', '/api.php', show.title(season)) }] : []),
    read,
  },
};

/** Which of the page's own episodes its guide has each person going in: Map(name → number). Somebody it has going twice (a way back) isn't in it. */
function outsBy(page, people, called = {}) {
  const html = page && page.parse ? page.parse.text : '';
  const guide = gridWith(gridsIn(typeof html === 'string' ? html : (html && html['*']) || ''), [/immunity/i, /reward/i, /eliminated/i]);
  const out = new Map();
  const twice = new Set();
  for (const n of uniq((guide || []).map((r) => (r[0] && /^\d+$/.test(r[0].text) ? Number(r[0].text) : 0))))
    for (const name of uniq(guideFor(guide, n).out.flatMap((t) => namesIn(t, people, called)))) {
      if (out.has(name)) twice.add(name);
      else out.set(name, n);
    }
  for (const name of twice) out.delete(name);
  return out;
}

/** Whether a season's episode guide has a column for people sent to Exile: a season that had one. */
function hasExile(page) {
  const html = page && page.parse ? page.parse.text : '';
  const guide = gridWith(gridsIn(typeof html === 'string' ? html : (html && html['*']) || ''), [/immunity/i, /reward/i, /eliminated/i]);
  return !!guide && guide.slice(0, 2).some((row) => row.some((c) => c && /^exile/i.test(c.text)));
}

module.exports = { wikipedia, fandom, NAMED, hasExile, outsBy, read, namesIn, guideFor, votesFor, exitOf };
