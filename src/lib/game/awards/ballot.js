// The ballot, "Pick the winners" (docs/PLAN-award-shows.md, section 6): what each nominee's worth, who's called the favorite, each award as a question with its choices, and who's ahead when two are level.
// The picks, the grade and the table are "What happens next?"'s (game-spec/answers.js, seeVerdict): an award is one of its questions, whose choices aren't all worth the same.
//
//   settleChances   every nominee of one award given their own chance, once, as it's written down: after that nobody who comes or goes moves anybody else's worth
//   worths     what each nominee of one award is worth, and who's the favorite
//   likeliest  who an award goes to on the ballot of somebody who left it
//   withLeft   somebody's ballot once it's shut: what they picked, and the favorite for what they left
//   ballotOf   the awards as questions, in the order people care about, with what won where that's known to whoever's asking
//   sheetOrder   the order somebody meets them in: the five most people have heard of, then the rest
//   levelBy    what puts one of two people level on points ahead: the last award that told them apart
//
// Plain CommonJS, pure. tests/award-ballot.test.js.

/** A long shot's worth this at most: one right 100 to 1 shot mustn't be the whole night. */
const MOST = 10;
/** Nobody's called the favorite below this, in 100. */
const FAVORITE_FROM = 40;

const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * One award's nominees given a chance each, to 100 between them, those nobody said anything of sharing what's left. In place, and only those who are up for it. Nothing where nobody has one.
 * @param {{ key: string, likely?: number | null, state?: string }[]} nominees */
function settleChances(nominees) {
  const up = nominees.filter((n) => !n.state || n.state === 'in');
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
 * nominees: an award's, with `likely` in 100 or null. -> { worth: { <key>: points }, favorite: key | null }.
 * They've been settled to 100 between them (settleChances). One that came after that has what's left, which is nothing: nobody else's moves for it. With none given at all, it's a point each.
 * @param {{ key: string, likely?: number | null }[]} nominees
 * @returns {{ worth: Record<string, number>, favorite: string | null }}
 */
function worths(nominees) {
  const known = nominees.filter((n) => num(n.likely));
  const sum = known.reduce((t, n) => t + n.likely, 0);
  if (!sum) return { worth: Object.fromEntries(nominees.map((n) => [n.key, 1])), favorite: null };
  const blank = nominees.length - known.length;
  const scale = sum > 100.5 ? 100 / sum : 1;
  const left = blank ? Math.max(0, 100 - sum * scale) / blank : 0;
  const chance = new Map(nominees.map((n) => [n.key, num(n.likely) ? n.likely * scale : left]));
  const worth = Object.fromEntries([...chance].map(([k, c]) => [k, Math.min(MOST, Math.max(1, Math.round(100 / Math.max(c, 0.1))))]));
  const top = [...chance].sort((a, b) => b[1] - a[1]);
  // (Two at the top are nobody's favorite.)
  const favorite = top[0][1] >= FAVORITE_FROM && !(top[1] && top[1][1] === top[0][1]) ? top[0][0] : null;
  return { worth, favorite };
}

/**
 * An award's favorite, for whoever leaves it: the likeliest of them, however likely that is (`favorite` above is only the word for it, and wants 40 in 100). Two as likely: the first in the alphabet.
 * Null where nobody's said how likely any of them is. Chances never move once anybody's picked, and nobody goes on or off the list once it's begun: so it's settled when picks shut. Only a person at the
 * desk can take one out after that (`late`), and then nobody takes the favorite's place: a ballot that's shut doesn't change.
 * @param {{ key: string, likely?: number | null, state?: string, late?: boolean }[]} nominees
 * @returns {string | null} */
function likeliest(nominees) {
  const isIn = (n) => !n.state || n.state === 'in';
  const up = nominees.filter((n) => (isIn(n) || n.late) && num(n.likely) && n.likely > 0);
  if (!up.length) return null;
  const top = up.reduce((a, b) => (b.likely > a.likely ? b : a));
  return isIn(top) ? top.key : null;
}

/**
 * Somebody's ballot as it counts. Once they've picked one, every award they haven't goes to its favorite, as soon as it's shut to them; nothing of that is ever written down. Picked nothing: they aren't
 * playing it, and nothing's filled in. A pick on somebody who's since been withdrawn is nobody's, and that award counts as left.
 *   shut   whether an award's picks have closed (all of them, unless it's said)
 * -> { playing, picked: what they picked that stands, left: what went to the favorite, had: both }
 * @param {{ id: string, options?: any[] | null, fill?: string | null }[]} ballot
 * @param {Record<string, string> | null | undefined} picks
 * @param {(award: string) => boolean} [shut]
 * @returns {{ playing: boolean, picked: Record<string, string>, left: Record<string, string>, had: Record<string, string> }} */
function withLeft(ballot, picks, shut = () => true) {
  const playing = !!picks && typeof picks === 'object' && Object.keys(picks).length > 0;
  /** @type {Record<string, string>} */
  const picked = {};
  /** @type {Record<string, string>} */
  const left = {};
  if (playing)
    for (const q of ballot) {
      const own = picks[q.id];
      if (own && (q.options || []).some((o) => (typeof o === 'string' ? o : o.key) === own)) picked[q.id] = own;
      else if (q.fill && shut(q.id)) left[q.id] = q.fill;
    }
  return { playing, picked, left, had: { ...left, ...picked } };
}

/**
 * awards: a ceremony's list (lists.js askable's), in order. won: { <award key>: [<nominee key>] }, only what whoever's asking has been told.
 * -> each as a question's key item (game-spec SeeKeyItem): its choices in the alphabet, what each is worth, and what was right. An award nobody's told them of is open: right is null.
 * @param {any[]} awards
 * @param {Record<string, string[]>} [won]
 * @param {Record<string, number>} [given] when each was read out (ms), of those
 */
function ballotOf(awards, won = {}, given = {}) {
  return awards.map((a) => {
    const up = a.nominees.filter((n) => !n.state || n.state === 'in');
    const { worth, favorite } = worths(up);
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
      // (Where the list's come through askable, it's been worked out with whoever was withdrawn late.)
      fill: a.fill !== undefined ? a.fill : likeliest(a.nominees),
    };
  });
}

/**
 * People level on points at the end: the last award given out that one of them had right and another didn't puts whoever had it ahead; still level, the one before it, and so on back. The same all the
 * way share the place. Null till everything's been given: nobody's put behind anybody in the middle of the night over which award came last.
 *   ballot   ballotOf's, as whoever's looking has been told it
 *   over     the night's gone by: an award nobody ever said stays out of it
 * -> { on: the awards' names, the last given first, key: (their picks, one an award or several: a hat's films) -> what each of those came to for them, to be compared in order }
 * @param {{ question?: string, right: string[] | null, worth?: Record<string, number>, id: string, given?: number | null }[]} ballot
 * @param {boolean} [over]
 * @returns {{ on: string[], key: (picks: Record<string, string | string[]> | null | undefined) => number[] } | null}
 */
function levelBy(ballot, over = false) {
  const given = ballot.map((a, i) => ({ a, i })).filter(({ a }) => a.right && a.right.length);
  if (!given.length || (given.length < ballot.length && !over)) return null;
  // (Two heard of in the same minute: the bigger one was last, as a night goes.)
  const back = given.sort((x, y) => (y.a.given || 0) - (x.a.given || 0) || x.i - y.i).map(({ a }) => a);
  return {
    on: back.map((a) => a.question || ''),
    key: (picks) => back.map((a) => Math.max(0, ...[((picks && picks[a.id]) || [])].flat().map((p) => (a.right.includes(p) ? (a.worth && a.worth[p]) || 1 : 0)))),
  };
}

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

module.exports = { FIRST, sheetOrder, MOST, FAVORITE_FROM, settleChances, worths, likeliest, withLeft, ballotOf, levelBy };
