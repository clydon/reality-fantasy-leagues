// A ceremony's awards and nominees, put together from everybody who says so (docs/PLAN-award-shows.md, section 3): the ceremony's own page, our question's answer, a person's own hand.
//
//   asList       what one of them said, tidied, every award and nominee with a key
//   matchLists   two lists side by side: which award is which, and which nominee. By who's nominated first and by name second, since everybody names an award their own way.
//   merge        one of them said this: the list after it, what changed, and what wants a person to look
//   problems     what's wrong with a list as it stands
//
// The rules, in `merge`:
//   - A key never changes, whoever renames what. Picks hang on it.
//   - Silence is never a correction, except from whoever said it in the first place: a nominee goes out when everybody who had it has dropped it, and never on a short or broken read.
//   - A page's list is the list. What only a pasted answer has, on an award a page has too, waits for a person: it's likelier made up than missed.
//   - What a person set by hand stands until a person changes it.
//
// Plain CommonJS, pure. tests/award-lists.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { text, plain, same, sameTitle, samePeople, together, freeKey, KINDS } = require('./names.js');
/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose */
const { settleChances, likeliest, drawOf } = require('./ballot.js');

/** Fewer than this isn't an award to pick from; more, and it's likely two read as one. */
const FEWEST = 2;
const MOST = 15;
/** Whose word is worth more, for what's on the list. */
const RANK = { hand: 3, page: 2, bot: 1, paste: 1 };
const rank = (by) => Math.max(0, ...by.map((s) => RANK[s] || 0));

const list = (v) => (Array.isArray(v) ? v : []);

/** @param {any[]} said
 * @returns {any[]} */
function asList(said) {
  const taken = new Set();
  return list(said).map((a, i) => {
    const mine = new Set();
    return {
      ...a,
      name: text(a.name),
      key: a.key || freeKey(taken, a.name),
      order: a.order ?? i + 1,
      big: a.big ?? null,
      onTv: a.onTv ?? null,
      kind: KINDS.includes(a.kind) ? a.kind : null,
      by: list(a.by),
      state: a.state || 'in',
      nominees: list(a.nominees).map((n) => ({ ...n, name: text(n.name), for: text(n.for), who: text(n.who), key: n.key || freeKey(mine, n.name, text(n.for) || text(n.who)), by: list(n.by), state: n.state || 'in' })),
    };
  });
}

// An award's name down to what tells it from the next one.
const DROP = new Set('best outstanding award awards for in a an the of by or and to achievement performance performed original leading lead role year motion picture made written'.split(' '));
const ONE = { female: 'actress', feature: 'film', features: 'film', films: 'film', movie: 'film', television: 'tv', music: 'score', makeup: 'hair', hairstyling: 'hair', styling: 'hair', short: 'short', shorts: 'short', subject: 'film', language: 'international', foreign: 'international', directing: 'director', direction: 'director', writing: 'screenplay' };
function words(name) {
  const t = plain(name).replace(/\bfemale actor\b/g, 'actress').replace(/\bmale actor\b/g, 'actor').replace(/\bmotion picture\b/g, 'film').split(' ').filter((w) => w && !DROP.has(w)).map((w) => ONE[w] || w);
  return new Set(t.length ? t : plain(name).split(' '));
}
function alike(a, b) {
  if (same(a, b)) return 1;
  const [x, y] = [words(a), words(b)];
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, x.size + y.size - both);
}

/** Which nominee of one award is which of another's: [[a, b]], best first. `loose`: a film named for its people on one side and by its title on the other is
 * one nominee, which is only so where it's the same award (the best film's nominees are what the best director's are up for). */
function pairNominees(a, b, loose = true) {
  const worth = (x, y) => {
    const forIs = (x.for && y.for ? (sameTitle(x.for, y.for) ? 1 : -1) : 0) + (x.who && y.who && same(x.who, y.who) ? 0.5 : 0);
    if (same(x.name, y.name)) return 6 + forIs;
    // One a person's put another name to still goes by the key its first name gave it, which is what everybody else goes on calling it.
    if (list(x.by).includes('hand') && x.key && x.key === y.key) return 5;
    if (sameTitle(x.name, y.name) || samePeople(x.name, y.name)) return 4 + forIs;
    if (loose && ((y.for && sameTitle(x.name, y.for)) || (x.for && sameTitle(x.for, y.name)))) return 2;
    return 0;
  };
  const all = a.flatMap((x) => b.map((y) => [worth(x, y), x, y])).filter((t) => t[0] > 0).sort((p, q) => q[0] - p[0]);
  const used = new Set();
  const pairs = [];
  for (const [, x, y] of all) {
    if (used.has(x) || used.has(y)) continue;
    used.add(x).add(y);
    pairs.push([x, y]);
  }
  return { pairs, onlyA: a.filter((x) => !used.has(x)), onlyB: b.filter((y) => !used.has(y)) };
}

/** Two awards' names that could be one award's. */
const ALIKE = 0.5;
function matchLists(A, B) {
  const all = [];
  for (const a of A)
    for (const b of B) {
      const n = Math.max(a.nominees.length, b.nominees.length);
      const named = alike(a.name, b.name);
      const most = n ? pairNominees(a.nominees, b.nominees, named >= ALIKE).pairs.length / n : 0;
      // With nobody nominated on one side there's only the name to go by, and it has to be the same one.
      const bare = !a.nominees.length || !b.nominees.length;
      if (bare ? named === 1 : most >= 0.5 || (named === 1 && most > 0)) all.push([bare ? 0.5 : most * 0.65 + named * 0.35, a, b]);
    }
  all.sort((p, q) => q[0] - p[0]);
  const used = new Set();
  const pairs = [];
  for (const [, a, b] of all) {
    if (used.has(a) || used.has(b)) continue;
    used.add(a).add(b);
    pairs.push({ a, b, ...pairNominees(a.nominees, b.nominees, alike(a.name, b.name) >= ALIKE) });
  }
  pairs.sort((p, q) => A.indexOf(p.a) - A.indexOf(q.a));
  return { pairs, onlyA: A.filter((a) => !used.has(a)), onlyB: B.filter((b) => !used.has(b)) };
}

/** People up for one award together are one nominee. Where one side has them as one and the other has each by themselves for the same film, those are them: [the one, [each of them]], of `ones` and `apart`. */
function joined(ones, apart) {
  return ones.flatMap((one) => {
    const who = together(one.name);
    if (!who || apart.some((x) => same(x.name, one.name) || samePeople(x.name, one.name))) return [];
    const each = who.map((w) => apart.find((x) => samePeople(x.name, w) && (!x.for || !one.for || sameTitle(x.for, one.for))));
    return each.every(Boolean) ? [[one, each]] : [];
  });
}

const put = (by, source) => (by.includes(source) ? by : [...by, source]);
const less = (by, source) => by.filter((s) => s !== source);
/** What a later word may fill in, and never write over. */
const FILL = ['for', 'who', 'link', 'forLink', 'scene'];

/**
 * `source` said `said`. held: the list as it stands (asList's shape), [] at first.
 *   source   'page', 'bot', 'paste' or 'hand'
 *   began    whether the show has begun: nothing goes in or out after that, by anybody but a person
 *   picked   whether anybody's picked yet: what each is worth is made from how likely they are, and that never moves after
 *   ordered  whether a person put the awards in order: nobody else does after that
 * -> { list, changes: [{ what, award, nominee? }], look: [{ why, award, nominee? }] }
 * @param {any[]} held
 * @param {any[]} said
 * @param {{ source: string, began?: boolean, picked?: boolean, ordered?: boolean }} o
 */
function merge(held, said, { source, began = false, picked = false, ordered = false }) {
  const now = asList(held).map((a) => ({ ...a, nominees: a.nominees.map((n) => ({ ...n })) }));
  const came = asList(said.map((a) => ({ ...a, key: undefined, nominees: list(a.nominees).map((n) => ({ ...n, key: undefined })) })));
  const changes = [];
  const look = [];
  /** @type {any[][]} */
  const gone = [];
  const m = matchLists(now, came);
  const mine = RANK[source] || 0;
  const may = !began || source === 'hand';
  const keys = new Set(now.map((a) => a.key));
  // Whoever was asked for the order people care about puts the awards in it; the ones they left out come after, in the order they were in (the Grammys' 95, twenty of them asked about).
  const orders = may && (!ordered || source === 'hand') && came.some((a) => a.big !== null);
  const inOrder = new Map(orders ? m.pairs.map((p) => [p.a, p.b.order]) : []);
  if (orders) for (const a of now) a.order = inOrder.get(a) ?? came.length + a.order;

  for (const p of m.pairs) {
    const a = p.a;
    // Two we have as one, that they said one by one; and two we have one by one, that they say are one (the first of them is, and the other's gone).
    let again = false;
    for (const [one, each] of joined(a.nominees, p.b.nominees)) {
      p.b.nominees = [...p.b.nominees.filter((y) => !each.includes(y)), { ...each[0], name: one.name, likely: each.reduce((t, y) => t + (y.likely || 0), 0) || null }];
      again = true;
    }
    if (may)
      for (const [one, each] of joined(p.b.nominees, a.nominees)) {
        if (each.some((x) => x.by.includes('hand'))) continue;
        each[0].name = one.name;
        a.nominees = a.nominees.filter((x) => x === each[0] || !each.includes(x));
        gone.push(...each.slice(1).map((x) => [a, x]));
        again = true;
      }
    if (again) Object.assign(p, pairNominees(a.nominees, p.b.nominees, alike(a.name, p.b.name) >= ALIKE));
    const before = rank(a.by);
    a.by = put(a.by, source);
    if (a.kind === null) a.kind = p.b.kind;
    if (!a.link && p.b.link) a.link = p.b.link;
    // What's big and the order come from whoever was asked for them: a page lists its awards its own way.
    if (p.b.big !== null && (a.big === null || source === 'hand')) a.big = p.b.big;
    if (p.b.onTv !== null && (a.onTv === null || source === 'hand')) a.onTv = p.b.onTv;
    for (const [x, y] of p.pairs) {
      x.by = put(x.by, source);
      for (const k of FILL) if ((x[k] === undefined || x[k] === null || x[k] === '') && y[k]) x[k] = y[k];
      if (x.state === 'ask' && mine >= RANK.page && may) {
        x.state = 'in';
        changes.push({ what: 'added', award: a.key, nominee: x.key });
      } else if (x.state === 'out' && mine >= before && may && !x.by.includes('hand')) {
        x.state = 'in';
        changes.push({ what: 'back', award: a.key, nominee: x.key });
      }
    }
    // A list that lost half its people is a broken read, or the page half rewritten: what it lacks says nothing.
    const whole = p.b.nominees.length >= FEWEST && p.pairs.length * 2 > a.nominees.filter((n) => n.state === 'in').length;
    const taken = new Set(a.nominees.map((n) => n.key));
    for (const y of p.onlyB) {
      const waits = mine < before || !may || !whole;
      const n = { ...y, key: freeKey(taken, y.name, y.for || y.who), by: [source], state: waits ? 'ask' : 'in' };
      a.nominees.push(n);
      (waits ? look : changes).push(waits ? { why: 'only-one-says', award: a.key, nominee: n.key } : { what: 'added', award: a.key, nominee: n.key });
    }
    if (whole && may)
      for (const x of p.onlyA) {
        const had = x.by.includes(source);
        x.by = less(x.by, source);
        if (x.state !== 'in' || x.by.includes('hand')) continue;
        if (had && !x.by.length) {
          x.state = 'out';
          changes.push({ what: 'out', award: a.key, nominee: x.key });
        } else if (mine > rank(x.by)) {
          x.state = 'ask';
          changes.push({ what: 'out', award: a.key, nominee: x.key });
          look.push({ why: 'page-has-not', award: a.key, nominee: x.key });
        } else look.push({ why: 'not-in-both', award: a.key, nominee: x.key });
      }
    else if (p.onlyA.some((x) => x.state === 'in' && x.by.includes(source))) look.push({ why: 'short-read', award: a.key });
    // How likely each is, an award at a time and the newest word of it, till somebody's picked.
    if (!began && !picked && p.b.nominees.some((y) => y.likely > 0)) {
      for (const x of a.nominees) x.likely = (p.pairs.find(([z]) => z === x) || [])[1]?.likely ?? null;
      for (const y of p.onlyB) ((x) => x && (x.likely = y.likely ?? null))(a.nominees.find((n) => n.name === y.name && n.for === y.for));
      settleChances(a.nominees);
    }
    a.state = a.state === 'void' && source !== 'hand' ? 'void' : 'in';
  }

  for (const b of m.onlyB) {
    // One name alone is an honor that's already been given, and nobody's to pick.
    if (b.nominees.length < FEWEST) continue;
    // The same people under nearly the same name as one that's been matched already: one award said twice, not a new one. (Two awards can well have the same people.)
    const twin = b.nominees.length && now.find((a) => a.nominees.length && alike(a.name, b.name) >= ALIKE && pairNominees(a.nominees, b.nominees, false).pairs.length >= Math.max(a.nominees.length, b.nominees.length));
    if (twin) {
      look.push({ why: 'said-twice', award: twin.key });
      continue;
    }
    if (!may) {
      look.push({ why: 'after-it-began', award: null });
      continue;
    }
    const key = freeKey(keys, b.name);
    const taken = new Set();
    settleChances(b.nominees);
    now.push({ ...b, key, by: [source], order: orders ? b.order : now.length + came.length + 1, nominees: b.nominees.map((n) => ({ ...n, key: freeKey(taken, n.name, n.for || n.who), by: [source], state: 'in' })) });
    changes.push({ what: 'award', award: key });
  }
  // An award everybody who had it has dropped, from a read that still has nearly all the rest.
  if (may && m.onlyA.length && m.pairs.length >= now.length * 0.8)
    for (const a of m.onlyA) {
      if (!a.by.includes(source) || a.state !== 'in') continue;
      a.by = less(a.by, source);
      if (a.by.length) continue;
      a.state = 'void';
      changes.push({ what: 'void', award: a.key });
    }
  for (const [a, x] of gone) {
    a.nominees.push({ ...x, state: 'out', by: [], likely: null });
    changes.push({ what: 'out', award: a.key, nominee: x.key });
  }
  now.sort((a, b) => a.order - b.order);
  now.forEach((a, i) => (a.order = i + 1));
  return { list: now, changes, look };
}

/** What's wrong with a list as it stands: [{ why, award, nominee? }]. An award here isn't put on a ballot.
 * @param {any[]} held */
function problems(held) {
  const out = [];
  for (const a of held) {
    if (a.state !== 'in') continue;
    const inn = a.nominees.filter((n) => n.state === 'in');
    if (inn.length < FEWEST) out.push({ why: 'too-few', award: a.key });
    if (inn.length > MOST) out.push({ why: 'too-many', award: a.key });
    for (const [i, n] of inn.entries()) if (inn.slice(0, i).some((x) => same(x.name, n.name) && (same(x.for, n.for) || (!x.for && !n.for)) && (same(x.who, n.who) || !x.who || !n.who))) out.push({ why: 'twice', award: a.key, nominee: n.key });
  }
  return out;
}
/** The awards a game can ask about, whole: in, and nothing wrong with them. `fill` and `draw`: its favorite, and what a guess at it is drawn from, for a ballot that leaves it (ballot.js likeliest, drawOf).
 * @param {any[]} held
 * @returns {any[]} */
const askable = (held) => {
  const bad = new Set(problems(held).map((p) => p.award));
  return held.filter((a) => a.state === 'in' && !bad.has(a.key)).map((a) => ({ ...a, fill: likeliest(a.nominees), draw: drawOf(a.nominees), nominees: a.nominees.filter((n) => n.state === 'in') }));
};

module.exports = { FEWEST, MOST, asList, alike, pairNominees, matchLists, merge, problems, askable };
