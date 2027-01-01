// The ballot, "Pick the winners" (docs/PLAN-award-shows.md, section 6): what each nominee's worth, who's called the favorite, each award as a question with its choices, and who's ahead when two are level.
// The picks, the grade and the table are "What happens next?"'s (game-spec/answers.js, seeVerdict): an award is one of its questions, whose choices aren't all worth the same.
//
//   worths     what each nominee of one award is worth, and who's the favorite
//   ballotOf   the awards as questions, in the order people care about, with what won where that's known to whoever's asking
//   apart      people level on points, put in order by the last award that told them apart
//
// Plain CommonJS, pure. tests/award-ballot.test.js.

/** A long shot's worth this at most: one right 100 to 1 shot mustn't be the whole night. */
const MOST = 10;
/** Nobody's called the favorite below this, in 100. */
const FAVORITE_FROM = 40;

const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * nominees: an award's, with `likely` in 100 or null. -> { worth: { <key>: points }, favorite: key | null }.
 * The chances are held to 100 between them. One that nobody gave a chance shares what's left of it; with none given at all, it's a point each.
 * @param {{ key: string, likely?: number | null }[]} nominees
 * @returns {{ worth: Record<string, number>, favorite: string | null }}
 */
function worths(nominees) {
  const known = nominees.filter((n) => num(n.likely));
  const sum = known.reduce((t, n) => t + n.likely, 0);
  if (!sum) return { worth: Object.fromEntries(nominees.map((n) => [n.key, 1])), favorite: null };
  const blank = nominees.length - known.length;
  const scale = !blank || sum > 100 ? 100 / sum : 1;
  const left = blank ? Math.max(0, 100 - sum * scale) / blank : 0;
  const chance = new Map(nominees.map((n) => [n.key, num(n.likely) ? n.likely * scale : left]));
  const worth = Object.fromEntries([...chance].map(([k, c]) => [k, Math.min(MOST, Math.max(1, Math.round(100 / Math.max(c, 0.1))))]));
  const top = [...chance].sort((a, b) => b[1] - a[1]);
  // (Two at the top are nobody's favorite.)
  const favorite = top[0][1] >= FAVORITE_FROM && !(top[1] && top[1][1] === top[0][1]) ? top[0][0] : null;
  return { worth, favorite };
}

/**
 * awards: a ceremony's list (lists.js askable's), in order. won: { <award key>: [<nominee key>] }, only what whoever's asking has been told.
 * -> each as a question's key item (game-spec SeeKeyItem): its choices in the alphabet, what each is worth, and what was right. An award nobody's told them of is open: right is null.
 * @param {any[]} awards
 * @param {Record<string, string[]>} [won]
 */
function ballotOf(awards, won = {}) {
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
      worth,
      favorite,
    };
  });
}

/**
 * People level on points, in order: the last award given that one of them had right and another didn't puts whoever had it ahead, and among those still level the one before it, and so on back. The same
 * all the way are level for good.
 *   ids      whoever's level
 *   given    the awards given out, the first to the last: [{ id, right: [<nominee key>] }]
 *   pickOf   (id, award) -> what they picked, or nothing
 * -> [{ ids: [...], by: <the award that put them ahead of the next> | null }], the winner first
 * @param {string[]} ids
 * @param {{ id: string, right: string[] | null, worth?: Record<string, number> }[]} given
 * @param {(id: string, award: string) => string | null | undefined} pickOf
 * @returns {{ ids: string[], by: string | null }[]}
 */
function apart(ids, given, pickOf) {
  const sort = (group, at, by) => {
    for (let i = at; i >= 0 && group.length > 1; i--) {
      const g = given[i];
      const right = g.right || [];
      // What it came to for each: where it was given to two, one may have been worth more.
      const got = (id) => ((p) => (p && right.includes(p) ? ((g.worth && g.worth[p]) || 1) : 0))(pickOf(id, g.id));
      const levels = [...new Set(group.map(got))].sort((a, b) => b - a);
      if (levels.length === 1) continue;
      return levels.flatMap((n, k) => sort(group.filter((id) => got(id) === n), i - 1, k < levels.length - 1 ? g.id : by));
    }
    return [{ ids: group, by }];
  };
  return ids.length ? sort(ids, given.length - 1, null) : [];
}

module.exports = { MOST, FAVORITE_FROM, worths, ballotOf, apart };
