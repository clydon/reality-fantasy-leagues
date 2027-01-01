// How many lives All together starts with (everybody against the show, three names each, a third of you enough): as many as make it about even, whoever's playing and whatever they're watching.
// Worked out from who's playing, how many are left in it and how many episodes there are, never said on screen: what anybody sees is that many hearts. What a night's likely to cost was fitted to made-up
// people playing 118 real seasons of ten shows (scripts/dev-test/plays-well.js coop, which plays this very function; docs in its "coop" lines). Pure; tests/plays-build.test.js.
'use strict';

/** A season twice as long as most takes up to nine (Australian Survivor's lost 87 in 100 with six: a few more than it used to give). Three or four of you miss together less often than any other number does, and have eight. */
const MIN_LIVES = 2, MAX_LIVES = 9;
const mostLives = (people) => (people === 3 || people === 4 ? 8 : MAX_LIVES);
/** How much likelier than chance a name is to be one who goes. */
const SHARP = 1.4;
/** Two of you miss together less often than one alone, three or more less again; past three it hardly moves, since everybody names the same people. */
const TOGETHER = (people) => (people <= 1 ? 1 : people === 2 ? 1.3 : 1.7);
/** About how many are left when it ends. */
const LAST = 2;

/** `goes`: the share of episodes somebody goes home in, where the show's last seasons say. */
function evenLives({ people, left, nights, goes = null }) {
  if (!(nights > 0)) return 4;
  if (!(left > 0)) return Math.min(nights, mostLives(people), Math.max(MIN_LIVES, Math.round(nights * 0.31)));
  // How many go in an episode, and in one where anybody does.
  const out = Math.max(0.3, (left - LAST) / nights), some = typeof goes === 'number' && goes > 0 ? goes : Math.min(1, out), each = Math.max(1, out / some);
  let misses = 0;
  for (let e = 0; e < nights; e++) {
    const named = Math.min(0.97, (3 * SHARP) / Math.max(3, left - out * e));
    misses += some * (1 - (1 - (1 - named) ** each)) ** TOGETHER(people);
  }
  // (Never more than there are episodes to lose them in: one night's is one.)
  return Math.min(nights, mostLives(people), Math.max(MIN_LIVES, Math.round(misses + 0.5)));
}

module.exports = { evenLives, MIN_LIVES, MAX_LIVES };
