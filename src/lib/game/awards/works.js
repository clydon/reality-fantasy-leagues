// The films up for anything on an award night (shows at a TV one), and a ballot for the games played with them (docs/PLAN-award-shows.md, section 6): dealt out of a hat (hat.js), bought, or drafted. However
// somebody came by theirs, a film of theirs wins an award and it's a point.
//
//   worksOf   each film once, with every award it's up for, by itself or by somebody in it, and how many it's likely to win
//   sheetOf   the awards as questions (ballot.js ballotOf), and for a game played with films, whose nominee each one is: which film
//
// What somebody has is one answer, { films: [their films' keys], from? }; what that comes to an award is ballot.js withLeft's, as a ballot's is. Plain CommonJS, pure. tests/award-hat.test.js.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { ballotOf, wayOf } = require('./ballot.js');
const { plain, sameTitle } = require('./names.js');
/* eslint-enable @typescript-eslint/no-require-imports */

/** Where nobody's said which awards are the big ones, they're this many: the best known, or with nobody saying that either, the first. */
const BIG = 8;

/** Whatever's printed is too modest about favorites: over the 120 awards with chances in print, 97 favorites won where the numbers said 68 in 100. This is how much sharper what's true is. */
const SHARP = 1.45;

const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const upFor = (a) => a.nominees.filter((n) => !n.state || n.state === 'in');

/** Artists under one name, each by themselves. ("Tyler, the Creator" and "Florence and the Machine" are one.) */
const artists = (v) => String(v || '').split(/\s*(?:,|&|\b(?:and|feat\.?|featuring|with)\b)\s*(?!the\b)/i).map((x) => x.trim()).filter(Boolean);
/** Whose a nominee is: the film or show somebody's up for it for, a song's film or its artist, an album's artist, and otherwise itself. */
function named(a, n) {
  if (n.for) return n.for;
  if (a.kind === 'song' || a.kind === 'album') return n.sings || n.who || n.name;
  return n.name;
}

/**
 * awards: a ceremony's list (lists.js askable's), the one people care about most first.
 * -> [{ key, name, in: [{ award, nominee, chance, at }], likely, big }], the likeliest to win most first. likely: how many awards it can expect. big: it's up for one of the big ones.
 * Two artists on one song are each of them where either's up for something alone; else the two of them are one.
 *   known   how widely each award is known, 1 to 4, by its key (as sheetOrder has it)
 * @param {any[]} awards
 * @param {Map<string, number | null>} [known] */
function worksOf(awards, known = new Map()) {
  const whole = awards.flatMap((a) => upFor(a).map((n) => named(a, n)));
  const alone = new Set(whole.map(plain));
  /** @type {Map<string, any>} */
  const works = new Map();
  const find = (name) => {
    const k = plain(name);
    if (works.has(k)) return works.get(k);
    const near = [...works.values()].find((w) => sameTitle(w.name, name));
    if (near) return near;
    const w = { key: k, name, in: [], likely: 0, big: false };
    works.set(k, w);
    return w;
  };
  const marked = awards.filter((a) => a.big === true);
  const bigs = new Set(marked.length ? marked : awards.map((a, i) => ({ a, i })).sort((x, y) => (known.get(y.a.key) ?? 0) - (known.get(x.a.key) ?? 0) || x.i - y.i).slice(0, BIG).map((x) => x.a));
  const of = awards.map((a) =>
    upFor(a).map((n) => {
      const name = named(a, n);
      const each = a.kind === 'song' || a.kind === 'album' ? artists(name) : [name];
      const split = each.length > 1 && each.some((x) => alone.has(plain(x)));
      return { n, works: [...new Set((split ? each : [name]).map(find))] };
    })
  );
  const ups = new Map();
  for (const a of of) for (const x of a) for (const w of x.works) ups.set(w, (ups.get(w) || 0) + 1);
  awards.forEach((a, i) => {
    const chance = chances(of[i].map((x) => ({ likely: x.n.likely, ups: Math.max(...x.works.map((w) => ups.get(w))) })));
    of[i].forEach((x, j) => {
      for (const w of x.works) {
        w.in.push({ award: a.key, nominee: x.n.key, chance: chance[j], at: i });
        w.likely += chance[j];
        if (bigs.has(a)) w.big = true;
      }
    });
  });
  return [...works.values()].sort((a, b) => b.likely - a.likely || (a.key < b.key ? -1 : 1));
}
/** One award's chances, to 1 between them. Where nobody's said, what's up for the most is likeliest: it's all there is to go by, and it's right more often than not. */
function chances(up) {
  const sum = up.reduce((t, n) => t + (num(n.likely) ? n.likely : 0), 0);
  if (!sum) {
    const all = up.reduce((t, n) => t + n.ups, 0);
    return up.map((n) => n.ups / all);
  }
  const blank = up.filter((n) => !num(n.likely)).length;
  const scale = !blank || sum > 100 ? 1 / sum : 0.01;
  const left = blank ? Math.max(0, 1 - sum * scale) / blank : 0;
  const said = up.map((n) => Math.max(0.004, num(n.likely) ? n.likely * scale : left) ** SHARP);
  const all = said.reduce((t, x) => t + x, 0);
  return said.map((x) => x / all);
}

/**
 * The awards as a game's questions (ballotOf), by how it goes (ballot.js wayOf). Played with films, each says which film every nominee is, the likeliest first ([nominee, [films]]), its favorite's marked from
 * the start (how likely a film's awards are is what somebody has in it), and nobody has to leave one: whatever theirs are up for is theirs.
 * @param {any[]} awards
 * @param {Record<string, string[]>} [won] only what whoever's asking has been told
 * @param {Record<string, number>} [given]
 * @param {ReturnType<typeof wayOf>} [way] */
function sheetOf(awards, won = {}, given = {}, way = wayOf(null)) {
  const sheet = ballotOf(awards, won, given, way);
  if (!way.films) return sheet;
  /** @type {Map<string, { nominee: string, chance: number, films: string[] }[]>} */
  const up = new Map();
  for (const w of worksOf(awards))
    for (const x of w.in) {
      const on = up.get(x.award) || up.set(x.award, []).get(x.award);
      const had = on.find((n) => n.nominee === x.nominee);
      if (had) had.films.push(w.key);
      else on.push({ nominee: x.nominee, chance: x.chance, films: [w.key] });
    }
  return sheet.map((q) => ({ ...q, left: null, fill: null, films: (up.get(q.id) || []).sort((a, b) => b.chance - a.chance).map((n) => [n.nominee, n.films]) }));
}

module.exports = { worksOf, sheetOf };
