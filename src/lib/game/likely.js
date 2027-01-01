// What a right bet pays where it goes by how likely the bet is (a question's `odds: 'likely'`): somebody by name, by how many it could be; yes or no, by how often it's happened on the show. The engine,
// the page and the play test (scripts/dev-test/plays-well.js) all read these. Pure; tests/likely.test.js.
'use strict';

/** The least and the most anything pays, times what's put on it: a ticket too (at twenty, somebody putting a hundred on one every episode won as often as the best guesser). */
const LEAST = 1.1, MOST = 10;
/** As somebody would say it: tenths under 2, halves under 5, whole from there. */
const said = (x) => { const n = Math.min(MOST, Math.max(LEAST, x)); const by = n < 2 ? 10 : n < 5 ? 2 : 1; return Math.round(n * by) / by; };

/**
 * Somebody by name: `of` how many it could be, `usual` how many it usually is at once. Half of how many it could be: people who watch are about twice as good as a blind guess, so that comes
 * out about even. On the night the season ends everybody but whoever wins goes (`last`), and it pays next to nothing.
 * A team out of two or three (`team`) is a blind guess to anybody: even money and a little under.
 */
function nameTimes({ of, usual = 1, last = false, team = false, best = 0 }) {
  if (!(of > 0)) return LEAST;
  if (team) return said(0.95 * of);
  const even = last ? of / Math.max(1, of - 1) : Math.max(1.5, of / 2 / Math.max(1, usual));
  return said(best > 0 ? Math.min(even, 0.95 / best) : even);
}
/**
 * How likely the likeliest person is to do it again (nameTimes's `best`), from who's done it so far this season: `times`, how many episodes each person still in has done it in, and `seen`,
 * how many it's happened in at all. Two in three isn't "two times in three" yet, so what luck alone could come to (the square root of a count) comes off first, and it leans on the even
 * share (`usual` of `of`) by half an episode. Nobody's done it more than luck would: 0 from the record, and it pays by how many it could be, as it always has.
 * Below Deck's charter primary is the same few people all season and paid as if it were anybody's; Survivor's immunity hardly moves (scripts/dev-test/plays-well.js, 2027-01-01).
 */
const LEAN = 0.5;
function likeliest({ times, seen, of, usual = 1 }) {
  if (!(of > 0) || !(seen > 0) || !times.length) return 0;
  const share = Math.min(1, Math.max(1, usual) / of);
  return (Math.max(0, ...times.map((n) => n - Math.sqrt(n))) + LEAN * share) / (seen + LEAN);
}
/** Yes or no: `share` of episodes it's happened in on the show (none to go by: even money). */
function yesNoTimes(share, yes) {
  if (!(typeof share === 'number' && share >= 0 && share <= 1)) return 2;
  const p = Math.min(0.95, Math.max(0.05, yes ? share : 1 - share));
  return said(Math.min(5, 0.95 / p));
}
/** A ticket: its parts multiplied, `most` at the most. */
const ticketTimes = (parts, most = MOST) => Math.min(most, said(parts.reduce((a, b) => a * b, 1)));

module.exports = { nameTimes, likeliest, yesNoTimes, ticketTimes, LEAST, MOST };
