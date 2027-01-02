// The ballot, "Pick the winners" (docs/PLAN-award-shows.md, section 6): what each nominee's worth, who's called the favorite, each award as a question with its choices, and who's ahead when two are level.
// The picks, the grade and the table are "What happens next?"'s (game-spec/answers.js, seeVerdict): an award is one of its questions, whose choices aren't all worth the same.
//
//   settleChances   every nominee of one award given their own chance, once, as it's written down: after that nobody who comes or goes moves anybody else's worth
//   wayOf      how one game's ballot goes: a plain count or long shots paying more, and who an award somebody leaves goes to
//   worths     where long shots pay more: what each nominee of one award is worth, and who's the favorite
//   guessOf    one person's guess at an award they left, by the chances; drawOf, what it's drawn from
//   expectedOf  who most critics expected to win one, for when it's been uncovered; favoritesOf, how the favorites did once it all has
//   likeliest  an award's favorite, where that's who it goes to for whoever leaves it
//   withLeft   somebody's ballot once it's shut: what they picked, and what was filled in where they left one; or where they have films, what those are up for
//   ballotOf   the awards as questions, in the order people care about, with what won where that's known to whoever's asking
//   sheetOrder   the order somebody meets them in: the five most people have heard of, then the rest
//   levelBy    what puts one of two people level on points ahead: the last award that told them apart
//
// Plain CommonJS, pure. tests/award-ballot.test.js.

/* eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, like the formats */
const { fnv1a } = require('../fnv.js');

/** What each of an award show's games is called where nobody's named it: picks, or how you come by your films (wayOf). */
const CALLED = { picks: 'Pick the winners', hat: 'Out of a hat' };

/** A long shot's worth this at most: one right 100 to 1 shot mustn't be the whole night. */
const MOST = 10;
/** Nobody's called the favorite below this, in 100. */
const FAVORITE_FROM = 40;

const isIn = (n) => !n.state || n.state === 'in';
const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * One award's nominees given a chance each, to 100 between them, those nobody said anything of sharing what's left. In place, and only those who are up for it. Nothing where nobody has one.
 * @param {{ key: string, likely?: number | null, state?: string }[]} nominees */
function settleChances(nominees) {
  const up = nominees.filter(isIn);
  const known = up.filter((n) => num(n.likely));
  const sum = known.reduce((t, n) => t + n.likely, 0);
  for (const n of nominees) if (!up.includes(n) || !sum) n.likely = null;
  if (!sum) return;
  const blank = up.length - known.length;
  const scale = !blank || sum > 100 ? 100 / sum : 1;
  const left = blank ? Math.max(0, 100 - sum * scale) / blank : 0;
  for (const n of up) n.likely = Math.round((num(n.likely) ? n.likely * scale : left) * 10) / 10;
}

/**
 * How likely each of them is, in 100, by key. They've been settled to 100 between them (settleChances). One that came after that has what's left, which is nothing: nobody else's moves for it. Null where nobody's said of any.
 * @param {{ key: string, likely?: number | null }[]} nominees
 * @returns {Map<string, number> | null} */
function chancesOf(nominees) {
  const known = nominees.filter((n) => num(n.likely));
  const sum = known.reduce((t, n) => t + n.likely, 0);
  if (!sum) return null;
  const blank = nominees.length - known.length;
  const scale = sum > 100.5 ? 100 / sum : 1;
  const left = blank ? Math.max(0, 100 - sum * scale) / blank : 0;
  return new Map(nominees.map((n) => [n.key, num(n.likely) ? n.likely * scale : left]));
}

/**
 * Where long shots pay more: what each nominee is worth, one over its chance, and who's called the favorite. With no chances at all, it's a point each and nobody is.
 * @param {{ key: string, likely?: number | null }[]} nominees
 * @returns {{ worth: Record<string, number>, favorite: string | null }}
 */
function worths(nominees) {
  const chance = chancesOf(nominees);
  if (!chance) return { worth: plainly(nominees), favorite: null };
  const worth = Object.fromEntries([...chance].map(([k, c]) => [k, Math.min(MOST, Math.max(1, Math.round(100 / Math.max(c, 0.1))))]));
  const top = [...chance].sort((a, b) => b[1] - a[1]);
  // (Two at the top are nobody's favorite.)
  const favorite = top[0][1] >= FAVORITE_FROM && !(top[1] && top[1][1] === top[0][1]) ? top[0][0] : null;
  return { worth, favorite };
}
/**
 * Who most critics expected to win one award, as it stood when it shut: the favorite, at 40 in 100 or more. Null where nobody was, where nobody's said how likely any of them is, or where it was somebody
 * who's since been taken out. Only for somebody that award's been uncovered for: before that it's the answer four times in five.
 * @param {{ key: string, likely?: number | null, state?: string, late?: boolean }[]} nominees
 * @returns {string | null} */
function expectedOf(nominees) {
  const { favorite } = worths(nominees.filter((n) => isIn(n) || n.late));
  return favorite && nominees.some((n) => n.key === favorite && isIn(n)) ? favorite : null;
}
/**
 * How the favorites did, once the night's all uncovered: of the awards that had one, how many they won, and whoever had more of those same ones right (the most first). Null where none had.
 * @param {{ key: string, winners: string[], favorite: string | null }[]} given
 * @param {{ id: string, had: Record<string, string> }[]} people
 * @returns {{ right: number, of: number, beat: { id: string, right: number }[] } | null} */
function favoritesOf(given, people) {
  const on = given.filter((a) => a.favorite);
  if (!on.length) return null;
  const right = on.filter((a) => a.winners.includes(a.favorite)).length;
  const beat = people.map((p) => ({ id: p.id, right: on.filter((a) => a.winners.includes(p.had[a.key])).length })).filter((p) => p.right > right);
  return { right, of: on.length, beat: beat.sort((a, b) => b.right - a.right) };
}
/** A plain count: a point each, whoever it is. @param {{ key: string }[]} nominees @returns {Record<string, number>} */
const plainly = (nominees) => Object.fromEntries(nominees.map((n) => [n.key, 1]));

/** Nobody up for it is out of the question, in 100: what the least likely of them is drawn at. */
const LEAST = 0.5;
/**
 * What a guess at an award is drawn from: everybody who was up for it when it shut, and how likely each is; as likely as each other where nobody's said. Somebody taken out after that (`late`) is still in
 * it, so nobody else's guess moves: whoever had drawn them has nobody.
 * @param {{ key: string, likely?: number | null, state?: string, late?: boolean }[]} nominees
 * @returns {Record<string, number>} */
function drawOf(nominees) {
  const were = nominees.filter((n) => isIn(n) || n.late);
  const chance = chancesOf(were);
  return Object.fromEntries(were.map((n) => [n.key, chance ? Math.max(LEAST, chance.get(n.key)) : 1]));
}
/**
 * How closely a guess follows the chances: each to this power, so the favorite's drawn less often than it wins. Filling in for somebody never beats answering, by nights won and not only by how many are
 * right: people who go by the names they know are right and wrong together, so somebody with guesses who's level with them on how many comes first more than their share. Over four real ceremonies, 24,000
 * nights of made-up people, stopping at five beside others who pick all of it by names (12.9 of 24 right):
 *
 *   power             right   wins among 6 (even 16.7)   among 12 (even 8.3)
 *   1, the chances    14.3    38                         27
 *   0.8               13.0    22                         14
 *   0.7               12.3    15 (the four: 12 to 19)     9 (7 to 12)
 *   0.6               11.4    10 (7 to 13)                5 (4 to 7)
 *
 * 0.6 is the most that's under even on every one of the four, with a little room. Being within half a point of them on how many are right would take 0.75, which wins too often.
 */
const LOOSELY = 0.6;
/** A number from 0 to 1 for somebody's chance at one nominee, the same every time. (Two that differ by a letter are nothing alike: the hash alone puts them side by side.) */
function luck(text) {
  let h = fnv1a(text);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (((h ^ (h >>> 16)) >>> 0) + 0.5) / 4294967296;
}
/**
 * One person's guess at one award, by the chances: the favorite less often than it's likely (LOOSELY), and any of them alike where nobody's said how likely they are. It's theirs for good: the same whenever it's asked, and when somebody goes off the list only those who had them
 * have another. A bot's picks are the same draw. Null where who it landed on has gone since it shut.
 * @param {{ id: string, options?: any[] | null, draw?: Record<string, number> }} q
 * @param {string} who
 * @returns {string | null} */
function guessOf(q, who) {
  let best = null;
  let first = Infinity;
  for (const [k, w] of Object.entries(q.draw || {})) {
    const at = -Math.log(luck(`${who}|${q.id}|${k}`)) / w ** LOOSELY;
    if (at < first) [best, first] = [k, at];
  }
  return best !== null && keysOf(q).includes(best) ? best : null;
}
const keysOf = (q) => (q.options || []).map((o) => (typeof o === 'string' ? o : o.key));

/**
 * An award's favorite, where that's who it goes to for whoever leaves it: the likeliest of them, however likely that is (`favorite` above is only the word for it, and wants 40 in 100). Two as likely: the first in the alphabet.
 * Null where nobody's said how likely any of them is. Chances never move once anybody's picked, and nobody goes on or off the list once it's begun: so it's settled when picks shut. Only a person at the
 * desk can take one out after that (`late`), and then nobody takes the favorite's place: a ballot that's shut doesn't change.
 * @param {{ key: string, likely?: number | null, state?: string, late?: boolean }[]} nominees
 * @returns {string | null} */
function likeliest(nominees) {
  const up = nominees.filter((n) => (isIn(n) || n.late) && num(n.likely) && n.likely > 0);
  if (!up.length) return null;
  const top = up.reduce((a, b) => (b.likely > a.likely ? b : a));
  return isIn(top) ? top.key : null;
}

/**
 * Who one award goes to for somebody who left it: their guess, or its favorite, as the game has it. Null: it stays empty.
 * @param {{ id: string, options?: any[] | null, left?: 'guess' | 'favorite' | null, fill?: string | null, draw?: Record<string, number> }} q
 * @param {string} who
 * @returns {string | null} */
const leftTo = (q, who) => (q.left === 'guess' ? guessOf(q, who) : q.left === 'favorite' ? q.fill || null : null);

/**
 * Somebody's films as picks (works.js sheetOf): in each award, whichever nominee's theirs, or nobody. Two of theirs up for one: the one that won it, where that's known, and till then the likelier. `from`:
 * they were given theirs after it had started, and an award read out before that isn't theirs.
 * @param {{ id: string, right?: string[] | null, given?: number | null, films?: [string, string[]][] | null }[]} ballot
 * @param {any} answer { films, from? }
 * @returns {{ playing: boolean, picked: Record<string, string>, left: Record<string, string>, had: Record<string, string> }} */
function filmsIn(ballot, answer) {
  const mine = new Set(answer && Array.isArray(answer.films) ? answer.films : []);
  /** @type {Record<string, string>} */
  const picked = {};
  for (const q of ballot) {
    if (answer && answer.from && q.given && q.given < answer.from) continue;
    const up = (q.films || []).filter(([, films]) => films.some((f) => mine.has(f))).map(([n]) => n);
    if (up.length) picked[q.id] = up.find((n) => (q.right || []).includes(n)) || up[0];
  }
  return { playing: mine.size > 0, picked, left: {}, had: picked };
}

/**
 * Somebody's ballot as it counts. Once they've picked one, every award they haven't is filled in for them, as soon as it's shut to them; nothing of that is ever written down. Picked nothing: they aren't
 * playing it, and nothing's filled in. A pick on somebody who's since been withdrawn is nobody's, and that award counts as left.
 *   who    their seat in the game: a guess is theirs alone
 *   shut   whether an award's picks have closed (all of them, unless it's said)
 * -> { playing, picked: what they picked that stands, left: what was filled in, had: both }
 * @param {{ id: string, options?: any[] | null, left?: 'guess' | 'favorite' | null, fill?: string | null, draw?: Record<string, number>, right?: string[] | null, given?: number | null, films?: [string, string[]][] | null }[]} ballot
 * @param {Record<string, any> | null | undefined} picks a pick an award; or, in a game played with films, { films }
 * @param {string} who
 * @param {(award: string) => boolean} [shut]
 * @returns {{ playing: boolean, picked: Record<string, string>, left: Record<string, string>, had: Record<string, string> }} */
function withLeft(ballot, picks, who, shut = () => true) {
  if (ballot.some((q) => q.films)) return filmsIn(ballot, picks);
  const playing = !!picks && typeof picks === 'object' && Object.keys(picks).length > 0;
  /** @type {Record<string, string>} */
  const picked = {};
  /** @type {Record<string, string>} */
  const left = {};
  if (playing)
    for (const q of ballot) {
      const own = picks[q.id];
      const filled = own && keysOf(q).includes(own) ? null : shut(q.id) ? leftTo(q, who) : null;
      if (own && keysOf(q).includes(own)) picked[q.id] = own;
      else if (filled) left[q.id] = filled;
    }
  return { playing, picked, left, had: { ...left, ...picked } };
}

/**
 * How a game's ballot goes, from its question (game-spec). longShots: a pick is worth 1 to 10 by how likely it is, and the favorite's marked; otherwise it's a point each, most right wins, and nothing says
 * who's likely. left: what an award somebody leaves goes to, their own guess by the chances or its favorite. films: it isn't played with picks, but with films, and how each of you comes by yours.
 * @param {{ longShots?: boolean, left?: string, films?: string } | null | undefined} q
 * @returns {{ longShots: boolean, left: 'guess' | 'favorite', films: 'hat' | null }} */
const wayOf = (q) => ({ longShots: !!q && q.longShots === true, left: q && q.left === 'favorite' ? 'favorite' : 'guess', films: q && q.films === 'hat' ? 'hat' : null });

/**
 * awards: a ceremony's list (lists.js askable's), in order. won: { <award key>: [<nominee key>] }, only what whoever's asking has been told.
 * -> each as a question's key item (game-spec SeeKeyItem): its choices in the alphabet, what each is worth, and what was right. An award nobody's told them of is open: right is null.
 * @param {any[]} awards
 * @param {Record<string, string[]>} [won]
 * @param {Record<string, number>} [given] when each was read out (ms), of those
 * @param {{ longShots: boolean, left: 'guess' | 'favorite', films?: string | null }} [way]
 */
function ballotOf(awards, won = {}, given = {}, way = wayOf(null)) {
  return awards.map((a) => {
    const up = a.nominees.filter(isIn);
    const { worth, favorite } = way.longShots ? worths(up) : { worth: plainly(up), favorite: way.films ? worths(up).favorite : null };
    const right = won[a.key];
    return {
      id: a.key,
      question: a.name,
      shape: null,
      options: up.map((n) => ({ key: n.key, label: n.name })),
      right: right && right.length ? [...right] : null,
      points: 1,
      given: right && right.length ? (given[a.key] ?? null) : null,
      worth,
      favorite,
      left: way.left,
      // (Where the list's come through askable, these have been worked out with whoever was withdrawn late.)
      fill: way.left !== 'favorite' ? null : a.fill !== undefined ? a.fill : likeliest(a.nominees),
      draw: a.draw || drawOf(a.nominees),
    };
  });
}

/**
 * People level on points at the end: the last award given out that one of them had right and another didn't puts whoever had it ahead; still level, the one before it, and so on back. The same all the
 * way share the place. Null till everything's in or been given up on (`gaveUp`, giveUp): nobody's put behind anybody over which award came last while there's one that could still be it.
 *   ballot   ballotOf's, as whoever's looking has been told it
 * -> { on: the awards' names, the last given first, awards: their keys, key: (their picks, one an award or several: a hat's films) -> what each of those came to for them, to be compared in order }
 * @param {{ question?: string, right: string[] | null, worth?: Record<string, number>, id: string, given?: number | null, gaveUp?: boolean, called?: string }[]} ballot
 * @returns {{ on: string[], awards: string[], key: (picks: Record<string, string | string[]> | null | undefined) => number[] } | null}
 */
function levelBy(ballot) {
  const given = ballot.map((a, i) => ({ a, i })).filter(({ a }) => a.right && a.right.length);
  if (!given.length || waitsOn(ballot)) return null;
  // (Two heard of in the same minute: the bigger one was last, as a night goes.)
  const back = given.sort((x, y) => (y.a.given || 0) - (x.a.given || 0) || x.i - y.i).map(({ a }) => a);
  return {
    on: back.map((a) => a.called || a.question || ''),
    awards: back.map((a) => a.id),
    key: (picks) => back.map((a) => Math.max(0, ...[((picks && picks[a.id]) || [])].flat().map((p) => (a.right.includes(p) ? (a.worth && a.worth[p]) || 1 : 0)))),
  };
}

/** An award nobody's said the winner of by this long after the show started isn't waited for: it's when our bot stops asking (award-night.ts winnersDue). */
const GIVE_UP_DAYS = 3;
/**
 * The ballot with those marked, `gaveUp`.
 *   isIn      whether anybody's said who won it, told or not: one that's only covered is still to come for whoever's looking
 *   startsAt  when the show starts or started (ms)
 * @template {{ id: string }} Q
 * @param {Q[]} ballot
 * @param {(award: string) => boolean} isIn
 * @param {number | null | undefined} startsAt
 * @param {number} [now]
 * @returns {(Q & { gaveUp?: boolean })[]} */
const giveUp = (ballot, isIn, startsAt, now = Date.now()) => (startsAt && startsAt + GIVE_UP_DAYS * 86400000 <= now ? ballot.map((a) => (isIn(a.id) ? a : { ...a, gaveUp: true })) : ballot);
/** How many could still put somebody ahead, as whoever's looking has been told it.
 * @param {{ right: string[] | null, gaveUp?: boolean }[]} ballot */
const waitsOn = (ballot) => ballot.filter((a) => !(a.right && a.right.length) && !a.gaveUp).length;

/** The awards somebody's asked first: a place to stop that feels finished. */
const FIRST = 5;
/**
 * The awards in the order somebody meets them in on their ballot, which never changes after. The five most people have heard of come first, people before anything else (a face is the easiest to pick)
 * and the one everybody waits for last of them; then the rest, the best known first.
 *   known   how widely each is known, 1 to 4, by its key. With nobody saying, it's the order they're in, which is how much people care
 * @template {{ key: string, kind?: string | null }} A
 * @param {A[]} awards
 * @param {Map<string, number | null>} [known]
 * @returns {A[]} */
function sheetOrder(awards, known = new Map()) {
  const at = new Map(awards.map((a, i) => [a.key, i]));
  const by = (a) => known.get(a.key) ?? 0;
  const all = [...awards].sort((a, b) => by(b) - by(a) || at.get(a.key) - at.get(b.key));
  const first = all.slice(0, FIRST);
  const top = first.find((a) => at.get(a.key) === 0);
  const rank = (a) => (a === top ? 2 : a.kind === 'person' ? 0 : 1);
  return [...first.sort((a, b) => rank(a) - rank(b) || all.indexOf(a) - all.indexOf(b)), ...all.slice(FIRST)];
}

module.exports = { CALLED, FIRST, sheetOrder, MOST, FAVORITE_FROM, settleChances, worths, expectedOf, favoritesOf, likeliest, drawOf, guessOf, leftTo, withLeft, wayOf, ballotOf, levelBy, GIVE_UP_DAYS, giveUp, waitsOn };
