// Out of a hat on an award night (docs/PLAN-award-shows.md, section 6): everybody's dealt films (shows at a TV night, artists at a music one), and scores a point for every award theirs win. Nobody chooses
// anything, so the deal is the whole game, and these are its rules. What there is to deal: works.js worksOf.
//
//   dealOut    everybody's films. Every one up for a big award is somebody's; the same number each; and by what they're likely to win, as near to even as chance allows
//   dealLate   films for somebody who comes after
//   handsFor   whoever has none yet given theirs: everybody at once, or whoever's come since
//
// How even it comes out: scripts/dev-test/award-hat.js. Plain CommonJS, pure. tests/award-hat.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { fnv1a } = require('../fnv.js');

const FEWEST_PEOPLE = 2;
const MOST_PEOPLE = 30;
/** As many as somebody can hold in their head, unless the big awards need more hands than there are; and no fewer than this, however many are playing. */
const HAND = 8;
const LEAST = 5;

/** What a hand can expect: how many awards (mean), how widely that swings, and how likely it is to win nothing at all. */
function hopes(hand) {
  /** @type {Map<string, Map<string, number>>} */
  const by = new Map();
  for (const w of hand) for (const x of w.in) (by.get(x.award) || by.set(x.award, new Map()).get(x.award)).set(x.nominee, x.chance);
  let [mean, swing, none] = [0, 0, 1];
  for (const a of by.values()) {
    const p = Math.min(1, [...a.values()].reduce((t, x) => t + x, 0));
    mean += p;
    swing += p * (1 - p);
    none *= 1 - p;
  }
  return { mean, swing: Math.sqrt(swing), none };
}

/** How many films each: enough that everything up for a big award is somebody's, with one over for three of you or more so the night's biggest can be shared, and never so many that hands can't differ. */
function handOf(works, people) {
  const need = Math.ceil(works.filter((w) => w.big).length / people) + (people > 2 ? 1 : 0);
  const fill = Math.min(HAND, Math.max(LEAST, Math.floor(works.length / people)));
  return Math.min(works.length, Math.max(1, need, Math.min(fill, Math.ceil(works.length / 2))));
}

/** A run of chance that's the same every time for the same words: a deal can be worked out again. */
function chanceFrom(seed) {
  let a = fnv1a(seed);
  // (mulberry32. The hash alone, over one number after another, gives numbers that follow each other.)
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(v, rnd) {
  const x = [...v];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

/** Made-up nights a deal is tried over, and how many trades it's given. */
const NIGHTS = 500;
const TRADES = 2500;
/** What counts against a deal: somebody's chance of first being under an even one (BEHIND, beside 1 for being over it); ending with nothing (EMPTY: one of you who nearly always would counts for more than a
 *  few who might); and two people holding the same (SHARED). */
const BEHIND = 3;
const EMPTY = 12;
const SHARED = 3;
/** Under this much of an even chance, nobody's hand will do: it's dealt again with films shared as widely as it takes (SHARED over 10). That's a year when one film has the night to itself. */
const HOPELESS = 0.3;

/**
 * How many awards each film wins on each of some made-up nights, and a fraction under one for which they were: level people are told apart by the last award given, and that's the one everybody waits for.
 * @returns {Map<any, Float64Array>} */
function playNights(works, order, rnd) {
  /** @type {Map<string, { chance: number, works: any[] }[]>} */
  const awards = new Map(order.map((k) => [k, []]));
  for (const w of works)
    for (const x of w.in) {
      const up = awards.get(x.award);
      const had = up.find((u) => u.nominee === x.nominee);
      if (had) had.works.push(w);
      else up.push({ nominee: x.nominee, chance: x.chance, works: [w] });
    }
  const won = new Map(works.map((w) => [w, new Float64Array(NIGHTS)]));
  let weight = 0.5;
  for (const up of awards.values()) {
    for (let t = 0; t < NIGHTS; t++) {
      let r = rnd();
      const u = up.find((y) => (r -= y.chance) <= 0) || up[up.length - 1];
      for (const w of u.works) won.get(w)[t] += 1 + weight;
    }
    weight /= 2;
  }
  return won;
}

/** One deal: everybody's films, and the worst-off hand's chance of first beside an even one. */
function deal(works, n, rnd, sharing) {
  const size = handOf(works, n);
  const won = playNights(works, [...new Set(works.flatMap((w) => w.in).sort((a, b) => a.at - b.at).map((x) => x.award))], rnd);
  const copies = new Map(works.map((w) => [w, 0]));
  /** @type {any[][]} */
  const hands = Array.from({ length: n }, () => []);
  const give = (w, to) => (to.push(w), copies.set(w, copies.get(w) + 1));
  const next = (w) => shuffled(hands.filter((h) => h.length < size && !h.includes(w)), rnd).sort((a, b) => a.length - b.length)[0];

  // The night's biggest, by how often it's that.
  const biggest = new Map(works.map((w) => [w, 0]));
  for (let t = 0; t < NIGHTS; t++) {
    const most = Math.max(...works.map((w) => won.get(w)[t]));
    const level = works.filter((w) => won.get(w)[t] === most);
    for (const w of level) biggest.set(w, biggest.get(w) + 1 / level.length);
  }
  const spare = (i) => n * size - i - works.filter((w) => w.big && !copies.get(w)).length;
  // (Each in turn to whichever's owed one most. Nobody holds two of the same, and there's room left for every film of a big award.)
  for (let i = 0; i < n && spare(i) > 0; i++) {
    const w = works.reduce((a, b) => (biggest.get(b) / (copies.get(b) + 1) > biggest.get(a) / (copies.get(a) + 1) ? b : a));
    give(w, next(w));
  }
  for (const w of shuffled(works.filter((x) => x.big && !copies.get(x)), rnd)) give(w, next(w));
  for (let round = 0; hands.some((h) => h.length < size) && round < n; round++) for (const w of works) if (copies.get(w) <= round && next(w)) give(w, next(w));

  const points = hands.map((h) => h.reduce((p, w) => p.map((x, t) => x + won.get(w)[t]), new Float64Array(NIGHTS)));
  let worst = 0;
  const cost = () => {
    const first = new Float64Array(n);
    const none = new Float64Array(n);
    for (let t = 0; t < NIGHTS; t++) {
      let [most, level] = [-1, 0];
      for (let i = 0; i < n; i++) {
        const p = points[i][t];
        if (p < 1) none[i]++;
        if (p > most) [most, level] = [p, 1];
        else if (p === most) level++;
      }
      for (let i = 0; i < n; i++) if (points[i][t] === most) first[i] += 1 / level;
    }
    let uneven = 0;
    let empty = 0;
    for (let i = 0; i < n; i++) {
      // (Somebody with no chance at all is worse than somebody with twice their share.)
      const share = (first[i] * n) / NIGHTS;
      uneven += (share < 1 ? BEHIND : 1) * (share - 1) ** 2;
      empty += (none[i] / NIGHTS) ** 2;
    }
    worst = (Math.min(...first) * n) / NIGHTS;
    let [shared, all] = [0, 0];
    for (const w of works) {
      shared += (w.likely * copies.get(w) * (copies.get(w) - 1)) / (n * (n - 1));
      all += (w.likely * copies.get(w)) / n;
    }
    return uneven / n + (EMPTY * empty) / n + (sharing * shared) / all;
  };
  const swap = (i, out, into) => {
    hands[i][hands[i].indexOf(out)] = into;
    const [a, b, p] = [won.get(out), won.get(into), points[i]];
    for (let t = 0; t < NIGHTS; t++) p[t] += b[t] - a[t];
  };
  const pick = (v) => v[Math.floor(rnd() * v.length)];
  const count = (w, by) => copies.set(w, copies.get(w) + by);
  let at = cost();
  for (let x = 0; x < TRADES; x++) {
    const [i, j] = [Math.floor(rnd() * n), Math.floor(rnd() * n)];
    const mine = pick(hands[i]);
    const trade = i !== j && rnd() < 0.6;
    // (Mostly one of the likelier ones: they're few, and what an uneven hand wants.)
    const other = trade ? pick(hands[j]) : works[Math.floor(rnd() ** 3 * works.length)];
    if (hands[i].includes(other) || (trade && hands[j].includes(mine)) || (!trade && mine.big && copies.get(mine) < 2)) continue;
    const go = (out, into) => {
      swap(i, out, into);
      if (trade) swap(j, into, out);
      else {
        count(out, -1);
        count(into, 1);
      }
    };
    go(mine, other);
    const now = cost();
    if (now < at) at = now;
    else go(other, mine);
  }
  cost();
  return { hands: shuffled(hands, rnd), worst };
}

/**
 * Everybody's films, by their key. people: who's playing, 2 to 30. seed: the game's own; the same one deals the same hands.
 * One film is often half the night, and whoever has it alone has nearly won. So first everybody gets a film that could be the night's biggest, each given to as many of you as it has chances of being
 * that; then every other film of a big award goes to somebody; then the rest. Then films are traded between hands wherever that brings everybody's chance of first nearer to even.
 * @param {any[]} works  worksOf's
 * @param {string[]} people
 * @param {string} seed
 * @returns {Record<string, string[]>} each person's, the likeliest to win first */
function dealOut(works, people, seed) {
  const n = people.length;
  if (n < FEWEST_PEOPLE || n > MOST_PEOPLE) throw new Error(`Out of a hat is for ${FEWEST_PEOPLE} to ${MOST_PEOPLE} people`);
  if (!works.length) throw new Error('There is nothing in the hat yet');
  const rnd = chanceFrom(seed);
  let best = deal(works, n, rnd, SHARED);
  if (best.worst < HOPELESS) best = ((again) => (again.worst > best.worst ? again : best))(deal(works, n, rnd, SHARED / 10));
  return Object.fromEntries(people.map((p, i) => [p, [...best.hands[i]].sort((a, b) => b.likely - a.likely).map((w) => w.key)]));
}

/**
 * Films for somebody who comes after the deal: as many as everybody has, those nobody holds and those the fewest do first, and likely to win about as many as anybody else's. Nobody else's hand changes.
 * What was given before they came isn't theirs: their points start from when they were dealt in (their hand's `from`: ballot.js withLeft).
 * @param {any[]} works
 * @param {Record<string, string[]>} hands
 * @param {string} seed
 * @returns {string[]} */
function dealLate(works, hands, seed) {
  const rnd = chanceFrom(seed);
  const by = new Map(works.map((w) => [w.key, w]));
  const theirs = Object.values(hands).map((h) => h.flatMap((k) => (by.has(k) ? [by.get(k)] : [])));
  const size = Math.min(works.length, theirs.length ? Math.max(...theirs.map((h) => h.length)) : HAND);
  const mean = theirs.reduce((t, h) => t + hopes(h).mean, 0) / (theirs.length || 1);
  const held = new Map(works.map((w) => [w, theirs.filter((h) => h.includes(w)).length]));
  const same = (hand) => theirs.some((h) => h.length === hand.length && hand.every((w) => h.includes(w)));
  const cost = (hand) => 100 * ((hopes(hand).mean - mean) / (mean || 1)) ** 2 + hand.reduce((t, w) => t + held.get(w), 0) / (size * (theirs.length || 1)) + (same(hand) ? 100 : 0);
  // (One that fell out of a hand, somebody having left, comes first: a big award's is always somebody's.)
  const must = shuffled(works.filter((w) => w.big && !held.get(w)), rnd).slice(0, size);
  const hand = [...must, ...shuffled(works.filter((w) => !must.includes(w)), rnd).slice(0, size - must.length)];
  let at = cost(hand);
  for (let t = 0; t < 1500 && must.length < size; t++) {
    const i = must.length + Math.floor(rnd() * (size - must.length));
    const w = works[Math.floor(rnd() * works.length)];
    if (hand.includes(w)) continue;
    const was = hand[i];
    hand[i] = w;
    const next = cost(hand);
    if (next < at) at = next;
    else hand[i] = was;
  }
  return hand.sort((a, b) => b.likely - a.likely).map((w) => w.key);
}

/**
 * Hands for whoever's in it and has none: everybody's at once the first time, then one each for whoever comes after. More than the most it deals at once: the rest as if they'd come after.
 * @param {any[]} works
 * @param {string[]} people everybody in it now
 * @param {Record<string, string[]>} held
 * @param {string} seed the game's own
 * @returns {Record<string, string[]>} only the new ones */
function handsFor(works, people, held, seed) {
  /** @type {Record<string, string[]>} */
  const had = { ...held };
  const first = Object.keys(held).length ? [] : people.slice(0, MOST_PEOPLE);
  if (first.length) Object.assign(had, dealOut(works, first, seed));
  // (By who somebody is and not by when they're dealt in: the same however many come at once.)
  for (const p of people) if (!had[p]) had[p] = dealLate(works, had, `${seed}|${p}`);
  return Object.fromEntries(people.filter((p) => !held[p]).map((p) => [p, had[p]]));
}

module.exports = { FEWEST_PEOPLE, MOST_PEOPLE, chanceFrom, shuffled, hopes, handOf, dealOut, dealLate, handsFor };
