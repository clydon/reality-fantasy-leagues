// Who each of you said deserved an award, and where two ballots part (docs/PLAN-award-shows.md, section 6). Neither is a guess and neither pays: nothing here is read by anything that works out points.
//
//   deservedOf   one award's "deserved", as one person may have it: nothing till they've been told who won it, and nobody else's choice till they've made their own
//   couchAwards  the awards as your couch would have given them, beside who really got each: the first award, then those you'd have given to somebody else, then the ones they got right
//   beside       two people's ballots, award by award: the same, a split, or one of them without a pick; a friend's pick is hidden where you haven't made yours
//
// Plain CommonJS, pure. tests/award-deserved.test.js.

/**
 * @param {{ id: string, key: string }[]} said  everybody's choice for this award, each by who they are
 * @param {string | null} me
 * @param {boolean} told  whoever's asking has been told who won it, and it's been given
 * @param {string[]} [won]
 * @returns {{ mine: string | null, said: number, on: Record<string, string[]> | null, gave: string[], same: boolean | null } | null}
 *   said: how many have. gave: whoever the most of you said, two where it's level. same: whether that's (one of) who won
 */
function deservedOf(said, me, told, won = []) {
  if (!told) return null;
  const mine = said.find((s) => s.id === me)?.key ?? null;
  if (!mine) return { mine: null, said: said.length, on: null, gave: [], same: null };
  /** @type {Record<string, string[]>} */
  const on = {};
  for (const s of said) (on[s.key] = on[s.key] || []).push(s.id);
  const most = Math.max(...Object.values(on).map((x) => x.length));
  const gave = Object.keys(on).filter((k) => on[k].length === most);
  return { mine, said: said.length, on, gave, same: won.length ? gave.some((k) => won.includes(k)) : null };
}

/**
 * awards: in the order people care about them, the one everybody waits for first. Only those whoever's asking has said somebody for, that a winner's known for, and that two of you have spoken on (`alone`:
 * there's only one of you, and it's yours).
 * @template {{ key: string, won: string[] | null, deserved: ReturnType<typeof deservedOf> }} A
 * @param {A[]} awards
 * @param {boolean} [alone]
 * @returns {{ award: string, gave: string[], got: string[], said: number, same: boolean }[]} */
function couchAwards(awards, alone = false) {
  const own = awards.flatMap((a) => (a.deserved && a.deserved.gave.length && a.won && a.deserved.said >= (alone ? 1 : 2) ? [{ award: a.key, gave: a.deserved.gave, got: a.won, said: a.deserved.said, same: !!a.deserved.same }] : []));
  const first = own.filter((x) => awards[0] && x.award === awards[0].key);
  const rest = own.filter((x) => !first.includes(x));
  return [...first, ...rest.filter((x) => !x.same), ...rest.filter((x) => x.same)];
}

/**
 * keys: the awards, in order. shut: whether an award's picks are closed for whoever's asking, which is when a friend's may be seen without one of your own.
 * is: 'same' | 'split' | 'you' (only you picked) | 'them' (only they did, and it can be told) | 'hidden' (they've picked and you haven't) | 'none'
 * @param {string[]} keys
 * @param {Record<string, string>} yours
 * @param {Record<string, string>} theirs
 * @param {(key: string) => boolean} shut
 * @returns {{ award: string, is: string, yours: string | null, theirs: string | null }[]} */
function beside(keys, yours, theirs, shut) {
  return keys.map((award) => {
    const [y, t] = [yours[award] ?? null, theirs[award] ?? null];
    const is = y && t ? (y === t ? 'same' : 'split') : y ? 'you' : t ? (shut(award) ? 'them' : 'hidden') : 'none';
    return { award, is, yours: y, theirs: is === 'hidden' ? null : t };
  });
}

module.exports = { deservedOf, couchAwards, beside };
