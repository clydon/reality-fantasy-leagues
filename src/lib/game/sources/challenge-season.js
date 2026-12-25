// A season of The Challenge from its two wikis (wiki-challenge.js), as facts about each person in each episode (docs/SURVEY-challenge.md). Not the
// show's own questions: those are its rulebook's, and most seasons change shape in a way the rulebook can't say yet (docs/SHOW-GAPS.md, row 2). What's
// here is what every season has, by any name: who won the daily, who was named for the elimination, who won it, who lost it, who left some other way,
// and how the last of them finished.
//
//   castOfSeason(pages)   [{ name, gender, from, side, finish }], in the page's order (which is the order they finished: libraryCast sorts by name)
//   factsOf(pages)        { cast, episodes: [{ n, dailies, winners... }], facts: [{ n, name, key, value, by, col }], how: { agreed, lone, split }, odd: [...] }
//
// Which episode: the charts' columns are the aired episodes ("8/9": a daily in the one and its elimination in the next), and Wikipedia's cast table
// says which one each person left in. Where the two don't meet, it's in `odd` for a person to look at. Two charts that differ leave the thing out and
// say so (`split`), but for how somebody left, where the one with more to say of it wins.
//
// Pure: `pages` is { wikipedia, 'fan-wiki' }, the API's answers, either of them missing.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see index.js */
const Wiki = require('./wiki-challenge.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const plain = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const uniq = (xs) => [...new Set(xs)];
const two = (who) => who.split(/ (?:&|and) /).map((x) => x.trim());

/** How far apart two short names are, for a page's own slip ("Latterian"). */
function apart(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const was = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = was;
    }
  }
  return row[b.length];
}

/** Everybody by the page's full names. A table of pairs (a row "Darrell Taylor & Aviv Melmed") is its two people. */
function castOfSeason(pages) {
  const read = pages.wikipedia ? Wiki.castOf(pages.wikipedia) : [];
  const out = [];
  for (const c of read) {
    const names = two(c.name);
    for (const name of names) if (!out.some((x) => x.name === name)) out.push({ ...c, name, gender: c.gender, pair: names.length > 1 ? c.name : null });
  }
  return out;
}

/** Each short name of the charts to one of the cast: those only one person can be first, then what's left among whoever's left. */
function placed(names, cast) {
  const at = new Map();
  const left = () => cast.filter((c) => ![...at.values()].includes(c));
  for (const n of names) {
    const one = Wiki.personFor(n, cast);
    if (one && ![...at.values()].includes(one)) at.set(n, one);
  }
  for (let again = true; again; ) {
    again = false;
    for (const n of names.filter((x) => !at.has(x))) {
      const free = left();
      const words = plain(n).split(' ');
      const first = (c) => plain(c.name).split(' ')[0];
      // One word a letter or two out, or a whole name spelt another way by its first ("Tyrie Ballard", "Tyri Ballard-Brown").
      const near = free.filter((c) => {
        const theirs = plain(c.name).split(' ');
        return words.length === 1 ? theirs.some((w) => w.length > 4 && apart(w, words[0]) <= 2) : apart(theirs[0], words[0]) <= 1 && words.slice(1).some((w) => w.length > 4 && theirs.includes(w));
      });
      // (A whole name given another way: "John 'Johnny Bananas' Devenanzio".)
      const last = (name) => plain(name).replace(/ (jr|sr|ii|iii)$/, '').split(' ').pop();
      const family = words.length > 1 && last(n).length > 2 ? free.filter((c) => last(c.name) === last(n)) : [];
      const one = Wiki.personFor(n, free) || (family.length === 1 ? family[0] : null) || (near.length === 1 ? near[0] : null) || (free.filter((c) => first(c) === plain(n).split(' ')[0]).length === 1 ? free.find((c) => first(c) === plain(n).split(' ')[0]) : null);
      if (one) {
        at.set(n, one);
        again = true;
      }
    }
  }
  return at;
}

const KEYS = ['daily', 'power', 'named', 'elim', 'left', 'end', 'away'];

/**
 * `o`: what's a season's own to say (challenge-rules.js): `means` (chartOf's), `weeks` (its page charts the teams week by week, and then everybody on their
 * own), `teamWeeks` (its chart of who's with whom has teams in it for some of the season), `arrive` (whoever's row begins with nothing came in partway, and wasn't sitting there), `there` (they were, whatever the row says), `joins` (the
 * episodes somebody new came in to face an elimination, which are weeks over two of them), `fanDates` (which of a week's two episodes somebody went in is the
 * fan wiki's to say: the season's write-ups bear it out, and not Wikipedia's), `returns` (somebody comes back though no page charts a way back in), `exits` ({ full name: { week's label: episode, back: episode } }, where neither page says which
 * of a week's two somebody went in, or won an elimination in, and the season's write-ups do: they're kept beside the season's file, never here).
 */
function factsOf(pages, o = {}) {
  const cast = castOfSeason(pages);
  const charts = Object.entries({ Wikipedia: pages.wikipedia, 'fan wiki': pages['fan-wiki'] })
    .map(([by, p]) => ({ by, chart: p ? Wiki.chartOf(p, o.means) : null, wayBack: p ? Wiki.wayBackOf(p) : [] }))
    .filter((x) => x.chart);
  // The same columns under other labels ("8" and "7/8"): the first's, so what happened there is one thing.
  if (charts.length === 2 && charts[0].chart.columns.length === charts[1].chart.columns.length) {
    const closer = charts[0].chart.columns.map((c, i, all) => {
      const o2 = charts[1].chart.columns[i];
      return all.filter((x) => x.label === c.label).length > 1 && !c.finale && o2.from >= c.from && o2.to <= c.to ? o2 : c;
    });
    for (const x of charts) x.chart = { ...x.chart, columns: closer };
  }
  // One week cut in two on one page and whole on the other is one week.
  else if (charts.length === 2) [charts[0].chart, charts[1].chart] = [Wiki.folded(charts[0].chart, charts[1].chart), Wiki.folded(charts[1].chart, charts[0].chart)];
  // By each page's own short names ("Derrick" on one is "Derrick K." on the other).
  const odd = [];
  for (const x of charts) {
    const names = uniq(x.chart.rows.flatMap((r) => (x.chart.unit === 'pair' ? two(r.who) : [r.who])));
    x.where = placed(names, cast);
    odd.push(...names.filter((n) => !x.where.has(n)).map((n) => ({ what: 'nobody in the cast by this name', who: n, by: x.by })));
  }
  // By person and column, what each chart says of it.
  const said = new Map();
  const about = (a) => !!a && !!a.word && !/n\/a/i.test(a.word);
  for (const { by, chart, where } of charts)
    for (const r of chart.rows)
      for (const short of chart.unit === 'pair' ? two(r.who) : [r.who]) {
        const person = where.get(short);
        if (!person) continue;
        const others = chart.unit === 'pair' ? chart.rows.filter((x) => x !== r && two(x.who).includes(short)) : [];
        chart.columns.forEach((col, i) => {
          const nth = chart.columns.slice(0, i).filter((x) => x.label === col.label).length;
          let { is } = r.at[i] || {};
          if (!is || (others.length && !about(r.at[i]))) return;
          // The other one of the pair had to go, and this one is in the next pair they're said to be in.
          if (['quit', 'medical', 'removed'].includes(is.left) && others.some((x) => about(x.at[i]) || about(x.at[i + 1]))) {
            is = { ...is };
            for (const k of ['left', 'one', 'partner']) delete is[k];
          }
          const label = col.finale ? 'Finale' : col.label;
          const k = `${person.name}|${label}|${nth}`;
          if (!said.has(k)) said.set(k, { name: person.name, label, nth, from: col.from, to: col.to, finale: col.finale, by: {} });
          said.get(k).by[by] = { ...said.get(k).by[by], ...is };
        });
      }
  const cells = [...said.values()].map(({ name, from, to, finale }) => ({ name, from, to, finale }));
  const how = { agreed: 0, lone: 0, split: 0 };
  const facts = [];
  for (const cell of said.values()) {
    const sides = Object.entries(cell.by);
    for (const key of KEYS) {
      const vs = sides.map(([by, is]) => ({ by, v: is[key] ?? null }));
      const yes = vs.filter((x) => x.v !== null);
      if (!yes.length) continue;
      const same = uniq(yes.map((x) => x.v));
      // How somebody left is told more closely by one than the other; whether they did isn't.
      const v = same.length === 1 ? same[0] : key === 'left' ? (same.find((x) => x !== 'out') ?? null) : null;
      const h = v === null ? 'split' : vs.length > 1 && yes.length === vs.length ? 'agreed' : 'lone';
      how[h]++;
      facts.push({ name: cell.name, key, value: v, how: h, label: cell.label, nth: cell.nth, from: cell.from, to: cell.to, finale: cell.finale, by: yes.map((x) => x.by), ...(sides.some(([, is]) => is.partner) ? { partner: true } : {}), ...(sides.some(([, is]) => is.one) ? { one: true } : {}) });
    }
  }
  // The daily is in a column's first episode and what it led to in its last; who went is dated by the cast's own table.
  const wentIn = new Map(cast.map((c) => [c.name, (/^Episode (\d+)(?:\/(\d+))?/.exec(c.finish || '') || []).slice(1).filter(Boolean).map(Number)]));
  // The fan wiki dates everybody by the title of the episode: a second look at when they went, and at who went partway through the final.
  const eps = pages.wikipedia ? Wiki.episodesOf(pages.wikipedia) : [];
  const title = (s) => plain(s).replace(/^the /, '');
  const finished = pages['fan-wiki'] ? Wiki.finishedIn(pages['fan-wiki']) : [];
  const finisher = placed(uniq(finished.map((x) => x.name)), cast);
  const fan = new Map(finished.flatMap((x) => {
    const e = eps.find((y) => title(y.title) === title(x.title));
    return finisher.has(x.name) && e ? [[finisher.get(x.name).name, e.n]] : [];
  }));
  const last = Math.max(0, ...cast.flatMap((c) => wentIn.get(c.name)), ...facts.map((f) => f.to || 0));
  for (const f of facts) {
    const went = wentIn.get(f.name);
    f.n = f.finale ? null : ['daily', 'power', 'away'].includes(f.key) ? f.from : f.to;
    if (f.key === 'left' && went && went.length && !f.finale) {
      // ("Episode 7/8" is a week over two of them: the going is in the second.)
      const it = went.includes(f.to) ? f.to : went.find((n) => n >= f.from && n <= f.to);
      if (it) f.n = it;
      else if (!f.one) odd.push({ what: 'left in another episode than the cast table says', who: f.name, label: f.label, says: went.join('/') });
      if (o.fanDates && fan.get(f.name) >= f.from && fan.get(f.name) <= f.to) f.n = fan.get(f.name);
      const told = ((o.exits || {})[f.name] || {})[f.label];
      if (told >= f.from && told <= f.to) f.n = told;
    }
  }
  // Whoever won an elimination won it the night the ones who lost it went.
  for (const f of facts.filter((x) => !x.finale && x.from !== x.to && ['elim', 'named'].includes(x.key))) {
    const beaten = facts.filter((x) => x.key === 'left' && x.label === f.label && x.nth === f.nth && facts.some((y) => y.key === 'elim' && y.value === 'lost' && y.name === x.name && y.label === f.label && y.nth === f.nth));
    // (The men's one night and the women's the other: each by their own.)
    const sex = (name) => (cast.find((c) => c.name === name) || {}).gender;
    const own = beaten.filter((x) => x.name === f.name);
    const nights = [own, beaten, beaten.filter((x) => sex(x.name) && sex(x.name) === sex(f.name))].map((xs) => uniq(xs.map((x) => x.n)));
    const told = ((o.exits || {})[f.name] || {})[f.label];
    const night = told >= f.from && told <= f.to ? [told] : nights.find((xs) => xs.length === 1);
    if (night) f.n = night[0];
  }
  const stints = stintsOf(charts, cast, facts, fan, cells, o);
  // (They've more nights than one, and the cast's table says only the last of them.)
  if (stints) odd.splice(0, odd.length, ...odd.filter((x) => !/another episode than the cast table/.test(x.what) || !(stints.get(x.who) || { backs: [] }).backs.length));
  for (const c of cast) {
    if (stints && (stints.get(c.name) || { backs: [] }).backs.length) continue;
    const went = wentIn.get(c.name);
    const exits = facts.filter((f) => f.name === c.name && f.key === 'left');
    if (went.length && !exits.length) odd.push({ what: 'gone by the cast table, with no exit on the chart', who: c.name, says: went.join('/') });
    if (exits.filter((f) => !f.one).length > 1) odd.push({ what: 'out more than once', who: c.name, label: exits.map((f) => f.label).join(', ') });
    if (!went.length && exits.some((f) => !f.finale && !f.one)) odd.push({ what: 'out on the chart, there at the end by the cast table', who: c.name, label: exits.map((f) => f.label).join(', ') });
  }
  // What the charts call each of them, Wikipedia's first.
  const called = new Map();
  for (const x of charts) for (const [short, c] of x.where) if (!called.has(c.name)) called.set(c.name, short);
  // Both of them say it: it's a name, and not one page's slip.
  const sure = new Set([...called].filter(([name, short]) => charts.length > 1 && charts.every((x) => (x.where.get(short) || {}).name === name)).map(([name]) => name));
  // The side somebody began on, where the page charts it week by week and the cast's own tables don't say.
  const weekly = pages.wikipedia ? Wiki.sidesOf(pages.wikipedia) : null;
  const shorts = new Set(charts.flatMap((x) => [...x.where.keys()].map(plain)));
  if (weekly && !weekly.rows.some((x) => x.at.some((t) => / & |^\d+$/i.test(t) || (/individual/i.test(t) && !o.weeks) || shorts.has(plain(t))))) {
    const by = placed(uniq(weekly.rows.map((x) => x.who)), cast);
    const named = new Map(cast.filter((c) => c.side).map((c) => [sideKey(c.side), c.side]));
    for (const x of weekly.rows.map((r) => ({ ...r, at: r.at.map((t) => (/individual/i.test(t) ? '' : named.get(sideKey(t)) || t)) }))) {
      const c = by.get(x.who);
      if (c && !c.side) c.side = x.at.find((t) => t && !/^(rnf|—?n\/a|unknown|ineligible)$/i.test(t)) || null;
      if (c) c.weeks = weekly.columns.map(({ from, to, finale }, i) => ({ from, to, finale, side: x.at[i] })).filter((w) => w.side && !w.finale);
    }
  }
  // Or for the weeks a chart of partners has teams in it.
  if (o.teamWeeks && pages.wikipedia)
    for (const w of Wiki.teamWeeksOf(pages.wikipedia)) {
      const by = placed([...w.sides.keys()], cast);
      for (const [short, side] of w.sides) {
        const x = by.get(short);
        if (!x) continue;
        x.side = x.side || side;
        x.weeks = [...(x.weeks || []), { from: w.from, to: w.to, side }];
      }
    }
  // Or in a table of its own, a column a team.
  const teams = pages.wikipedia && !cast.some((c) => c.side) ? Wiki.teamsOf(pages.wikipedia) : null;
  if (teams) for (const [short, c] of placed([...teams.keys()], cast)) c.side = teams.get(short);
  // A pair's own name, as the chart has it, for whoever is in one all season.
  const pairOf = new Map();
  for (const x of charts.slice(0, 1)) if (x.chart.unit === 'pair') for (const r of x.chart.rows) for (const short of two(r.who)) if (x.where.has(short)) pairOf.set(x.where.get(short).name, r.who.replace(' and ', ' & '));
  // Came in partway: a chart gives them a row with nothing in it till they do.
  if (o.arrive)
    for (const x of charts.slice(0, 1))
      for (const r of x.chart.rows) {
        const none = r.at.map((a) => !a.is && /n\/a/i.test(a.word || ''));
        const first = r.at.findIndex((a, i) => a.word && !none[i]);
        if (first < 1 || !none.slice(0, first).some(Boolean)) continue;
        const col = x.chart.columns[first];
        for (const short of x.chart.unit === 'pair' ? two(r.who) : [r.who]) {
          const c = x.where.get(short);
          // (In another pair till then, or sitting there without one: not new.)
          const before = x.chart.unit === 'pair' && x.chart.rows.some((y) => y !== r && two(y.who).includes(short) && y.at.slice(0, first).some(about));
          if (c && !before && !(o.there || []).includes(c.name)) c.since = (o.joins || []).find((n) => n >= col.from && n <= col.to) ?? col.from;
        }
      }
  // Who's with whom week by week, where the chart has a row a pair: [{ from, to, pairs: [[name, name]] }], of the ones there.
  const chart = charts.length && charts[0].chart.unit === 'pair' ? charts[0] : null;
  const pairWeeks = !chart
    ? []
    : chart.chart.columns.map((col, i) => ({ from: col.from, to: col.to, finale: col.finale, pairs: chart.chart.rows.filter((r) => about(r.at[i])).map((r) => two(r.who).map((s) => chart.where.get(s)).filter(Boolean).map((c) => c.name)).filter((p) => p.length === 2) }));
  // Out of the final in an episode before its last: { full name: the episode }.
  const cut = new Map([...fan].filter(([name, n]) => eps.length && n < eps[eps.length - 1].n && facts.some((f) => f.name === name && f.finale && (f.key === 'left' || (f.key === 'end' && f.value === 'lost')))));
  return { cast, called, sure, cells, pairOf, facts, cut, how, odd, last, stints, pairWeeks, charts: charts.map((x) => ({ by: x.by, unit: x.chart.unit, columns: x.chart.columns })) };
}

/**
 * Where people come back (Wiki.wayBackOf), everybody's nights by the pages' own episodes: Map(full name → { outs, backs, forGood, end, won }), in the shape
 * survivor-season.js's nightFor reads; null for a season whose pages chart no way back. An exit is on the chart, and a return where the place they waited in
 * has them winning it; or, with nothing said of how, in the week the chart has them in it again (`won`: the ones that were won). Whoever quits, is sent home or
 * is hurt doesn't wait there, and nor does anybody once the last place back is won.
 */
function stintsOf(charts, cast, facts, fan, cells, o) {
  const pages = charts.map((x) => ({ x, rows: x.wayBack })).filter((p) => p.rows.length);
  if (!pages.length && !o.returns) return null;
  const settled = new Map();
  for (const { x, rows } of pages)
    for (const r of rows)
      for (const short of x.chart.unit === 'pair' ? two(r.who) : [r.who]) {
        const c = x.where.get(short);
        if (!c) continue;
        const mine = settled.get(c.name) || { backs: [], gone: [] };
        settled.set(c.name, mine);
        // The first page's returns; and one that has somebody out for good and there again after it only means they lost there.
        if (!mine.backs.length) mine.backs = r.at.filter((a) => a.back).map((a) => a.n);
        const end = r.at[r.at.length - 1];
        if (end && end.gone) mine.gone.push(end.n);
      }
  const closes = Math.max(...[...settled.values()].flatMap((s) => s.backs));
  const out = new Map();
  for (const c of cast) {
    const mine = facts.filter((f) => f.name === c.name);
    const exits = mine.filter((f) => f.key === 'left' && !f.finale).sort((a, b) => a.from - b.from || a.nth - b.nth);
    const end = mine.some((f) => f.finale && (f.key === 'end' || f.key === 'left'));
    if (!exits.length) continue;
    const s = settled.get(c.name) || { backs: [], gone: [] };
    const outs = exits.map((f) => f.n);
    const won = s.backs.slice();
    const backs = [];
    outs.forEach((n, i) => {
      const until = outs[i + 1] ?? Infinity;
      const back = won.find((b) => b >= n && b <= until && !backs.includes(b));
      if (back) backs.push(back);
      else {
        // Nobody charts how: the first week they've something said of them again.
        const again = cells.filter((x) => x.name === c.name && !x.finale && x.from >= exits[i].from && x.to > exits[i].to).sort((a, b) => a.from - b.from)[0];
        // (There for the whole of it, where it's all after they went; else in time for how it ended.)
        const night = again && (((o.exits || {})[c.name] || {}).back ?? (again.from > n ? again.from : again.to));
        if (night && night <= until) backs.push(night);
      }
    });
    // (The final is the season's last episode, which no week of the chart numbers.)
    if (end) outs.push(Infinity);
    const exit = outs[outs.length - 1];
    const how = exits[exits.length - 1].value;
    // (The fan wiki's table has them finishing the night they were out of it for good, but for the seasons where it's the night they were beaten.)
    const over = [...s.gone.slice(0, 1).filter((n) => n >= exit), ...[fan.get(c.name)].filter((n) => n > exit)];
    // (Beaten after it closed, and then brought back in somebody's place: the place had them no more, whatever came of them.)
    const late = outs.find((n, i) => n > closes && n !== Infinity && i < backs.length);
    const forGood = late ? late : end ? null : ['quit', 'medical', 'removed'].includes(how) || exit > closes ? exit : over.length ? Math.min(...over) : closes;
    out.set(c.name, { outs, backs, forGood, end, won: backs.filter((b) => won.includes(b)) });
  }
  return out;
}

/**
 * The first seasons, as `factsOf` gives the later ones: two teams of six, a mission nearly every episode and nobody voted out, so there's no chart. Who won
 * each mission is the guide's to say, the teams are Wikipedia's, and how each of them finished is the fan wiki's: the last mission is the final.
 * `days` comes with it (daysOf's shape), the best of the day too where a season named one (`mvp`).
 */
function missionsOf(pages) {
  const finishes = pages['fan-wiki'] ? Wiki.finishesOf(pages['fan-wiki']) : [];
  const roster = pages.wikipedia ? Wiki.rosterOf(pages.wikipedia) : [];
  const where = placed(finishes.map((x) => x.name), roster);
  const cast = roster.map((c) => {
    const f = finishes.find((x) => where.get(x.name) === c) || {};
    return { ...c, gender: f.gender || null, finish: f.finish || '', note: f.note || '' };
  });
  const eps = pages.wikipedia ? Wiki.episodesOf(pages.wikipedia) : [];
  const last = Math.max(0, ...eps.map((e) => e.n));
  const all = pages.wikipedia ? Wiki.guideOf(pages.wikipedia) : [];
  // A second table under the first is the side bets (a dollar coin, giving up smoking), and starts the episodes over.
  const again = all.findIndex((r, i) => i > 0 && r.from < all[i - 1].from);
  const rows = again < 0 ? all : all.slice(0, again);
  const sideOf = (row) => row.winners.map((w) => cast.find((c) => sideKey(c.side) === sideKey(w))).filter(Boolean).map((c) => c.side)[0] || null;
  const final = rows[rows.length - 1];
  const won = final ? sideOf(final) : null;
  const facts = [];
  const odd = [];
  const fact = (name, key, value, n, finale = false) => facts.push({ name, key, value, how: 'lone', label: finale ? 'Finale' : String(n), nth: 0, from: finale ? null : n, to: finale ? null : n, n: finale ? null : n, finale, by: ['Wikipedia'] });
  for (const c of cast) {
    const [, how, where] = /^(disqualified|removed|quit|withdrew|left|medical)[^/]*(?:\/ in (.+))?$/i.exec(c.finish) || [];
    if (how) {
      const ep = eps.find((e) => plain(e.title) === plain(where));
      if (ep) fact(c.name, 'left', /disq|removed/i.test(how) ? 'removed' : /medical/i.test(how) ? 'medical' : 'quit', ep.n);
      else odd.push({ what: 'left, in an episode the page has no number for', who: c.name });
      c.until = ep ? ep.n : null;
    } else if (won) {
      fact(c.name, 'end', c.side === won ? 'won' : 'lost', null, true);
      if (/^winner/i.test(c.finish) !== (c.side === won) && c.finish) odd.push({ what: 'finished otherwise by the other page', who: c.name });
    }
  }
  // Somebody in for somebody who'd gone is there from the episode after.
  for (const c of cast.filter((x) => /replacement/i.test(x.note))) {
    const gone = cast.filter((x) => x.side === c.side && x.until).sort((a, b) => b.until - a.until)[0];
    c.since = Math.min(last, 1 + (gone ? gone.until : 0));
    c.replaces = gone ? gone.name : null;
  }
  const cells = cast.flatMap((c) => [...eps.filter((e) => e.n < last && e.n >= (c.since || 1) && e.n <= (c.until || last)).map((e) => ({ name: c.name, from: e.n, to: e.n, finale: false })), ...(c.until ? [] : [{ name: c.name, from: null, to: null, finale: true }])]);
  const days = rows.slice(0, -1).flatMap((r) => {
    const side = sideOf(r);
    const best = Object.entries(r.heads).find(([h]) => /mvp/.test(h));
    const mvp = best ? Wiki.personFor(best[1], cast) : null;
    return side ? [{ from: r.from, what: plain(r.challenge), side, people: [], how: 'lone', ...(mvp ? { mvp: mvp.name } : {}) }] : [];
  });
  return { cast, called: new Map(), sure: new Set(), cells, pairOf: new Map(), facts, how: { agreed: 0, lone: facts.length, split: 0 }, odd, last, charts: [], days, mvps: days.some((d) => d.mvp) };
}

const sideKey = (t) => plain(t).replace(/^team | team$/g, '');
/**
 * Who won each day, by the pages' guides: [{ from, side, people, how }], a row a challenge. A team's win is everybody's on it, and most seasons' charts
 * mark only the few who came out of it with something (the Tribunal, the day's leaders, whoever won the Life Saver): read alone, they say nobody else won,
 * and in half the seasons that nobody ever did. `side` is as the cast has it; `people` where a day was won by them and not a team. Two pages that differ
 * on a day leave it unsaid ('split').
 */
function daysOf(pages, cast) {
  const sides = new Map(uniq(cast.map((c) => c.side).filter(Boolean)).map((s) => [sideKey(s), s]));
  const read = Object.values(pages).map((p) =>
    (p ? Wiki.guideOf(p) : [])
      .filter((r) => !/^final\b/i.test(r.challenge || ''))
      .map((r) => {
        const side = r.winners.map((w) => sides.get(sideKey(w))).find(Boolean) || null;
        return { from: r.from, what: plain(r.challenge), side, people: side ? [] : uniq(r.winners.flatMap((w) => w.split(/, | & | and /)).map((w) => Wiki.personFor(w, cast)).filter(Boolean).map((c) => c.name)) };
      })
  );
  const out = [];
  for (const row of read.find((x) => x.length) || []) {
    if (!row.side && !row.people.length) continue;
    const seen = out.find((x) => x.from === row.from && x.what === row.what && x.side === row.side);
    if (seen) {
      seen.people = uniq([...seen.people, ...row.people]);
      continue;
    }
    const other = (read[1] || []).filter((x) => x !== row && x.what === row.what && x.side);
    out.push({ ...row, how: !row.side || !other.length ? 'lone' : other.some((x) => x.side === row.side) ? 'agreed' : 'split' });
  }
  return out;
}
/** Who's with whom at the pages' episode `n`, as [[name, name]] by the cast's full names: as they began, or in that week where a page charts it. */
function pairsAt(pages, read, n, weekly = false) {
  if (!pages.wikipedia) return [];
  // (`weekly`: they change all season, and only the chart says who began with whom.)
  const raw = n > 2 || weekly ? Wiki.partnersOf(pages.wikipedia, n) : [];
  if (weekly && !raw.length) return [];
  const said = raw.length ? raw : Wiki.pairsOf(pages.wikipedia);
  const at = placed(uniq(said.flat()), read.cast);
  return said.map((p) => p.map((x) => at.get(x))).filter(([a, b]) => a && b).map((p) => p.map((c) => c.name));
}
/** The side somebody stood on in one of the pages' own episodes. */
const sideIn = (c, n) => {
  const week = (c.weeks || []).filter((w) => w.from <= n && n <= w.to);
  return (week[0] || {}).side || c.side || null;
};

/**
 * The listing's episodes beside the wiki's own, which leave out what wasn't the game: { to: Map(theirs → the listing's), nights: [{ n, was, kind }] }.
 * kind: 'played'; 'recap' (in the middle, and nobody's list of the game has it); 'reunion' (after the finale). By title first, then by the night it aired.
 */
function nightsOf(pages, listing) {
  const theirs = [pages.wikipedia, pages['fan-wiki']].map((p) => (p ? Wiki.episodesOf(p) : [])).find((x) => x.length) || [];
  const eps = listing.filter((e) => e.number && (!e.type || e.type === 'regular')).sort((a, b) => a.number - b.number);
  const to = new Map();
  const taken = new Set();
  const take = (t, e) => {
    if (!e || to.has(t.n)) return;
    to.set(t.n, e.number);
    taken.add(e.number);
  };
  const title = (s) => plain(s).replace(/^the /, '');
  for (const t of theirs) take(t, eps.find((e) => !taken.has(e.number) && title(e.name) === title(t.title)));
  // ("Kickin' Things Off/Anxieties Run High": two of theirs, one of the listing's.)
  for (const t of theirs) if (!to.has(t.n) && title(t.title).length > 7) take(t, eps.find((e) => !taken.has(e.number) && title(e.name).includes(title(t.title))));
  // What's left goes by its night, and only where that keeps them in order. A night the listing has as one is both of theirs.
  const between = (t) => [Math.max(0, ...[...to].filter(([n]) => n < t.n).map(([, x]) => x)), Math.min(Infinity, ...[...to].filter(([n]) => n > t.n).map(([, x]) => x))];
  const talk = (e) => /reunion/i.test(e.name || '');
  for (const t of theirs) {
    if (to.has(t.n)) continue;
    const [low, high] = between(t);
    const night = eps.filter((e) => e.airdate === t.date && !talk(e));
    take(t, night.find((e) => !taken.has(e.number) && e.number > low && e.number < high));
  }
  // Two dates that don't meet: as many of theirs left as there are of the listing's, and they're each other's in order.
  for (const t of theirs) {
    if (to.has(t.n) || eps.some((e) => e.airdate === t.date && !talk(e))) continue;
    const [low, high] = between(t);
    const open = eps.filter((e) => !taken.has(e.number) && e.number > low && e.number < high && !talk(e));
    const mine = theirs.filter((x) => !to.has(x.n) && between(x).join() === [low, high].join());
    if (open.length === mine.length) take(t, open[0]);
  }
  const was = new Map([...to].map(([n, x]) => [x, n]));
  // Two of theirs the listing has as one night: what happened in both is that night's.
  for (const t of theirs)
    if (!to.has(t.n)) {
      const at = eps.find((e) => taken.has(e.number) && e.airdate === t.date) || eps.filter((e) => taken.has(e.number) && e.airdate <= t.date).pop();
      if (at) to.set(t.n, at.number);
    }
  const last = Math.max(0, ...to.values());
  return { to, theirs, nights: eps.map((e) => ({ n: e.number, was: was.get(e.number) ?? null, kind: was.has(e.number) ? (/reunion/i.test(e.name || '') ? 'reunion' : 'played') : e.number > last ? 'reunion' : 'recap' })) };
}

/** The nickname a page gives in quotes, and the name without it: 'Johnny "Bananas" Devenanzio' is Johnny Devenanzio, called Bananas. */
const nickOf = (name) => (/["“]([^"”]+)["”]/.exec(name) || [])[1] || null;
const fullOf = (name) => name.replace(/\s*["“][^"”]+["”]\s*/, ' ').trim();

/**
 * The cast as a library file has it, in the order of their names (any other order could say who went when). `genders`: by full name, from every season's
 * pages together (genderIndex), for the pages whose tables don't say. Called what the charts call them, where that isn't just their first name.
 */
function libraryCast(read, genders = new Map()) {
  return read.cast
    .map((c) => {
      const name = fullOf(c.name);
      const said = nickOf(c.name) || read.called.get(c.name) || '';
      // (A page's own slip in somebody's name isn't what they're called.)
      const short = !read.sure.has(c.name) && said.length > 4 && plain(said) !== plain(name).split(' ')[0] && apart(plain(said), plain(name).split(' ')[0]) <= 2 ? '' : said;
      const gender = c.gender || genders.get(plain(name)) || null;
      return { name, goesBy: short && plain(short) !== plain(name).split(' ')[0] && plain(short) !== plain(name) ? short : '', photoUrl: '', photoFrom: '', startingGroup: c.side || '', properties: gender ? { gender, genderFrom: 'billed' } : {}, bio: {} };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
const PLACES = ['winner', 'runner', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh'];
/**
 * Everybody in the order they went, the first out first, by full name: the app gives people their places in the order a season's results have them. The
 * cast table is in the order they finished, the men and the women apart, and says how each of the last ones did.
 */
function outOrder(read) {
  const rank = (c) => {
    const f = String(c.finish || '').toLowerCase();
    const at = PLACES.findIndex((w) => f.startsWith(w));
    if (at >= 0) return -at;
    const ep = /^episode (\d+)(?:\/(\d+))?/.exec(f);
    // Somebody called a finalist and no more is behind those with a place, and ahead of whoever went before it.
    return ep ? -1000 + Number(ep[2] || ep[1]) : -PLACES.length;
  };
  return read.cast
    .map((c, i) => ({ name: fullOf(c.name), rank: rank(c), i }))
    .sort((a, b) => a.rank - b.rank || b.i - a.i)
    .map((x) => x.name);
}
/** Who's listed among the men or the women on any season's page, by full name; nobody two pages differ on. */
function genderIndex(allPages) {
  const out = new Map();
  for (const p of allPages)
    for (const c of castOfSeason({ wikipedia: p })) {
      const k = plain(fullOf(c.name));
      if (c.gender) out.set(k, out.has(k) && out.get(k) !== c.gender ? null : c.gender);
    }
  return out;
}

/** The guide of each episode against the charts: who it says won the elimination and who lost it. { same, differ: [{ label, who, key }] } */
function againstGuide(pages, read) {
  const out = { same: 0, differ: [] };
  const rows = pages.wikipedia ? Wiki.guideOf(pages.wikipedia) : [];
  for (const row of rows) {
    for (const [key, list] of [['won', row.won], ['lost', row.out]])
      for (const cell of list)
        for (const short of cell.split(/ (?:&|and) |, | \/ /)) {
          const c = Wiki.personFor(short.replace(/\s*\(.*\)$/, ''), read.cast);
          if (!c) continue;
          const f = read.facts.find((x) => x.name === c.name && x.from === row.from && x.to === row.to && (key === 'won' ? x.key === 'elim' && x.value === 'won' : (x.key === 'elim' && x.value === 'lost') || x.key === 'left' || x.key === 'end'));
          if (f) out.same++;
          else out.differ.push({ label: `${row.from}/${row.to}`, who: c.name, key });
        }
  }
  return out;
}

module.exports = { missionsOf, daysOf, pairsAt, sideIn, castOfSeason, fullOf, libraryCast, genderIndex, outOrder, nightsOf, factsOf, againstGuide, placed };
